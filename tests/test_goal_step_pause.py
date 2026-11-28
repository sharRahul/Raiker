"""RU-14 — Pause reaches a goal step that is running, and Resume continues it."""

from __future__ import annotations

import asyncio
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from raiker.execution.commands.service import CommandService
from raiker.storage.sqlite import SQLiteStore
from raiker.storage.stores.conversations import TURN_PAUSE_REASON
from raiker.tasks.scheduler import TaskScheduler
from tests import test_goals_and_execution_profiles as goals
from tests.test_command_freeze import _Handle
from tests.test_goals_and_execution_profiles import _act, _read, _running

# The goal tests' fixtures, shared rather than copied.
workspace = goals.workspace
account = goals.account
chain = goals.chain


def _owner(store: SQLiteStore, task_id: str) -> str:
    task = store.load_task(task_id)
    assert task is not None
    return task.session_id.removeprefix("sess_inbox_")


def _step_running(workspace: Path, account: tuple[str, str]) -> tuple[Any, Any, dict[str, Any], str]:
    client, h, goal = _running(workspace, account)
    task_id = goal["steps"][0]["task_id"]
    SQLiteStore(workspace).update_task_status(task_id, "running")
    return client, h, goal, task_id


def _park(store: SQLiteStore, task_id: str, turn_id: str) -> None:
    task = store.load_task(task_id)
    assert task is not None
    store.insert_suspended_turn({
        "approval_id": f"pause_{turn_id}", "session_id": task.run_session_id, "turn_id": turn_id,
        "request_id": "req_1", "principal_id": _owner(store, task_id), "action_id": "",
        "tool_name": "", "call_id": "", "prompt_text": "List three options.",
        "messages_json": "[]", "options_json": "{}", "client_json": "{}", "tool_calls_made": 1,
    })


def test_pause_asks_a_running_step_to_park_and_freezes_its_command(
    workspace: Path, account: tuple[str, str], chain: list[tuple[str, bool]]
) -> None:
    client, h, goal, task_id = _step_running(workspace, account)
    store = SQLiteStore(workspace)
    task = store.load_task(task_id)
    assert task is not None
    handle = _Handle(task.run_session_id)
    service = CommandService.for_workspace(workspace)
    service._active["run_step"] = handle
    try:
        paused = _act(client, h, goal, "pause")
        assert paused.status_code == 200, paused.text
        assert handle.paused, "the step's running command is frozen at once"
        control = store.take_turn_control(task.run_session_id, _owner(store, task_id))
        assert control["stop_requested"] and control["stop_reason"] == TURN_PAUSE_REASON

        # Resumed before the step parked: the command continues, the pause is withdrawn.
        store.request_turn_pause(task.run_session_id, _owner(store, task_id))
        resumed = _act(client, h, _read(client, h, goal["goal_id"]), "resume")
        assert resumed.status_code == 200, resumed.text
        assert not handle.paused
        assert store.take_turn_control(task.run_session_id, _owner(store, task_id))["stop_requested"] is False
    finally:
        service._active.pop("run_step", None)


def test_a_parked_step_waits_paused_and_resume_continues_the_same_turn(
    workspace: Path,
    account: tuple[str, str],
    chain: list[tuple[str, bool]],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, h, goal, task_id = _step_running(workspace, account)
    store = SQLiteStore(workspace)
    assert _act(client, h, goal, "pause").status_code == 200

    # The step's turn reached its safe boundary and parked.
    _park(store, task_id, "turn_step")
    scheduler = TaskScheduler(workspace)
    parked = scheduler._settle_turn(  # noqa: SLF001
        scheduler_manager(workspace), task_id, "turn_step", "stopped", "Paused at your request."
    )
    assert parked
    task = store.load_task(task_id)
    assert task is not None and task.status == "paused", "a paused step is not failed or done"

    # Nothing continues while the goal is paused.
    continued: list[str] = []

    async def resume_after_approval(self: Any, approval_id: str) -> Any:
        continued.append(approval_id)
        return SimpleNamespace(status="completed", message="Three options listed.")

    def submit(*_args: Any, **_kwargs: Any) -> Any:
        raise AssertionError("a paused step is continued, never run again from the start")

    monkeypatch.setattr(
        "raiker.tasks.scheduler.AgentGateway.aresume_after_approval", resume_after_approval
    )
    monkeypatch.setattr("raiker.tasks.scheduler.AgentGateway.submit_prompt_async", submit)
    assert asyncio.run(scheduler.resume_approved()) == 0
    assert continued == []

    resumed = _act(client, h, _read(client, h, goal["goal_id"]), "resume")
    assert resumed.status_code == 200, resumed.text
    assert asyncio.run(scheduler.resume_approved()) == 1
    assert continued == ["pause_turn_step"]
    task = store.load_task(task_id)
    assert task is not None and task.status == "completed"
    assert asyncio.run(scheduler.resume_approved()) == 0, "continued once"


def test_a_step_that_pauses_again_after_resuming_parks_again(
    workspace: Path,
    account: tuple[str, str],
    chain: list[tuple[str, bool]],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, h, goal, task_id = _step_running(workspace, account)
    store = SQLiteStore(workspace)
    assert _act(client, h, goal, "pause").status_code == 200
    _park(store, task_id, "turn_step")
    scheduler = TaskScheduler(workspace)
    scheduler._settle_turn(scheduler_manager(workspace), task_id, "turn_step", "stopped", "")  # noqa: SLF001

    async def resume_after_approval(self: Any, approval_id: str) -> Any:
        # The continuation is paused again before its next model call.
        store._execute(
            "UPDATE suspended_turns SET status = 'resumed' WHERE approval_id = ?", (approval_id,)
        )
        _park(store, task_id, "turn_step")
        return SimpleNamespace(status="stopped", message="Paused at your request.")

    monkeypatch.setattr(
        "raiker.tasks.scheduler.AgentGateway.aresume_after_approval", resume_after_approval
    )
    _act(client, h, _read(client, h, goal["goal_id"]), "resume")
    assert asyncio.run(scheduler.resume_approved()) == 1
    task = store.load_task(task_id)
    assert task is not None and task.status == "paused"


def scheduler_manager(workspace: Path) -> Any:
    from raiker.events.writer import EventLogWriter
    from raiker.tasks.manager import TaskManager

    store = SQLiteStore(workspace)
    return TaskManager(store, EventLogWriter(store))
