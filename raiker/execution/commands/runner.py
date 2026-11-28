from __future__ import annotations

import contextlib
import os
import queue
import signal
import subprocess
import threading
import time
from collections.abc import Callable, Iterator, Sequence
from pathlib import Path
from typing import Any, Protocol

from raiker.execution.commands.models import CommandRequest, CommandState
from raiker.execution.commands.process_freeze import (
    DEFAULT_FROZEN_LIMIT_SECONDS,
    freeze_tree,
    thaw_quietly,
    thaw_tree,
)
from raiker.execution.commands.redactor import StreamingRedactor


class StreamProcess(Protocol):
    def iter_events(self) -> Iterator[tuple[str, bytes]]: ...
    def wait(self) -> int: ...
    def poll(self) -> int | None: ...
    def terminate_tree(self) -> None: ...
    def write(self, data: bytes) -> None: ...


class CommandSink(Protocol):
    def configure_limit(self, limit: int) -> None: ...
    def record_raw(self, stream: str, byte_count: int) -> None: ...
    def append_safe(self, stream: str, data: bytes) -> None: ...
    def mark_redactions(self, count: int) -> None: ...
    def record_input(self, byte_count: int) -> None: ...
    def complete(self, state: CommandState, returncode: int | None) -> None: ...


class MemoryCommandSink:
    def __init__(self) -> None:
        self.max_output_bytes = 100_000
        self.stdout_bytes = 0
        self.stderr_bytes = 0
        self.stdout_text = ""
        self.stderr_text = ""
        self.truncated = False
        self.redaction_count = 0
        self.input_events: list[dict[str, int]] = []
        self.state: CommandState | None = None
        self.returncode: int | None = None

    @property
    def captured_text(self) -> str:
        return self.stdout_text + self.stderr_text

    def configure_limit(self, limit: int) -> None:
        self.max_output_bytes = limit

    def record_raw(self, stream: str, byte_count: int) -> None:
        if stream == "stderr":
            self.stderr_bytes += byte_count
        else:
            self.stdout_bytes += byte_count

    def append_safe(self, stream: str, data: bytes) -> None:
        captured = len(self.captured_text.encode("utf-8"))
        remaining = max(0, self.max_output_bytes - captured)
        if len(data) > remaining:
            self.truncated = True
        text = data[:remaining].decode("utf-8", errors="replace")
        if stream == "stderr":
            self.stderr_text += text
        else:
            self.stdout_text += text

    def mark_redactions(self, count: int) -> None:
        self.redaction_count += count

    def record_input(self, byte_count: int) -> None:
        self.input_events.append({"byte_count": byte_count})

    def complete(self, state: CommandState, returncode: int | None) -> None:
        self.state = state
        self.returncode = returncode


def pty_supported() -> bool:
    """Whether this platform can give a governed command a real terminal.

    POSIX can: `openpty` produces a controlling terminal the child owns, and the
    runtime keeps the master side. Windows cannot, and the reason is specific
    rather than a shrug — `CreatePseudoConsole` builds its console objects in the
    *caller's* context, which an AppContainer token cannot reach without an
    explicit capability, and `PROC_THREAD_ATTRIBUTE_PSEUDOCONSOLE` is documented
    as incompatible with the handle-list attribute the boundary requires. A PTY
    that only works with the sandbox turned off is not the control being asked
    for, so Windows says no here rather than offering a weaker thing under the
    same name.
    """
    return os.name != "nt"


