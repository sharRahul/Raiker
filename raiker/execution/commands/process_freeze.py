"""RU-14 — freeze and thaw a running command's whole process tree.

Pause takes effect on a running command by stopping every process it started,
not only the first one, so a build or test run makes no progress and writes no
output while the turn is parked. Resume lets the same processes continue from
where they stopped; nothing is restarted.

* POSIX (Linux, macOS): a governed command is started with
  ``start_new_session=True``, so it leads its own process group and
  ``SIGSTOP``/``SIGCONT`` go to that group. A descendant can leave the group —
  Bubblewrap's ``--new-session`` puts the sandboxed program in a session of its
  own — so every descendant, found by parent id, is signalled as well
  (FIXED-1611). (``cgroup.freeze`` on Linux is the stronger form; that waits
  on the sandbox owning a cgroup per command.)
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


def _posix_parents() -> dict[int, int]:
    """Every visible process's parent id: ``/proc`` on Linux, ``ps`` elsewhere."""
    parents: dict[int, int] = {}
    if os.path.isdir("/proc/self"):
        for name in os.listdir("/proc"):
            if not name.isdigit():
                continue
            try:
                with open(f"/proc/{name}/stat", encoding="utf-8", errors="replace") as handle:
                    stat = handle.read()
            except OSError:
                continue
            # The command name is in parentheses and may hold spaces; the
            # parent id is the second field after its closing one.
            fields = stat[stat.rfind(")") + 2 :].split()
            if len(fields) > 1 and fields[1].isdigit():
                parents[int(name)] = int(fields[1])
        return parents
    import subprocess

    try:
        listing = subprocess.run(
            ["ps", "-axo", "pid=,ppid="], capture_output=True, text=True, timeout=5, check=False
        ).stdout
    except (OSError, subprocess.SubprocessError):
        return parents
    for line in listing.splitlines():
        parts = line.split()
        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
            parents[int(parts[0])] = int(parts[1])
    return parents


def _posix_descendants(root: int) -> list[int]:
    """Every descendant of ``root`` (not ``root`` itself), parents first."""
    children: dict[int, list[int]] = {}
    for pid, parent in _posix_parents().items():
        children.setdefault(parent, []).append(pid)
    found: list[int] = []
    queue, seen = [root], {root}
    while queue:
        for child in children.get(queue.pop(0), ()):
            if child not in seen:
                seen.add(child)
                found.append(child)
                queue.append(child)
    return found


def _posix_signal_tree(pid: int, sig: int) -> bool:
    try:
        os.killpg(pid, sig)  # type: ignore[attr-defined]  # POSIX branch
    except (ProcessLookupError, PermissionError):
        return False
    every = True
    signalled: set[int] = set()
    # Twice: a process forked while the first pass ran is caught by the second,
    # and a stopped parent forks no more.
    for _ in range(2):
        for child in _posix_descendants(pid):
            if child in signalled:
                continue
            signalled.add(child)
            try:
                os.kill(child, sig)
            except ProcessLookupError:
                continue
            except PermissionError:
                every = False
    return every


def freeze_tree(pid: int) -> bool:
    """Stop every process of the command whose leader is ``pid``."""
    if os.name == "nt":
        return _windows_each(pid, "NtSuspendProcess")
    return _posix_signal_tree(pid, signal.SIGSTOP)  # type: ignore[attr-defined]  # POSIX branch


def thaw_tree(pid: int) -> bool:
    """Let every process frozen by :func:`freeze_tree` continue."""
    if os.name == "nt":
        return _windows_each(pid, "NtResumeProcess")
    return _posix_signal_tree(pid, signal.SIGCONT)  # type: ignore[attr-defined]  # POSIX branch


def thaw_quietly(pid: int) -> None:
    """Thaw before a stop: a frozen process cannot run its own exit path."""
    with contextlib.suppress(OSError):
        thaw_tree(pid)
