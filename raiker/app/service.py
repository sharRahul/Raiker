"""Start Raiker in the background the way each platform already starts things.

BUG-40. The distribution design is explicit that *native service managers are
preferred over a custom daemon manager*, and names one per platform. That
preference is not a style choice: a supervisor Raiker wrote itself would have to
re-solve start-at-login, restart-on-failure, per-user isolation and log capture —
four problems the operating system has already solved and the owner already
knows how to inspect.

So this module writes one definition file per platform and hands activation to
that platform's own tool:

============  ===========================================  ================================
Platform      Mechanism                                    Activated with
============  ===========================================  ================================
macOS         ``launchd`` LaunchAgent (per-user)            ``launchctl bootstrap gui/<uid>``
Linux         ``systemd --user`` unit                       ``systemctl --user enable --now``
Windows       per-user Task Scheduler logon task            ``schtasks /create /xml``
============  ===========================================  ================================

The Windows choice deserves its reason (RU-13). A Startup folder entry starts
the host at sign-in but supervises nothing: **Restart** (exit 75) or a crash left
the host stopped. A per-user logon task needs no elevation, is inspected and
removed with the system's own ``schtasks``, and runs ``raiker-app --supervise``
(``raiker/app/supervisor.py``), which restarts the host on 75 and on a crash.
The task definition is also kept as a file, so install, inspect and uninstall
stay the same three operations as on the other two platforms. A Startup entry
from an older Raiker is removed when the task is installed. The Windows
*service* path in the design belongs to the explicitly-configured shared host,
which is a separate, administrator-initiated decision.

Everything is per-user. Nothing here writes outside the invoking user's own home
directory, asks for elevation, or registers a system-wide daemon; a shared host
remains the deliberate, separately-reviewed configuration the design describes.
"""

from __future__ import annotations

import os
import platform
import shlex
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from xml.sax.saxutils import escape

from raiker.contracts.views import View

APP_LABEL = "com.raiker.host"
UNIT_NAME = "raiker.service"
WINDOWS_ENTRY = "Raiker.cmd"
WINDOWS_TASK = "Raiker host"
WINDOWS_MECHANISM = "Windows logon task (supervised)"


@dataclass(frozen=True)
class ServicePlan:
    """What registering the background host on this platform would do.

    Held as data rather than performed inline so the same description can be
    shown to the owner before anything is written, checked in a test on a
    platform it does not target, and executed — three uses, one source.
    """

    supported: bool
    mechanism: str
    label: str
    path: Path | None
    contents: str
    activate: list[list[str]]
    deactivate: list[list[str]]
    note: str
    encoding: str = "utf-8"
    legacy: tuple[Path, ...] = ()
    # False where the definition does nothing until the manager accepts it
    # (Windows: a task XML schtasks refused starts nothing at sign-in).
    file_is_registration: bool = True
    # Linux: the file that records "registering turned lingering on", written
    # when ``enables_linger`` activation succeeds, so removing the registration
    # turns off only what Raiker turned on.
    linger_marker: Path | None = None
    enables_linger: bool = False

    def described_activation(self) -> str:
        """The activation commands as the owner would type them."""
        return "; ".join(shlex.join(command) for command in self.activate)


@dataclass(frozen=True)
class ServiceRegistration(View):
    """Whether the background host is registered, and what registered it."""

    supported: bool
    registered: bool
    mechanism: str
    label: str
    path: str | None
    note: str
    # Whether the registered host keeps running while the owner is signed out
    # (Linux with lingering). Elsewhere it comes back at the next sign-in.
    runs_signed_out: bool = False
    # Whether the service manager runs the host that answered. A unit
    # registered while a desktop-started host held the port joins that host and
    # exits, leaving nobody to restart it (RU-13). Equal to ``registered`` where
    # this cannot be told (another platform, or asked from outside the host).
    owns_host: bool = False

    @property
    def can_restart(self) -> bool:
        """Whether this registration's manager restarts an exit with status 75."""
        return self.registered and self.owns_host and self.mechanism in {
            "systemd --user", "launchd LaunchAgent (per-user)", WINDOWS_MECHANISM,
        }


