# SPDX-License-Identifier: Apache-2.0
"""Governed command runs, their output and receipts, and credential deltas."""

from __future__ import annotations

from typing import Any, Literal, NotRequired

from typing_extensions import TypedDict

CommandRunState = Literal[
    "queued", "starting", "running", "finalizing", "succeeded",
    "failed", "timed_out", "cancelled", "contained", "lost",
]


class CommandRunView(TypedDict):
    """A run as its owner sees it: never the template or the principals behind it."""

    run_id: str
    session_id: str
    turn_id: str
    action_id: str
    authority_kind: str
    authority_id: str
    state: CommandRunState
    profile_id: str
    backend: str
    safe_display: str
    started_at: str | None
    completed_at: str | None
    lease_expires_at: str | None
    exit_code: int | None
    termination_reason: str | None
    stdout_bytes: int
    stderr_bytes: int
    truncated: bool
    redaction_count: int
    receipt_digest: str | None
    created_at: str
    updated_at: str
    cwd: str


class CommandChunkView(TypedDict):
    run_id: str
    sequence: int
    stream: Literal["stdout", "stderr", "system"]
    text: str
    byte_count: int
    emitted_at: str
    start_byte_offset: int
    end_byte_offset: int


class CommandReceiptView(TypedDict):
    run_id: str
    state: CommandRunState
    exit_code: int | None
    termination_reason: str
    completed_at: str
    evidence: dict[str, Any]
    digest: str


class CommandRunList(TypedDict):
    runs: list[CommandRunView]


class CommandRunDetail(TypedDict):
    run: CommandRunView


class CommandOutput(TypedDict):
    """Output after a sequence number; ``next_after`` is where the next read starts."""

    chunks: list[CommandChunkView]
    next_after: int


class CommandReceiptAnswer(TypedDict):
    receipt: CommandReceiptView | None


class CommandStopped(TypedDict):
    ok: bool
    run: CommandRunView


class CredentialDeltaFile(TypedDict):
    path: str
    kind: str
    size: NotRequired[int]


class CredentialDeltaManifest(TypedDict):
    files: list[CredentialDeltaFile]


class CredentialDeltaView(TypedDict):
    """Safe metadata only; encrypted handles and matcher material stay internal."""

    run_id: str
    environment_profile_id: str
    state: Literal["scanning", "clean", "quarantined", "resolving", "cleanup_failed"]
    manifest: CredentialDeltaManifest
    delta_digest: str
    scan_digest: str
    scan_rule_version: str
    cleanup_status: str
    created_at: str
    recipient_boundary: Literal["disposable_container_tcb"]


class CredentialDeltaList(TypedDict):
    deltas: list[CredentialDeltaView]


class CredentialDeltaDiscarded(TypedDict):
    ok: bool
    receipt: dict[str, Any] | None


class TaskWorkspaceRejection(TypedDict):
    path: str
    reason: str


class TaskWorkspaceView(TypedDict):
    """A session's disposable copy and what its commands changed in it.

    Paths are relative to the copied folder (``source``, itself relative to the
    Raiker workspace). Nothing here has reached the project until promoted.
    """

    workspace_id: str
    review_revision: str
    session_id: str
    source: str
    created_at: float
    created: list[str]
    modified: list[str]
    deleted: list[str]
    #: Produced by the task but never promotable: links, special files, `.git`.
    rejected: list[TaskWorkspaceRejection]
    #: BD-4 — changed paths the owner also changed in the project since the copy
    #: was taken. Apply refuses them unless each is chosen for overwrite.
    conflicts: list[str]


class TaskWorkspaceList(TypedDict):
    workspaces: list[TaskWorkspaceView]


class TaskWorkspaceFileDiff(TypedDict):
    """One changed file of a copy, as a unified diff against the project.

    ``binary`` is true when either side is not text, and then ``diff`` is
    empty; ``truncated`` says the diff was cut at its size bound.
    """

    workspace_id: str
    review_revision: str
    path: str
    status: Literal["created", "modified", "deleted"]
    diff: str
    binary: bool
    truncated: bool


class TaskWorkspacePromoted(TypedDict):
    ok: bool
    workspace_id: str
    created: list[str]
    modified: list[str]
    deleted: list[str]
    #: SB-5 — undo this Apply with POST /api/command-promotions/{id}/undo.
    promotion_id: str


class TaskWorkspaceUndone(TypedDict):
    ok: bool
    promotion_id: str
    #: Files the Apply had created, now removed.
    removed: list[str]
    #: Files put back to what they were before the Apply.
    restored: list[str]


class TaskWorkspaceDiscarded(TypedDict):
    ok: bool
    workspace_id: str


class MxcProbeView(TypedDict):
    """RU-05 — the last measurement of Microsoft's MXC ProcessContainer here."""

    available: bool
    reason_code: str | None
    #: observation name -> "enforced" | "unenforced" | "indeterminate"
    observations: dict[str, str]
    sdk_version: str | None
    #: False: Raiker's runner is built with MXC's telemetry routing off.
    telemetry_routed: bool | None
    checked_at: str


class CommandSandboxView(TypedDict):
    """Which boundary sandboxed commands use, and whether WSL2 is ready."""

    #: "account" (Windows toolchains) or "wsl" (Linux toolchains in WSL2).
    windows_backend: str
    #: Whether this host is Windows, where the choice applies.
    applies: bool
    #: Raiker's WSL2 distribution is set up and its Linux runner installed.
    wsl_configured: bool
    #: What is missing when it is not, in the runner's own words.
    wsl_missing: list[str]
    #: The setup command for this install, with the bundled Linux runner's
    #: path; None when this install carries no Linux runner.
    wsl_setup_command: str | None
    #: Off Windows: whether this system's own boundary is present (Bubblewrap on
    #: Linux). None where Raiker cannot tell from here (macOS, Windows).
    native_ready: bool | None
    #: Off Windows, when it is not: the one command that installs it here, for
    #: this distribution's package manager; None when unknown.
    native_install_command: str | None
    #: True only when the native probe measures every mandatory observation.
    enforced: NotRequired[bool]
    #: RU-05 — Windows: the last MXC measurement, or None if never measured.
    mxc: NotRequired[MxcProbeView | None]


class CommandEgressView(TypedDict):
    """The owner's allow-list for sandboxed command downloads."""

    enabled: bool
    domains: list[str]
    #: The package registries Raiker suggests, for "restore defaults".
    defaults: list[str]