class _PtyProcess:
    """A child with a controlling terminal, and one merged output stream.

    A PTY is a single duplex channel by construction: the kernel gives the child
    one terminal, and stdout and stderr are the same file description on the
    other side of it. Reporting the merged stream as ``stdout`` is therefore not
    a simplification — there is no second stream to separate — and the redactor
    still sees every byte before anything is stored.
    """

    def __init__(
        self,
        argv: Sequence[str],
        cwd: Path,
        env: dict[str, str],
    ) -> None:
        import pty as pty_module

        self._master, replica = pty_module.openpty()  # type: ignore[attr-defined]
        try:
            self._process = subprocess.Popen(  # noqa: S603 - argv is a validated command contract
                list(argv),
                cwd=cwd,
                env=env,
                stdin=replica,
                stdout=replica,
                stderr=replica,
                bufsize=0,
                # `start_new_session` makes the child a session leader, which is
                # what lets the replica become its *controlling* terminal — and
                # what makes `killpg` reap the whole tree rather than one process.
                start_new_session=True,
            )
        except BaseException:
            # A launch that raised leaves no reader and no writer, so both ends
            # have to go — closing only the replica would leak one file
            # descriptor per refused command.
            os.close(self._master)
            os.close(replica)
            raise
        # The runtime must not keep the replica open: while any process holds
        # it, reads on the master never see EOF and `iter_events` would hang
        # for the full deadline after the child had already exited.
        os.close(replica)
        self.pty = True
        self.pid = self._process.pid

    def iter_events(self) -> Iterator[tuple[str, bytes]]:
        try:
            while True:
                try:
                    data = os.read(self._master, 4096)
                except OSError:
                    # A PTY master reports the child's exit as EIO on Linux and
                    # as EOF on macOS. Both mean the same thing here.
                    break
                if not data:
                    break
                yield "stdout", data
        finally:
            with contextlib.suppress(OSError):
                os.close(self._master)

    def wait(self) -> int:
        return self._process.wait()

    def poll(self) -> int | None:
        return self._process.poll()

    def terminate_tree(self) -> None:
        if self._process.poll() is not None:
            return
        with contextlib.suppress(ProcessLookupError, OSError):
            os.killpg(  # type: ignore[attr-defined]
                os.getpgid(self._process.pid), signal.SIGKILL  # type: ignore[attr-defined]
            )

    def write(self, data: bytes) -> None:
        os.write(self._master, data)


class _PopenProcess:
    def __init__(
        self,
        argv: Sequence[str],
        cwd: Path,
        env: dict[str, str],
        *,
        pty: bool,
    ) -> None:
        if pty:  # pragma: no cover - `default_process_factory` routes PTY away
            raise RuntimeError("command_pty_backend_unavailable")
        creationflags = (
            int(getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)) if os.name == "nt" else 0
        )
        self._process = subprocess.Popen(  # noqa: S603 - argv is a validated command contract
            list(argv),
            cwd=cwd,
            env=env,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            bufsize=0,
            creationflags=creationflags,
            start_new_session=os.name != "nt",
        )
        self.pty = False
        self.pid = self._process.pid

    def iter_events(self) -> Iterator[tuple[str, bytes]]:
        events: queue.Queue[tuple[str, bytes | None]] = queue.Queue()

        def read(stream: str, pipe: Any) -> None:
            try:
                while True:
                    data = pipe.read(4096)
                    if not data:
                        break
                    events.put((stream, data))
            finally:
                events.put((stream, None))

        assert self._process.stdout is not None and self._process.stderr is not None
        readers = [
            threading.Thread(target=read, args=("stdout", self._process.stdout), daemon=True),
            threading.Thread(target=read, args=("stderr", self._process.stderr), daemon=True),
        ]
        for reader in readers:
            reader.start()
        closed = 0
        while closed < len(readers):
            stream, data = events.get()
            if data is None:
                closed += 1
            else:
                yield stream, data

    def wait(self) -> int:
        return self._process.wait()

    def poll(self) -> int | None:
        return self._process.poll()

    def terminate_tree(self) -> None:
        if self._process.poll() is not None:
            return
        if os.name == "nt":
            stopped = subprocess.run(  # noqa: S603,S607 - fixed OS process-tree utility
                ["taskkill", "/PID", str(self._process.pid), "/T", "/F"],
                capture_output=True,
                check=False,
            )
            # A surrounding Windows sandbox can deny taskkill even for this
            # process's own child. The run must still become terminal rather
            # than claiming it was cancelled forever. Closing stdin releases
            # stdin-bound tools; kill is the final direct-child fallback.
            if stopped.returncode != 0 and self._process.poll() is None:
                if self._process.stdin is not None:
                    with contextlib.suppress(OSError):
                        self._process.stdin.close()
                with contextlib.suppress(OSError):
                    self._process.kill()
        else:
            with contextlib.suppress(ProcessLookupError):
                os.killpg(  # type: ignore[attr-defined]  # Unix-only branch
                    self._process.pid,
                    signal.SIGKILL,  # type: ignore[attr-defined]  # Unix-only branch
                )

    def write(self, data: bytes) -> None:
        if self._process.stdin is None:
            raise RuntimeError("command_input_unavailable")
        self._process.stdin.write(data)
        self._process.stdin.flush()


