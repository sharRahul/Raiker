"""RU-13 — the Windows host supervisor restarts on Restart and on a crash."""

from __future__ import annotations

from collections.abc import Callable, Sequence

from raiker.app.supervisor import MAX_CRASHES, RESTART_EXIT_STATUS, supervise


def _runner(statuses: list[int]) -> tuple[Callable[[Sequence[str]], int], list[Sequence[str]]]:
    calls: list[Sequence[str]] = []

    def run(command: Sequence[str]) -> int:
        calls.append(command)
        return statuses.pop(0)

    return run, calls


def test_a_quit_stops_the_supervisor() -> None:
    run, calls = _runner([0])
    assert supervise(["host"], run=run, sleep=lambda _s: None) == 0
    assert len(calls) == 1


def test_restart_starts_the_host_again_at_once() -> None:
    run, calls = _runner([RESTART_EXIT_STATUS, RESTART_EXIT_STATUS, 0])
    pauses: list[float] = []
    assert supervise(["host"], run=run, sleep=pauses.append) == 0
    assert len(calls) == 3 and pauses == []


def test_a_crash_is_restarted_after_a_pause() -> None:
    run, calls = _runner([1, 0])
    pauses: list[float] = []
    assert supervise(["host"], run=run, sleep=pauses.append, clock=lambda: 0.0) == 0
    assert len(calls) == 2 and pauses == [5.0]


def test_a_host_that_keeps_crashing_is_given_up_with_its_status() -> None:
    run, calls = _runner([3] * MAX_CRASHES)
    pauses: list[float] = []
    assert supervise(["host"], run=run, sleep=pauses.append, clock=lambda: 0.0) == 3
    assert len(calls) == MAX_CRASHES and len(pauses) == MAX_CRASHES - 1


def test_crashes_spread_far_apart_never_give_up() -> None:
    run, calls = _runner([1] * (MAX_CRASHES + 2) + [0])
    times = iter(float(n * 1000) for n in range(100))
    assert supervise(["host"], run=run, sleep=lambda _s: None, clock=lambda: next(times)) == 0
    assert len(calls) == MAX_CRASHES + 3
