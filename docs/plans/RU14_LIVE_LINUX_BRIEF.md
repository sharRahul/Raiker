# RU-14 live goal-step Pause test on Linux — session brief

Paste this as the prompt for a cloud session in the **Raiker** environment.

Run RU-14's live *Done when* test from `main` (goal-step Pause is in `bfcc9a65`):
a goal step running a two-minute command is paused, stays frozen with no
further output, and on Resume finishes with the same result as an
uninterrupted run.

1. Set up from source ([getting started](../guide/getting-started.md)). Check
   `bwrap --ro-bind / / true` works; if Bubblewrap cannot run here, stop and
   report why — do not fake the sandbox.
2. Do not use real provider keys. Add an opt-in scripted mode to
   `scripts/live_ollama_standin.py` (`--script file.json`): first a
   `run_command` tool call for a ~120 s command printing one numbered tick a
   second to stdout and `ticks.txt`, then a final answer. Unit-test it.
3. Start `raiker-app --no-browser` on a fresh workspace, create the account,
   use the stand-in as the Ollama model, choose *Work in the sandbox*, grant
   the command, and start a one-step goal whose step runs it.
4. About 20 s in, pause the goal. Verify `ticks.txt` does not grow for 60 s,
   the processes are stopped (`ps` state `T`), and the goal reads paused.
5. Resume. Verify the ticks continue from the next number (no restart), reach
   120, and the step completes with the stand-in's answer — matching one
   uninterrupted control run.
6. Screenshot the paused and completed goal at 1440 px.
7. Record a `## Result — <date> (RU-14 live goal-step pause on Linux)` section
   in `docs/architecture/WEB_APP_LIVE_TEST.md` (RT-PAUSE-GOAL-01…). On a pass,
   mark RU-14 **Done** in `READY_TO_USE_PLAN.md` with the record link and a
   changelog entry, and remove it from the open table in `TO_BE_FIXED.md`.
   Fix any defect with a test and a `FIXED-16xx` entry, or log it.
8. Run ruff, `python -m mypy raiker apps tests` and the touched tests; commit
   to `main`, push, and confirm the workflows are green. Then delete this
   brief.

Background: freezing (FIXED-1608), turn Pause freezing commands (FIXED-1609)
and goal-step Pause (FIXED-1610) are shipped and green in CI; only this live
proof is missing, because the Windows VirtualBox VM cannot run WSL2.
