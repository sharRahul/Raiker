"""RU-14 — freeze and thaw a running command's whole process tree.

Pause takes effect on a running command by stopping every process it started,
not only the first one, so a build or test run makes no progress and writes no
output while the turn is parked. Resume lets the same processes continue from
where they stopped; nothing is restarted.

* POSIX (Linux, macOS): a governed command is started with
  ``start_new_session=True``, so it leads its own process group and
  ``SIGSTOP``/``SIGCONT`` to that group reach every descendant that stayed in
  it. (``cgroup.freeze`` on Linux is the stronger form for a command that
  leaves its group; that waits on the sandbox owning a cgroup per command.)
* Windows: every process in the tree, found from a Toolhelp snapshot by parent
  id, is suspended with ``NtSuspendProcess`` and resumed with
  ``NtResumeProcess``. Both are counted, so a process is resumed exactly as
  many times as it was suspended.

A process this runtime cannot open (one a sandbox account owns and this
account may not touch) makes the freeze report ``False`` rather than claiming
the command is frozen.
"""

from __future__ import annotations

import contextlib
import ctypes
import os
import signal
from ctypes import wintypes
from typing import Any

#: RU-14's default: a command frozen longer than this is stopped and reported,
#: never left holding the sandbox.
DEFAULT_FROZEN_LIMIT_SECONDS = 30 * 60

_TH32CS_SNAPPROCESS = 0x00000002
_PROCESS_SUSPEND_RESUME = 0x0800
_INVALID_HANDLE = ctypes.c_void_p(-1).value


class _PROCESSENTRY32W(ctypes.Structure):
    _fields_ = [
        ("dwSize", wintypes.DWORD),
        ("cntUsage", wintypes.DWORD),
        ("th32ProcessID", wintypes.DWORD),
        ("th32DefaultHeapID", ctypes.c_size_t),
        ("th32ModuleID", wintypes.DWORD),
        ("cntThreads", wintypes.DWORD),
        ("th32ParentProcessID", wintypes.DWORD),
        ("pcPriClassBase", ctypes.c_long),
        ("dwFlags", wintypes.DWORD),
        ("szExeFile", ctypes.c_wchar * 260),
    ]


def _windows_tree(root: int) -> list[int]:
    """The root and every descendant, parents before children."""
    kernel32: Any = ctypes.WinDLL("kernel32", use_last_error=True)  # type: ignore[attr-defined]
    kernel32.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
    snapshot = kernel32.CreateToolhelp32Snapshot(_TH32CS_SNAPPROCESS, 0)
    if not snapshot or snapshot == _INVALID_HANDLE:
        return [root]
    children: dict[int, list[int]] = {}
    try:
        entry = _PROCESSENTRY32W()
        entry.dwSize = ctypes.sizeof(_PROCESSENTRY32W)
        more = kernel32.Process32FirstW(snapshot, ctypes.byref(entry))
        while more:
            children.setdefault(int(entry.th32ParentProcessID), []).append(int(entry.th32ProcessID))
            more = kernel32.Process32NextW(snapshot, ctypes.byref(entry))
    finally:
        kernel32.CloseHandle(snapshot)
    tree, queue, seen = [], [root], {root}
    while queue:
        pid = queue.pop(0)
        tree.append(pid)
        for child in children.get(pid, ()):
            # Windows reuses ids; a child id equal to an ancestor is a stale
            # parent link, not a cycle to follow.
            if child not in seen:
                seen.add(child)
                queue.append(child)
    return tree


def _windows_each(root: int, call: str) -> bool:
    kernel32: Any = ctypes.WinDLL("kernel32", use_last_error=True)  # type: ignore[attr-defined]
    ntdll: Any = ctypes.WinDLL("ntdll")  # type: ignore[attr-defined]
    kernel32.OpenProcess.restype = wintypes.HANDLE
    every = True
    for pid in _windows_tree(root):
        handle = kernel32.OpenProcess(_PROCESS_SUSPEND_RESUME, False, pid)
        if not handle:
            every = False
            continue
        try:
            if getattr(ntdll, call)(handle) != 0:
                every = False
        finally:
            kernel32.CloseHandle(handle)
    return every


def freeze_tree(pid: int) -> bool:
    """Stop every process of the command whose leader is ``pid``."""
    if os.name == "nt":
        return _windows_each(pid, "NtSuspendProcess")
    try:
        os.killpg(pid, signal.SIGSTOP)  # type: ignore[attr-defined]  # POSIX branch
    except (ProcessLookupError, PermissionError):
        return False
    return True


def thaw_tree(pid: int) -> bool:
    """Let every process frozen by :func:`freeze_tree` continue."""
    if os.name == "nt":
        return _windows_each(pid, "NtResumeProcess")
    try:
        os.killpg(pid, signal.SIGCONT)  # type: ignore[attr-defined]  # POSIX branch
    except (ProcessLookupError, PermissionError):
        return False
    return True


def thaw_quietly(pid: int) -> None:
    """Thaw before a stop: a frozen process cannot run its own exit path."""
    with contextlib.suppress(OSError):
        thaw_tree(pid)
