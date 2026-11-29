"""RU-14 — Pause freezes a running command's whole process tree."""

from __future__ import annotations

import sys
import time
from pathlib import Path

import pytest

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


# FIXED-1611 — the same parent, but its child starts a session of its own, as
# Bubblewrap's ``--new-session`` does for the sandboxed program, so a signal to
# the command's process group alone never reaches it.
OWN_SESSION_PARENT = PARENT.replace("sys.argv[1]])", "sys.argv[1]],start_new_session=True)")


def _start(tmp_path: Path, n: int, timeout: float = 60.0, parent: str = PARENT):  # type: ignore[no-untyped-def]
    ticks = tmp_path / "ticks.txt"
    ticks.write_text("")
    script = parent.format(child=CHILD.format(n=n), n=n)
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


@pytest.mark.skipif(sys.platform == "win32", reason="POSIX sessions")
def test_pause_freezes_a_child_that_left_the_process_group(tmp_path: Path) -> None:
    running, ticks, _sink = _start(tmp_path, n=40, parent=OWN_SESSION_PARENT)
    assert running.pause() is True
    time.sleep(0.3)
    child = tmp_path / "ticks.txt.c"
    frozen = child.read_text()
    time.sleep(1.0)
    assert child.read_text() == frozen, "a child in its own session kept running while paused"
    assert running.resume() is True
    assert running.wait(timeout=30) is CommandState.SUCCEEDED
    assert ticks.read_text() == "p" * 40 and child.read_text() == "c" * 40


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


# ── Turn Pause reaches the running command (RU-14) ─────────────────────────


class _Handle:
    def __init__(self, session_id: str) -> None:
        from types import SimpleNamespace

        self.request = SimpleNamespace(session_id=session_id)
        self.paused = False
        self.waits = 0

    def pause(self) -> bool:
        self.paused = True
        return True

    def resume(self) -> bool:
        was, self.paused = self.paused, False
        return was

    def wait(self, timeout: float | None = None) -> None:
        self.waits += 1
        if self.waits > 6:
            return
        raise TimeoutError


def test_the_service_freezes_and_thaws_only_that_conversations_commands(tmp_path: Path) -> None:
    from raiker.execution.commands.service import CommandService

    service = CommandService(tmp_path)
    mine, other = _Handle("sess_a"), _Handle("sess_b")
    service._active.update({"run_1": mine, "run_2": other})
    assert service.freeze_session("sess_a") == 1
    assert mine.paused and not other.paused
    assert service.freeze_session("sess_a") == 1  # a second Pause changes nothing
    assert service.thaw_session("sess_a") == 1
    assert not mine.paused


def test_a_foreground_wait_does_not_spend_its_budget_while_frozen() -> None:
    from raiker.execution.commands.service import CommandService

    handle = _Handle("sess_a")
    handle.paused = True
    # Six half-second slices would exhaust a one-second budget; frozen, none count.
    CommandService._wait_counting_only_running(handle, 1.0)
    assert handle.waits == 7


def test_pause_and_resume_through_the_api(tmp_path: Path, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from fastapi.testclient import TestClient

    from raiker.api.app import create_app
    from raiker.api.sessions import ApiSessionStore
    from raiker.cli.principal_resolver import bootstrap_owner
    from raiker.execution.commands.service import CommandService
    from raiker.storage.sqlite import SQLiteStore

    ws = tmp_path / "ws"
    ws.mkdir()
    bootstrap_owner("owner", "Owner", workspace_root=ws)
    SQLiteStore(ws).create_session("sess_live", str(ws))
    raw, _ = ApiSessionStore(ws).create_session("principal_owner")
    app = create_app(ws)
    handle = _Handle("sess_live")
    service = CommandService.for_workspace(ws)
    service._active["run_live"] = handle
    client = TestClient(app)
    headers = {"Authorization": f"Bearer {raw}"}

    paused = client.post("/api/interrupts", json={"session_id": "sess_live", "action_type": "pause"}, headers=headers)
    assert paused.json()["turn_control"] == {"action": "pause", "queued": 0, "frozen_commands": 1}
    assert handle.paused

    resumed = client.post("/api/interrupts", json={"session_id": "sess_live", "action_type": "resume"}, headers=headers)
    assert resumed.json()["turn_control"]["thawed_commands"] == 1
    assert not handle.paused
    # The pause was withdrawn: the turn will not park when the command returns.
    control = SQLiteStore(ws).take_turn_control("sess_live", "principal_owner")
    assert control["stop_requested"] is False
    service._active.pop("run_live", None)
