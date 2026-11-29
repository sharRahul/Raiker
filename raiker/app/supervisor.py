"""Keep the host running on Windows, where the service manager cannot (RU-13).

systemd and launchd restart a host that exits with status 75 (the owner pressed
**Restart**) or crashes. Windows' per-user answer, a Task Scheduler logon task,
starts the host at sign-in but restarts only a task that *failed to start*, not
one whose program exited. So the task runs this loop, and the loop runs the
host:

* exit 0 — the owner quit; the supervisor stops too;
* exit 75 — the owner asked for a restart; start again at once;
* anything else — a crash; start again after a growing pause, and give up
  (returning that status, which the task records) after ``MAX_CRASHES`` crashes
  inside ``CRASH_WINDOW`` seconds, so a host that cannot start does not spin.

It owns nothing else: no ports, no workspace, no elevation. It runs as the
signed-in owner, like the host it starts.
"""

from __future__ import annotations

import subprocess
import sys
import time
from collections.abc import Callable, Sequence

RESTART_EXIT_STATUS = 75
MAX_CRASHES = 5
CRASH_WINDOW = 600.0
BACKOFF = (5.0, 10.0, 20.0, 40.0, 60.0)


def _start(command: Sequence[str]) -> int:
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform == "win32" else 0
    return subprocess.call(list(command), creationflags=flags)  # noqa: S603


def supervise(
    command: Sequence[str],
    *,
    run: Callable[[Sequence[str]], int] = _start,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
) -> int:
    """Run ``command`` until it exits 0, restarting it as described above."""
    crashes: list[float] = []
    while True:
        status = run(command)
        if status == 0:
            return 0
        if status == RESTART_EXIT_STATUS:
            continue
        now = clock()
        crashes = [at for at in crashes if now - at < CRASH_WINDOW] + [now]
        if len(crashes) >= MAX_CRASHES:
            return status
        sleep(BACKOFF[min(len(crashes), len(BACKOFF)) - 1])
