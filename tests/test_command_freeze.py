"""RU-14 — Pause freezes a running command's whole process tree."""

from __future__ import annotations

import sys
import time
from pathlib import Path

from raiker.execution.commands import CommandState
from raiker.execution.commands.runner import MemoryCommandSink, StreamingCommandRunner
from tests.test_command_runner import request

# A parent that starts a child; both write a tick every 50 ms to one file, so
# a tree that is not fully frozen keeps the file growing.
CHILD = "import sys,time\nfor _ in range({n}):\n    open(sys.argv[1]+'.c','a').write('c');time.sleep(0.05)\n"
PARENT = (
    "import subprocess,sys,time\n"
    "c=subprocess.Popen([sys.executable,'-c',{child!r},sys.argv[1]])\n"
    "for _ in range({n}):\n    open(sys.argv[1],'a').write('p');time.sleep(0.05)\n"
    "c.wait();print('done')\n"
)


def _start(tmp_path: Path, n: int, timeout: float = 60.0):  # type: ignore[no-untyped-def]
    ticks = tmp_path / "ticks.txt"
    ticks.write_text("")
    script = PARENT.format(child=CHILD.format(n=n), n=n)
    sink = MemoryCommandSink()
    running = StreamingCommandRunner().start(
        request(tmp_path, timeout_seconds=timeout),
        [sys.executable, "-c", script, str(ticks)],
        tmp_path,
        {"SYSTEMROOT": r"C:\Windows", "PATH": ""} if sys.platform == "win32" else {},
        sink,
        pty=False,
    )
    deadline = time.monotonic() + 15
    child = tmp_path / "ticks.txt.c"
    while not (child.exists() and child.read_text()) and time.monotonic() < deadline:
        time.sleep(0.05)
    return running, ticks, sink


def test_pause_freezes_parent_and_child_and_resume_finishes(tmp_path: Path) -> None:
    running, ticks, sink = _start(tmp_path, n=40)
    assert running.pause() is True
    assert running.paused
    time.sleep(0.3)  # let a write already in flight land
    child = tmp_path / "ticks.txt.c"
    frozen = (ticks.read_text(), child.read_text())
    time.sleep(1.0)
    assert (ticks.read_text(), child.read_text()) == frozen, "the tree kept running while paused"
    assert running.resume() is True
    assert running.wait(timeout=30) is CommandState.SUCCEEDED
    assert ticks.read_text() == "p" * 40 and child.read_text() == "c" * 40
    assert "done" in sink.stdout_text


def test_a_command_frozen_past_the_limit_is_stopped_and_reported(tmp_path: Path) -> None:
    running, _ticks, _sink = _start(tmp_path, n=400)
    assert running.pause(frozen_limit_seconds=0.5) is True
    assert running.wait(timeout=20) is CommandState.CANCELLED
    assert running.stopped_reason == "frozen_too_long"


def test_time_frozen_does_not_count_against_the_commands_timeout(tmp_path: Path) -> None:
    running, _ticks, _sink = _start(tmp_path, n=30, timeout=4.0)
    assert running.pause() is True
    time.sleep(4.5)
    assert running.poll() is None
    assert running.resume() is True
    assert running.wait(timeout=20) is CommandState.SUCCEEDED