class RunningProcess:
    def __init__(
        self,
        process: StreamProcess,
        request: CommandRequest,
        sink: CommandSink,
        *,
        pty: bool,
        registered_secrets: tuple[str, ...],
    ) -> None:
        self.process = process
        self.request = request
        self.sink = sink
        self.pty = pty
        self._registered_secrets = registered_secrets
        self._done = threading.Event()
        self._state: CommandState | None = None
        self._forced_state: CommandState | None = None
        self._lock = threading.Lock()
        sink.configure_limit(request.max_output_bytes)
        self._worker = threading.Thread(target=self._pump, daemon=True)
        self._worker.start()
        self._timer = threading.Timer(request.timeout_seconds, self._timeout)
        self._timer.daemon = True
        self._timer.start()
        self._started = time.monotonic()
        self._paused_at: float | None = None
        self._frozen_timer: threading.Timer | None = None
        #: Why a command stopped when its state alone does not say (RU-14).
        self.stopped_reason: str | None = None

    def _pump(self) -> None:
        redactor = StreamingRedactor(registered=self._registered_secrets)
        active_stream: str | None = None
        returncode: int | None = None
        try:
            for stream, data in self.process.iter_events():
                selected = stream if stream in {"stdout", "stderr", "system"} else "system"
                self.sink.record_raw(selected, len(data))
                if active_stream is not None and selected != active_stream:
                    # stdout/stderr are one visual transcript. A visible,
                    # non-whitespace boundary prevents two independently benign
                    # fragments from reconstructing a canonical or registered
                    # credential when a client concatenates ordered chunks.
                    boundary = f"\n[stream:{selected}]\n".encode()
                    safe = redactor.feed(boundary)
                    if safe:
                        self.sink.append_safe("system", safe)
                active_stream = selected
                safe = redactor.feed(data)
                if safe:
                    self.sink.append_safe(selected, safe)
            returncode = self.process.wait()
            safe = redactor.finish()
            if safe:
                self.sink.append_safe(active_stream or "system", safe)
            self.sink.mark_redactions(redactor.redaction_count)
            with self._lock:
                state = self._forced_state or (
                    CommandState.SUCCEEDED if returncode == 0 else CommandState.FAILED
                )
                self._state = state
            self.sink.complete(state, returncode)
        finally:
            self._done.set()

    def _timeout(self) -> None:
        if self._done.is_set():
            return
        with self._lock:
            if self._forced_state is None:
                self._forced_state = CommandState.TIMED_OUT
        self.process.terminate_tree()

    def poll(self) -> CommandState | None:
        return self._state if self._done.is_set() else None

    def wait(self, timeout: float | None = None) -> CommandState:
        if not self._done.wait(timeout):
            raise TimeoutError("command_wait_timeout")
        self._timer.cancel()
        assert self._state is not None
        return self._state

    def write(self, value: str | bytes) -> None:
        if not self.pty:
            raise RuntimeError("command_input_requires_pty")
        data = value.encode() if isinstance(value, str) else value
        self.process.write(data)
        self.sink.record_input(len(data))

    def terminate(self) -> None:
        if self._done.is_set():
            return
        with self._lock:
            if self._forced_state is None:
                self._forced_state = CommandState.CANCELLED
        self._thaw_before_stop()
        self.process.terminate_tree()

    # ── RU-14: pause freezes the process tree; resume lets it continue ──

    @property
    def paused(self) -> bool:
        return self._paused_at is not None

    def pause(self, *, frozen_limit_seconds: float = DEFAULT_FROZEN_LIMIT_SECONDS) -> bool:
        """Freeze every process of this command. False when it cannot be frozen.

        The command's own timeout is held while it is frozen, and a command
        frozen longer than ``frozen_limit_seconds`` is stopped and reported
        (``stopped_reason == "frozen_too_long"``), never left holding the sandbox.
        """
        pid = getattr(self.process, "pid", None)
        with self._lock:
            if self._done.is_set() or self._paused_at is not None or pid is None:
                return False
            if not freeze_tree(int(pid)):
                thaw_quietly(int(pid))
                return False
            self._paused_at = time.monotonic()
            self._timer.cancel()
            self._frozen_timer = threading.Timer(frozen_limit_seconds, self._frozen_too_long)
            self._frozen_timer.daemon = True
            self._frozen_timer.start()
            return True

    def resume(self) -> bool:
        pid = getattr(self.process, "pid", None)
        with self._lock:
            if self._paused_at is None or pid is None or self._done.is_set():
                return False
            if self._frozen_timer is not None:
                self._frozen_timer.cancel()
            ran_for = self._paused_at - self._started
            # The time spent frozen is not the command's time.
            self._started = time.monotonic() - ran_for
            self._paused_at = None
            thaw_tree(int(pid))
            left = max(0.0, self.request.timeout_seconds - ran_for)
            self._timer = threading.Timer(left, self._timeout)
            self._timer.daemon = True
            self._timer.start()
            return True

    def _frozen_too_long(self) -> None:
        if self._done.is_set():
            return
        with self._lock:
            if self._forced_state is None:
                self._forced_state = CommandState.CANCELLED
            self.stopped_reason = "frozen_too_long"
        self._thaw_before_stop()
        self.process.terminate_tree()

    def _thaw_before_stop(self) -> None:
        pid = getattr(self.process, "pid", None)
        if self._paused_at is not None and pid is not None:
            if self._frozen_timer is not None:
                self._frozen_timer.cancel()
            self._paused_at = None
            thaw_quietly(int(pid))