def detect_os(system: str | None = None) -> str:
    """``windows``, ``macos``, ``linux``, or ``posix`` for anything else."""
    name = (system or platform.system()).lower()
    if name.startswith("win"):
        return "windows"
    if name == "darwin":
        return "macos"
    if name == "linux":
        return "linux"
    return "posix"


def launch_command(workspace: Path, port: int) -> list[str]:
    """How the service manager should start Raiker.

    The installed console script is preferred because it survives a virtualenv
    being activated differently at login; ``python -m`` is the fallback for a
    checkout that was never installed. ``--no-browser`` is not optional: a
    background service that opens a browser window at sign-in is a background
    service nobody keeps enabled.
    """
    if getattr(sys, "frozen", False):
        base = [sys.executable]
    else:
        executable = shutil.which("raiker-app")
        base = [executable] if executable else [sys.executable, "-m", "raiker.app.launcher"]
    return [*base, "--no-browser", "--workspace", str(workspace), "--port", str(port)]


def service_plan(
    workspace: str | Path,
    *,
    port: int,
    os_name: str | None = None,
    home: Path | None = None,
) -> ServicePlan:
    """The registration this platform would receive. Never touches the disk."""
    name = os_name or detect_os()
    root = Path(home) if home is not None else Path.home()
    target = Path(workspace).resolve()
    command = launch_command(target, port)
    if name == "macos":
        return _macos_plan(root, command)
    if name == "linux":
        return _linux_plan(root, command, target, real_home=home is None)
    if name == "windows":
        return _windows_plan(root, command, real_home=home is None)
    return ServicePlan(
        supported=False,
        mechanism="none",
        label=APP_LABEL,
        path=None,
        contents="",
        activate=[],
        deactivate=[],
        note=(
            "This platform has no service manager Raiker knows how to register "
            "with. Start it with `raiker-app`, or add it to whatever supervisor "
            "you already use."
        ),
    )


def _macos_plan(home: Path, command: list[str]) -> ServicePlan:
    path = home / "Library" / "LaunchAgents" / f"{APP_LABEL}.plist"
    arguments = "\n".join(f"      <string>{escape(part)}</string>" for part in command)
    logs = home / "Library" / "Logs" / "Raiker"
    contents = f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key>
    <string>{APP_LABEL}</string>
    <key>ProgramArguments</key>
    <array>
{arguments}
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <dict>
      <key>SuccessfulExit</key>
      <false/>
    </dict>
    <key>ProcessType</key>
    <string>Background</string>
    <key>StandardOutPath</key>
    <string>{escape(str(logs / "host.log"))}</string>
    <key>StandardErrorPath</key>
    <string>{escape(str(logs / "host.error.log"))}</string>
  </dict>
