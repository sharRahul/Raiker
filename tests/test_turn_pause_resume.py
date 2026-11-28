"""RU-14 — Pause parks a running turn at a safe boundary and Resume continues it.

- a pause is honoured between the last tool batch and the next model call, never
  mid-call: the answer streaming and the tools it asked for finish first;
- the turn is parked in the suspended-turn store with its conversation and the
  calls made, keyed ``pause_<turn>``, and is not listed as an approval;
- only the owner's Resume releases it, once; the resumed leg sees the history
  exactly as it stood and answers in the same turn;
- the pause marker cannot be smuggled in as a stop reason.
"""

from __future__ import annotations

import asyncio
from pathlib import Path

import pytest

from raiker.contracts.models import EVENT_TYPES
from raiker.gateway.agent_gateway import AgentGateway
from raiker.models.contracts import ModelResponse
from raiker.runtime.turn_suspension import TurnSuspensionError
from raiker.storage.sqlite import SQLiteStore
from raiker.storage.stores.conversations import TURN_PAUSE_REASON
from tests.test_turn_resume_after_approval import (
    _envelope,
    _event_types,
    _identity_for,
    _orchestrator,
)
from tests.test_turn_stop_and_steer import ControllingRouter, _read_call, _run

_OWNER = "principal_owner"


def _paused_turn(workspace: Path):  # type: ignore[no-untyped-def]
    envelope = _envelope("summarise the readme")
    (workspace / "README.md").write_text("hello\n", encoding="utf-8")
    store = SQLiteStore(workspace)

    def owner_presses_pause(call_index: int) -> None:
        if call_index == 0:
            store.request_turn_pause(envelope.session_id, envelope.user.id)

    router = ControllingRouter(
        [
            ModelResponse(text="Reading the file.", tool_calls=[_read_call()]),
            ModelResponse(text="The readme says hello."),
        ],
        on_call=owner_presses_pause,
    )
    orchestrator = _orchestrator(workspace, router)
    events = _run(orchestrator, envelope)
    return envelope, store, router, orchestrator, events


def test_pause_parks_the_turn_after_its_tools_and_before_the_next_model_call(
    tmp_path: Path,
) -> None:
    envelope, store, router, orchestrator, events = _paused_turn(tmp_path)
    final = events[-1].response
    assert final is not None
    assert final.status == "stopped"
    assert "Paused at your request" in final.message
    # The tool the first answer asked for ran; the second question was not asked.
    assert router.calls == 1
    assert "turn_paused" in _event_types(orchestrator, envelope.session_id)
    paused = store.list_paused_turns(_OWNER, session_id=envelope.session_id)
    assert [row["pause_id"] for row in paused] == [f"pause_{envelope.turn_id}"]
    assert paused[0]["tool_calls_made"] == 1
    # A pause is not an approval: nothing waits on a decision, nothing auto-resumes.
    assert store.list_pending_suspended_turns(_OWNER) == []
    assert store.list_resumable_suspended_turns(_OWNER) == []


def test_resume_continues_the_same_turn_with_its_history(tmp_path: Path) -> None:
    envelope, store, router, orchestrator, _events = _paused_turn(tmp_path)
    pause_id = f"pause_{envelope.turn_id}"
    gateway = AgentGateway(tmp_path, principal_id=_OWNER)
    gateway._release_paused_turn(pause_id)
    restored, messages, calls_made, pending, _total, _resolved = gateway._restore_suspended_turn(
        pause_id
    )
    assert restored.turn_id == envelope.turn_id
    assert calls_made == 1
    assert pending == []
    # The read's result is the last thing the model saw; no synthetic tool reply.
    assert messages[-1].role == "tool"
    assert "hello" in str(messages[-1].content)
    assert store.claim_suspended_turn(pause_id)

    async def resume():  # type: ignore[no-untyped-def]
        identity = _identity_for(tmp_path, orchestrator, restored)
        out = []
        async for event in orchestrator.aresume_events(
            restored, messages, stream=False, tool_calls_made=calls_made,
            approval_id=pause_id, identity=identity,
        ):
            out.append(event)
        return out

    final = asyncio.run(resume())[-1].response
    assert final is not None
    assert final.status == "completed"
    assert final.message.startswith("The readme says hello.")
    assert router.calls == 2
    # Resumed once: a second Resume is refused.
    with pytest.raises(TurnSuspensionError):
        gateway._release_paused_turn(pause_id)


def test_only_a_pause_id_can_be_released(tmp_path: Path) -> None:
    _paused_turn(tmp_path)
    store = SQLiteStore(tmp_path)
    assert store.release_paused_turn("appr_not_a_pause", _OWNER) is False
    with pytest.raises(TurnSuspensionError):
        AgentGateway(tmp_path, principal_id=_OWNER)._release_paused_turn("pause_missing")


def test_pause_events_are_declared() -> None:
    assert {"turn_paused", "turn_pause_failed"} <= EVENT_TYPES
    assert TURN_PAUSE_REASON.startswith("__")