class _RunnerTerminalProcess(_PopenProcess):
    """The native runner's own terminal, on Windows, reached over pipes.

    The sandbox account's runner builds the pseudo-console itself, as the
    account, and relays it over its stdio (`conpty_windows.rs`), so Raiker's
    side is plain pipes: what arrives on stdout is the terminal, and input is
    written to stdin. Only the native runner offers this; it is not a
    terminal for an arbitrary program.
    """

    def __init__(self, argv: Sequence[str], cwd: Path, env: dict[str, str]) -> None:
        super().__init__(argv, cwd, env, pty=False)
        self.pty = True


def native_runner_process_factory(
    argv: Sequence[str], cwd: Path, env: dict[str, str], *, pty: bool
) -> StreamProcess:
    """For the native runner: on Windows its terminal comes over pipes."""
    if pty and os.name == "nt":
        return _RunnerTerminalProcess(argv, cwd, env)
    return default_process_factory(argv, cwd, env, pty=pty)


def default_process_factory(
    argv: Sequence[str], cwd: Path, env: dict[str, str], *, pty: bool
) -> StreamProcess:
    """Pipes, or a terminal — chosen by what was asked for, not by what is easy."""
    if pty:
        if not pty_supported():
            raise RuntimeError("command_pty_platform_unsupported")
        return _PtyProcess(argv, cwd, env)
    return _PopenProcess(argv, cwd, env, pty=False)


class StreamingCommandRunner:
    def __init__(
        self,
        *,
        process_factory: Callable[..., StreamProcess] | None = None,
        registered_secrets: Sequence[str] = (),
    ) -> None:
        self._process_factory = process_factory or default_process_factory
        self._registered_secrets = tuple(registered_secrets)

    def start(
        self,
        request: CommandRequest,
        argv: Sequence[str],
        cwd: Path,
        env: dict[str, str],
        sink: CommandSink,
        *,
        pty: bool,
    ) -> RunningProcess:
        process = self._process_factory(argv, cwd, env, pty=pty)
        # A factory that quietly ignored `pty=True` would produce a run whose
        # receipt says "interactive" over a pipe the owner cannot type into.
        if pty and not bool(getattr(process, "pty", False)):
            raise RuntimeError("command_pty_backend_unavailable")
        return RunningProcess(
            process,
            request,
            sink,
            pty=pty,
            registered_secrets=self._registered_secrets,
        )