</plist>
"""
    domain = f"gui/{os.getuid()}" if hasattr(os, "getuid") else "gui/501"
    return ServicePlan(
        supported=True,
        mechanism="launchd LaunchAgent (per-user)",
        label=APP_LABEL,
        path=path,
        contents=contents,
        # `bootstrap`/`bootout` are the modern launchctl verbs; `kickstart` makes
        # the agent start now rather than at the next sign-in.
        activate=[
            ["launchctl", "bootstrap", domain, str(path)],
            ["launchctl", "kickstart", "-k", f"{domain}/{APP_LABEL}"],
        ],
        deactivate=[["launchctl", "bootout", f"{domain}/{APP_LABEL}"]],
        note=(
            "A LaunchAgent runs as you, only while you are signed in, and is "
            "restarted by launchd if it exits unexpectedly."
        ),
    )


def linger_enabled() -> bool:
    """Whether systemd keeps this user's services running while signed out."""
    user = os.environ.get("USER") or os.environ.get("LOGNAME") or ""
    if not user or shutil.which("loginctl") is None:
        return False
    try:
        result = subprocess.run(  # noqa: S603
            ["loginctl", "show-user", user, "--property=Linger", "--value"],  # noqa: S607
            capture_output=True, text=True, timeout=10, check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return False
    return result.returncode == 0 and result.stdout.strip() == "yes"


def systemd_runs(pid: int) -> bool:
    """Whether ``pid`` is the main process of the ``systemd --user`` unit."""
    if shutil.which("systemctl") is None:
        return False
    try:
        result = subprocess.run(  # noqa: S603
            ["systemctl", "--user", "show", UNIT_NAME, "--property=MainPID", "--value"],  # noqa: S607
            capture_output=True, text=True, timeout=10, check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return False
    return result.returncode == 0 and result.stdout.strip() == str(pid)


def handover_command(os_name: str | None = None) -> list[str] | None:
    """What starts the registered host once this one has let go of its port.

    Linux only: there the registered unit joined the running host and exited,
    so the running host quits and asks systemd to start the unit (RU-13).
    """
    return ["systemctl", "--user", "start", UNIT_NAME] if (os_name or detect_os()) == "linux" else None


def _linux_plan(home: Path, command: list[str], workspace: Path, *, real_home: bool = False) -> ServicePlan:
    """A ``systemd --user`` unit, with lingering so it outlives a sign-out (RU-13).

    Without lingering the user's manager, and the host with it, stops at
    sign-out and starts again only at the next sign-in, so a routine due while
    signed out (or after a reboot nobody signed in to) never runs. Registering
    therefore turns lingering on for the owner's own account, which logind
    allows without elevation, and removing the registration turns it off again
    only if registering was what turned it on.
    """
    path = home / ".config" / "systemd" / "user" / UNIT_NAME
    marker = home / ".config" / "raiker" / "linger-enabled-by-raiker"
    lingering = real_home and linger_enabled()
    contents = f"""[Unit]
Description=Raiker governed agent host
Documentation=https://github.com/sharRahul/Raiker
After=network.target

[Service]
Type=simple
ExecStart={shlex.join(command)}
WorkingDirectory={workspace}
Restart=on-failure
RestartSec=5
# The exit status the host uses for "the owner pressed Restart" (see
# raiker/api/routes_host.py). Without this, a deliberate restart would read as a
# clean exit and systemd would leave the host stopped.
RestartForceExitStatus=75
# The host is loopback-only and owns nothing outside its own workspace; these
# keep a service manager restart from being a privilege escalation path.
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=default.target
"""
    return ServicePlan(
        supported=True,
        mechanism="systemd --user",
        label=UNIT_NAME,
        path=path,
        contents=contents,
        activate=[
            *([["loginctl", "enable-linger"]] if real_home and not lingering else []),
            ["systemctl", "--user", "daemon-reload"],
            ["systemctl", "--user", "enable", "--now", UNIT_NAME],
        ],
        # `disable`, not `disable --now`: the host answering **Stop keeping
        # Raiker running** may be the unit's own, and stopping it would cut
        # the owner's request off. It keeps running until they quit it.
        deactivate=[
            ["systemctl", "--user", "disable", UNIT_NAME],
            ["systemctl", "--user", "daemon-reload"],
            *([["loginctl", "disable-linger"]] if real_home and marker.is_file() else []),
        ],
        note=(
            "A --user unit that runs as you; with lingering on it keeps running "
            "while you are signed out and starts at boot."
            if lingering
            else "A --user unit that runs as you. Lingering is off, so it stops "
            "when you sign out and starts again when you sign in."
        ),
        linger_marker=marker if real_home else None,
        enables_linger=real_home and not lingering,
    )


def _windows_user() -> str:
    user = os.environ.get("USERNAME", "")
    domain = os.environ.get("USERDOMAIN", "")
    return f"{domain}\\{user}" if domain and user else user


def _windows_supervised(command: list[str]) -> list[str]:
    """The task's command: the launcher with ``--supervise`` before the host's arguments.

    A source checkout runs ``pythonw`` where it exists, so signing in does not
    open a console window for the host.
    """
    if getattr(sys, "frozen", False):
        return [command[0], "--supervise", *command[1:]]
    python = Path(sys.executable)
    windowless = python.with_name("pythonw.exe")
    interpreter = str(windowless) if windowless.is_file() else str(python)
    host_args = command[command.index("--no-browser"):]
    return [interpreter, "-m", "raiker.app.launcher", "--supervise", *host_args]


def _windows_plan(home: Path, command: list[str], *, real_home: bool = True) -> ServicePlan:
    startup = (
        home
        / "AppData"
        / "Roaming"
        / "Microsoft"
        / "Windows"
        / "Start Menu"
        / "Programs"
        / "Startup"
        / WINDOWS_ENTRY
    )
    path = home / "AppData" / "Local" / "Raiker" / "raiker-host-task.xml"
    supervised = _windows_supervised(command)
    arguments = subprocess.list2cmdline(supervised[1:])
    user = escape(_windows_user())
    # A source checkout's `-m raiker...` must import this checkout, not
    # whatever a virtualenv's editable install points at.
    working = (
        ""
        if getattr(sys, "frozen", False)
        else "\n      " + f"<WorkingDirectory>{escape(str(Path(__file__).resolve().parents[2]))}</WorkingDirectory>"
    )
    contents = f"""<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>Keeps Raiker running for you after sign-in and restarts it when it stops (raiker-app service).</Description>
  </RegistrationInfo>
  <Triggers>
    <LogonTrigger>
      <Enabled>true</Enabled>
      <UserId>{user}</UserId>
    </LogonTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>{user}</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <RestartOnFailure>
      <Interval>PT1M</Interval>
      <Count>3</Count>
    </RestartOnFailure>
    <Enabled>true</Enabled>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>{escape(supervised[0])}</Command>
      <Arguments>{escape(arguments)}</Arguments>{working}
    </Exec>
  </Actions>
</Task>
"""
    return ServicePlan(
        supported=True,
        mechanism=WINDOWS_MECHANISM,
        label=WINDOWS_TASK,
        path=path,
        contents=contents,
        # Task Scheduler registers tasks for the signed-in user only; a plan for
        # another home (tests, an uninstall preview) must not touch it.
        activate=[["schtasks", "/create", "/tn", WINDOWS_TASK, "/xml", str(path), "/f"]] if real_home else [],
        deactivate=[["schtasks", "/delete", "/tn", WINDOWS_TASK, "/f"]] if real_home else [],
        note=(
            "Starts when you sign in to Windows, as you, and starts again after "
            "Restart or a crash. A shared host is a Windows service and a "
            "separate, administrator-made decision."
        ),
        encoding="utf-16",
        legacy=(startup,),
        file_is_registration=False,
    )


def registration(
    workspace: str | Path,
    *,
    port: int,
    os_name: str | None = None,
    home: Path | None = None,
    host_pid: int | None = None,
) -> ServiceRegistration:
    """Whether the background host is currently registered on this platform.

    ``host_pid`` is the answering host's own process, passed by the host; on
    Linux it is checked against the unit's main process.
    """
    plan = service_plan(workspace, port=port, os_name=os_name, home=home)
    # One per-user definition is shared by all workspaces. Its existence alone
    # cannot say which workspace or port it starts. Fail closed on unreadable
    # or edited definitions rather than promising this host will come back.
    try:
        registered = bool(
            plan.path is not None
            and plan.path.read_bytes().decode(plan.encoding).replace("\r\r\n", "\n").replace("\r\n", "\n")
            == plan.contents.replace("\r\n", "\n")
        )
    except (OSError, UnicodeError):
        registered = False
    if registered and not plan.file_is_registration and home is None and detect_os() == "windows":
        # The file is only the definition; the task must exist for it to run.
        _ran, failed = run_all([["schtasks", "/query", "/tn", plan.label]])
        registered = not failed
    name = os_name or detect_os()
    return ServiceRegistration(
        supported=plan.supported,
        registered=registered,
        mechanism=plan.mechanism,
        label=plan.label,
        path=str(plan.path) if plan.path is not None else None,
        note=plan.note,
        runs_signed_out=registered and name == "linux" and home is None and linger_enabled(),
        owns_host=registered and (
            host_pid is None or name != "linux" or home is not None or systemd_runs(host_pid)
        ),
    )


@dataclass(frozen=True)
class ServiceActionResult:
    """What an install or uninstall actually did, including what it could not."""

    ok: bool
    written: str | None
    ran: list[str]
    failed: list[str]
    message: str


def install(plan: ServicePlan, *, activate: bool = True) -> ServiceActionResult:
    """Write the definition and ask the platform to load it.

    A failed activation is reported, not raised, and never rolls the file back:
    the definition on disk is correct and useful on its own (it takes effect at
    the next sign-in), and a headless session where ``launchctl`` or
    ``systemctl`` cannot reach its manager is a normal thing to be in — not a
    reason to leave the owner with nothing.
    """
    if not plan.supported or plan.path is None:
        return ServiceActionResult(False, None, [], [], plan.note)
    plan.path.parent.mkdir(parents=True, exist_ok=True)
    plan.path.write_text(plan.contents, encoding=plan.encoding, newline="")
    ran, failed = ([], []) if not activate else run_all(plan.activate)
    if failed and not plan.file_is_registration:
        plan.path.unlink(missing_ok=True)
        return ServiceActionResult(
            False, None, ran, failed,
            f"{plan.mechanism} did not accept the registration ({'; '.join(failed)}).",
        )
    if not failed:
        # An older registration (the Windows Startup entry) would start a
        # second, unsupervised host at sign-in.
        for old in plan.legacy:
            old.unlink(missing_ok=True)
        if plan.enables_linger and plan.linger_marker is not None:
            plan.linger_marker.parent.mkdir(parents=True, exist_ok=True)
            plan.linger_marker.write_text("Raiker's registration turned lingering on.\n", encoding="utf-8")
    message = (
        f"Registered with {plan.mechanism}."
        if not failed
        else (
            f"Wrote {plan.path}, but the service manager did not accept it "
            f"({'; '.join(failed)}). It will still start at your next sign-in."
        )
    )
    return ServiceActionResult(True, str(plan.path), ran, failed, message)


def uninstall(plan: ServicePlan) -> ServiceActionResult:
    """Unload the definition and delete it. Idempotent by construction."""
    if not plan.supported or plan.path is None:
        return ServiceActionResult(False, None, [], [], plan.note)
    ran, failed = run_all(plan.deactivate)
    existed = plan.path.is_file() or any(old.is_file() for old in plan.legacy)
    plan.path.unlink(missing_ok=True)
    for old in plan.legacy:
        old.unlink(missing_ok=True)
    if plan.linger_marker is not None and "loginctl disable-linger" in ran:
        plan.linger_marker.unlink(missing_ok=True)
    message = (
        f"Removed the {plan.mechanism} registration."
        if existed
        else "There was no background registration to remove."
    )
    return ServiceActionResult(True, str(plan.path) if existed else None, ran, failed, message)


def run_all(commands: list[list[str]]) -> tuple[list[str], list[str]]:
    """Run each command, collecting what worked and what did not. Never raises.

    Public because `raiker.app.desktop_entry` needs exactly this behaviour for
    its own activation step, and a second copy of "run these, report what
    failed, raise nothing" is how the two would drift.
    """
    ran: list[str] = []
    failed: list[str] = []
    for command in commands:
        printed = shlex.join(command)
        if shutil.which(command[0]) is None:
            failed.append(f"{command[0]} is not installed")
            continue
        try:
            result = subprocess.run(  # noqa: S603
                command, capture_output=True, text=True, timeout=30, check=False
            )
        except (OSError, subprocess.SubprocessError) as error:
            failed.append(f"{printed}: {type(error).__name__}")
            continue
        if result.returncode == 0:
            ran.append(printed)
        else:
            detail = (result.stderr or result.stdout or "").strip().splitlines()
            failed.append(f"{printed}: {detail[0] if detail else f'exit {result.returncode}'}")
    return ran, failed
