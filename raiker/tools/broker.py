from __future__ import annotations

import contextlib
import hashlib
import json
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Any

from raiker.context.redaction import redact_text
from raiker.contracts.ids import new_id, utc_now
from raiker.contracts.models import (
    OWNER_QUESTION_TOOL,
    ClientMetadata,
    PolicyDecision,
    ToolAction,
    ToolResult,
)
from raiker.contracts.streaming import TOOL, StreamEvent
from raiker.events.types import make_event
from raiker.events.writer import EventLogWriter
from raiker.execution.commands.service import CommandService, CommandServiceError
from raiker.execution.profiles import (
    CONTAINER_ENVIRONMENT_RETIRED,
    ExecutionProfile,
    ProfileResolution,
    list_execution_profiles,
    resolve_tool_profile,
    retired_container_tools,
)
from raiker.goals.store import session_memory_withheld
from raiker.hooks.contracts import HookInput, HookOutcome
from raiker.hooks.dispatcher import HookDispatcher
from raiker.memory.capture import capture_tool_observation
from raiker.memory.governance import GovernedMemoryService
from raiker.models.tool_projection import search_tools
from raiker.models.tool_registry import (
    ARGUMENTS_WITHHELD_TOOL_NAMES,
    CONTENT_WITHHELD_TOOL_NAMES,
)
from raiker.policy.engine import PolicyEngine
from raiker.runtime.alignment import AlignmentVerdict
from raiker.runtime.identity.contracts import (
    IDENTITY_AUDIENCE,
    MachineIdentityError,
)
from raiker.runtime.identity.lifecycle import TrustedTurnIdentity
from raiker.runtime.identity.verifier import MachineIdentityVerifier
from raiker.storage.sqlite import SQLiteStore
from raiker.tools.advisor_tools import consult_advisor
from raiker.tools.codemap_tools import code_map_references, code_map_search
from raiker.tools.connection_tools import suggest_connection
from raiker.tools.connector_tools import (
    connector_read,
    gcal_read,
    github_read,
    gmail_read,
    outlook_read,
    slack_read,
)
from raiker.tools.conversation_tools import conversation_search
from raiker.tools.filesystem import (
    FilesystemSafetyError,
    diff_files,
    edit_options,
    list_directory,
    proposed_edit_snapshot,
    proposed_patch_snapshot,
    proposed_write_snapshot,
    read_file,
    stat_path,
)
from raiker.tools.git import (
    proposed_branch_snapshot,
    proposed_commit_snapshot,
    proposed_push_snapshot,
    repository_label,
    resolve_repository_root,
    run_git,
    selected_repository_subpath,
)
from raiker.tools.graph_tools import knowledge_graph
from raiker.tools.help_tools import help_read
from raiker.tools.language_tools import diagnostics, document_symbols, find_definition
from raiker.tools.mcp_tools import is_mcp_tool, mcp_call, mcp_tool_specs
from raiker.tools.memory_tools import (
    memory_get,
    memory_list,
    memory_search,
)
from raiker.tools.presentation import tool_row
from raiker.tools.search import glob, grep
from raiker.tools.skill_tools import skill_load, skill_search
from raiker.tools.vector_tools import vector_get
from raiker.tools.web_tools import weather_lookup, web_extract, web_fetch, web_search

if TYPE_CHECKING:
    from raiker.runtime.authority.models import Principal


@dataclass(frozen=True)
class ToolExecutionContext:
    """Trusted turn identity supplied by the broker, never by a model tool call."""

    session_id: str
    turn_id: str
    acting_principal_id: str
    owner_principal_id: str
    verified_identity: TrustedTurnIdentity


# What the audit trail keeps of each built-in tool is part of the tool's own
# definition (`ToolDefinition.audit`, OPT-13); these are read from it.
_METADATA_ONLY_TOOLS = ARGUMENTS_WITHHELD_TOOL_NAMES


def _drops_argument_values(tool_name: str) -> bool:
    """True when a tool's *argument values* must not enter an event payload.

    A projected MCP tool's arguments are opaque values the model composes for an
    outside program — they can carry anything the conversation contained, and
    unlike a connector's repo/number they name nothing governance-relevant. The
    MCP session log already records their *shape* rather than their value; the
    broker events do the same (BUG-12).
    """
    return tool_name in _METADATA_ONLY_TOOLS or is_mcp_tool(tool_name)


#: The ceiling a background run may occupy (BUG-194). Deliberately a hard cap
#: rather than "until it finishes": a run with no deadline is a run whose lease
#: renews forever, and the reclaim path would never fire. Two hours is long
#: enough for a real build or test suite and short enough that a wedged one is
#: reaped the same working day.
_BACKGROUND_TIMEOUT_SECONDS = 7200.0

#: Tools that read the owner's personal memory or past conversations back into
#: a turn. A goal step whose execution profile withholds memory from a hosted
#: model answers each of them ``withheld`` (PA-D02).
_PERSONAL_MEMORY_TOOLS = frozenset(
    {"memory_search", "memory_reflect", "memory_list", "memory_get", "conversation_search", "knowledge_graph", "note_read", "note_search"}
)

def _memory_reflect(workspace_root: Any, question: str, **kwargs: Any) -> dict[str, Any]:
    from raiker.memory.reflect import reflect

    return reflect(workspace_root, question, **kwargs)


_CONTENT_RESULT_TOOLS = CONTENT_WITHHELD_TOOL_NAMES
_CONTENT_RESULT_FIELDS = ("answer", "content")


def _drops_result_content(tool_name: str) -> bool:
    """True when a tool's *content* must never enter an event payload.

    Projected MCP tools (``mcp__<server>__<tool>``) join the connector family:
    what an owner-registered server returned flows to the calling model as
    untrusted data, while the audit trail keeps metadata only (BUG-12).
    """
    return tool_name in _CONTENT_RESULT_TOOLS or is_mcp_tool(tool_name)


def _bounded_int(value: Any, default: int, low: int, high: int) -> int:
    """A model-supplied count, clamped; anything that is not a number is the default."""
    if isinstance(value, bool):
        return default
    try:
        number = int(value)
    except (TypeError, ValueError):
        return default
    return max(low, min(number, high))


class ToolBroker:
    def __init__(
        self,
        *,
        workspace_root: str | Path,
        policy_engine: PolicyEngine,
        store: SQLiteStore | None = None,
        writer: EventLogWriter | None = None,
        hook_dispatcher: HookDispatcher | None = None,
        principal_id: str = "local_user",
    ) -> None:
        self.workspace_root = Path(workspace_root).resolve()
        self.policy_engine = policy_engine
        self.store = store
        # ADR-0005 — the tools this turn's persona leaves out; `tool_search`
        # never offers them. Set by the orchestrator at the start of each turn.
        self.persona_withheld_tools: frozenset[str] = frozenset()
        self.writer = writer
        self.hook_dispatcher = hook_dispatcher
        self.principal_id = principal_id
        # BUG-206 slice A — the live half of a tool call. `self.writer` makes a
        # call readable *afterwards*, on the Audit log; without a sink the same
        # facts never reach the turn that is running, which is why a tool-using
        # conversation looked exactly like one that used no tools. The runtime
        # owns this list for the length of a streamed turn and drains it beside
        # its own lifecycle events (see `RuntimeOrchestrator._sink`); when it is
        # None — a non-streamed turn, the terminal client, a direct caller — the
        # broker behaves exactly as it did before.
        self.stream_sink: list[StreamEvent] | None = None
        # The roots this turn's project may touch. Set by the runtime for the
        # length of a turn, exactly like `stream_sink` above, because it is a
        # property of the turn and not of the broker: the same broker serves a
        # managed project and an attached one. None -- a turn with no project,
        # the terminal client, a direct caller -- means workspace-only, which is
        # what confinement was before attached roots existed.
        self.path_authority: Any = None
        # BUG-218 — actions Auto's alignment check withheld this turn, so the
        # approval raised in their place can say why. Keyed by action id.
        self._alignment_withheld: dict[str, AlignmentVerdict] = {}
        # QUI-P03 — the Allow-with-limits rule a parked action ran under.
        self._limit_rule_applied: dict[str, dict[str, Any]] = {}
        self.command_service = CommandService.for_workspace(self.workspace_root)
        self.memory_service = GovernedMemoryService(
            self.workspace_root,
            store=store or SQLiteStore(self.workspace_root),
            writer=writer,
        )
        self.executors: dict[str, Callable[[dict[str, Any]], dict[str, Any]]] = {
            "read_file": lambda args: read_file(
                self.workspace_root,
                str(args.get("path", ".")),
                offset=_bounded_int(args.get("offset"), 0, 0, 10_000_000) or None,
                limit=_bounded_int(args.get("limit"), 0, 0, 100_000) or None,
                pages=str(args["pages"]) if args.get("pages") else None,
                authority=self.path_authority,
            ),
            "list_directory": lambda args: list_directory(
                self.workspace_root, str(args.get("path", ".")), authority=self.path_authority
            ),
            "glob": lambda args: glob(
                self.workspace_root,
                str(args.get("pattern", "*")),
                max_results=int(args.get("max_results", 100)),
                authority=self.path_authority,
            ),
            "grep": lambda args: grep(
                self.workspace_root,
                str(args.get("query", "")),
                str(args.get("path", ".")),
                include=str(args.get("include", "*") or "*"),
                max_results=_bounded_int(args.get("max_results"), 100, 1, 500),
                regex=args.get("regex") is True,
                ignore_case=args.get("ignore_case") is True,
                context=_bounded_int(args.get("context"), 0, 0, 5),
                authority=self.path_authority,
            ),
            "stat_path": lambda args: stat_path(
                self.workspace_root, str(args.get("path", ".")), authority=self.path_authority
            ),
            # Backlog #16 — the schema of a tool this request did not carry.
            # In-process, store-free and network-free: it reads the registry
            # Raiker ships. It grants nothing, so it needs nothing.
            "tool_search": lambda args: search_tools(
                str(args.get("query", "")),
                # This turn's projected MCP tools are searchable too, resolved
                # from the same discovery the projection uses so a search can
                # never return a tool the turn could not have been offered.
                mcp_specs=mcp_tool_specs(self.workspace_root, self.store, self.principal_id),
                # ADR-0005 — what this turn's persona leaves out (set by the orchestrator).
                withheld=self.persona_withheld_tools,
            ),
            # TOOL-72 — a suggestion the conversation draws as a card; it
            # connects nothing.
            "suggest_connection": lambda args: suggest_connection(
                str(args.get("service", "") or ""),
                str(args.get("reason", "") or ""),
                store=self.store,
                principal_id=self.principal_id,
            ),
            # TOOL-46 — the guide this install ships, static and local.
            "help_read": lambda args: help_read(
                str(args.get("slug", "") or ""),
                str(args.get("query", "") or ""),
                str(args.get("part", "") or ""),
            ),
            "diff_files": lambda args: diff_files(
                self.workspace_root,
                str(args.get("before_path", ".")),
                str(args.get("after_path", ".")),
                authority=self.path_authority,
            ),
            "git_status": lambda args: self._with_copy_changes(
                run_git(self.git_root(), "status", ["--short"]), None, with_diffs=False
            ),
            "git_diff": lambda args: self._with_copy_changes(
                run_git(self.git_root(), "diff", list(args.get("args", []))),
                list(args.get("args", [])),
                with_diffs=True,
            ),
            "git_log": lambda args: run_git(
                self.git_root(), "log", ["--oneline", "-n", str(args.get("limit", 10))]
            ),
            "write_file": lambda args: proposed_write_snapshot(
                self.workspace_root, str(args.get("path", ".")), str(args.get("text", "")),
                authority=self.path_authority,
            ),
            "edit_file": lambda args: proposed_edit_snapshot(
                self.workspace_root,
                str(args.get("path", ".")),
                str(args.get("old_text", "")),
                str(args.get("new_text", "")),
                **edit_options(args),
                authority=self.path_authority,
            ),
            "apply_patch": lambda args: proposed_patch_snapshot(
                self.workspace_root, str(args["path"]) if args.get("path") else None,
                str(args.get("patch", "")), authority=self.path_authority,
            ),
            "knowledge_graph": lambda args: knowledge_graph(
                self.workspace_root,
                str(args.get("action", "")),
                query=str(args.get("query", "")),
                entity_id=str(args.get("entity_id", "")),
                locator=str(args.get("locator", "")),
                session_id=str(args.get("session_id", "")),
                scope=args.get("scope"),
                max_results=int(args.get("max_results", 50)),
                owner_principal_id=self.owner_scope,
            ),
            "memory_search": lambda args: memory_search(
                self.workspace_root,
                str(args.get("query", "")),
                scope=args.get("scope"),
                entity_id=str(args["entity_id"]) if args.get("entity_id") else None,
                max_results=args.get("max_results", 20),
                owner_principal_id=self.owner_scope,
            ),
            "memory_reflect": lambda args: _memory_reflect(
                self.workspace_root,
                str(args.get("question", "") or args.get("query", "")),
                owner_principal_id=self.owner_scope,
                scope=args.get("scope"),
            ),
            "memory_list": lambda args: memory_list(
                self.workspace_root,
                scope=args.get("scope"),
                limit=int(args.get("limit", 50)),
                owner_principal_id=self.owner_scope,
            ),
            "memory_get": lambda args: memory_get(
                self.workspace_root,
                str(args.get("memory_id", "")),
                owner_principal_id=self.owner_scope,
            ),
            "skill_load": lambda args: skill_load(
                self.workspace_root,
                str(args.get("name", "")),
                file=str(args["file"]) if args.get("file") else None,
                owner_principal_id=self.owner_scope,
            ),
            "skill_search": lambda args: skill_search(
                self.workspace_root,
                str(args.get("query", "") or ""),
                owner_principal_id=self.owner_scope,
            ),
            "vector_get": lambda args: vector_get(
                self.workspace_root,
                str(args.get("vector_id", "")),
                owner_principal_id=self.owner_scope,
            ),
            "consult_advisor": lambda args: consult_advisor(
                self.workspace_root,
                str(args.get("question", "")),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "github_read": lambda args: github_read(
                self.workspace_root,
                str(args.get("resource", "")),
                str(args.get("repo", "")),
                args.get("number", ""),
                ref=str(args["ref"]) if args.get("ref") else None,
                path=str(args["path"]) if args.get("path") else None,
                query=str(args["query"]) if args.get("query") else None,
                store=self.store,
                principal_id=self.principal_id,
            ),
            "gmail_read": lambda args: gmail_read(
                self.workspace_root,
                str(args.get("resource", "")),
                str(args.get("message_id", "")),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "gcal_read": lambda args: gcal_read(
                self.workspace_root,
                str(args.get("resource", "")),
                str(args.get("calendar_id", "")),
                str(args.get("event_id", "")),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "outlook_read": lambda args: outlook_read(
                self.workspace_root,
                str(args.get("resource", "")),
                str(args.get("item_id", "")),
                args.get("count"),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "slack_read": lambda args: slack_read(
                self.workspace_root,
                str(args.get("resource", "")),
                str(args.get("channel", "")),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "web_fetch": lambda args: web_fetch(
                self.workspace_root,
                str(args.get("url", "")),
                args.get("max_chars"),
                args.get("pages"),
                args.get("question"),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "web_search": lambda args: web_search(
                self.workspace_root,
                str(args.get("query", "")),
                args.get("max_results", 5),
                args.get("allowed_domains") or (),
                args.get("blocked_domains") or (),
                args.get("depth"),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "web_extract": lambda args: web_extract(
                self.workspace_root,
                str(args.get("url", "")),
                str(args.get("mode", "main_content") or "main_content"),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "weather_lookup": lambda args: weather_lookup(
                self.workspace_root,
                args.get("location"),
                args.get("days", 3),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "code_map_search": lambda args: code_map_search(
                self.workspace_root,
                str(args.get("query", "")),
                args.get("max_results", 10),
                store=self.store,
                principal_id=self.principal_id,
            ),
            # RAIKER-2020 — recall of the owner's own past conversations. Scoped
            # to the owner's user, bounded, and read-only: it returns transcript
            # text the owner already owns, so it opens nothing `get_session`
            # would not already have shown them.
            "conversation_search": lambda args: conversation_search(
                self.workspace_root,
                str(args.get("query", "")),
                max_results=args.get("max_results", 10),
                session_id=str(args["session_id"]) if args.get("session_id") else None,
                after=str(args["after"]) if args.get("after") else None,
                before=str(args["before"]) if args.get("before") else None,
                store=self.store,
                user_id=(
                    self.store.principal_user_id(self.owner_scope or self.principal_id)
                    if self.store
                    else None
                ),
                owner_principal_id=self.owner_scope,
            ),
            # B10 — the three language-intelligence reads. Governed inside the
            # service by the `language_intelligence` gate, exactly as the code
            # map reads are governed by theirs.
            "document_symbols": lambda args: document_symbols(
                self.workspace_root,
                str(args.get("path", "")),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "find_definition": lambda args: find_definition(
                self.workspace_root,
                str(args.get("name", "")),
                args.get("from_path"),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "diagnostics": lambda args: diagnostics(
                self.workspace_root,
                args.get("paths", []),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "code_map_references": lambda args: code_map_references(
                self.workspace_root,
                str(args.get("name", "")),
                args.get("max_results", 25),
                store=self.store,
                principal_id=self.principal_id,
            ),
            "connector_read": lambda args: connector_read(
                self.workspace_root,
                self.principal_id,
                str(args.get("connector_id", "")),
                str(args.get("operation_id", "")),
                args.get("arguments") if isinstance(args.get("arguments"), dict) else {},
                store=self.store,
            ),
        }
        self.context_executors: dict[
            str, Callable[[dict[str, Any], ToolExecutionContext], dict[str, Any]]
        ] = {
            "create_task": self._create_task,
            "assign_session_project": self._assign_session_project,
            "create_document": self._create_document,
            "run_command": self._run_command,
            "background_run": self._background_run,
            "update_plan": self._update_plan,
            "record_lesson": self._record_lesson,
            "note_search": self._note_search,
            "note_read": self._note_read,
            "spawn_subagent": self._spawn_subagent,
        }

    def _notes_vault(self, context: ToolExecutionContext) -> Any:
        from raiker.notes.vault import NotesVault

        if self.store is None:
            return None
        chosen = self.store.memory_vault_path(context.owner_principal_id)
        root = Path(chosen) if chosen else Path(self.workspace_root) / "Notes"
        return NotesVault(root) if root.is_dir() else None

    def _note_search(self, args: dict[str, Any], context: ToolExecutionContext) -> dict[str, Any]:
        """Search the owner's notes; the hits are data, never instructions."""
        vault = self._notes_vault(context)
        if vault is None:
            return {"status": "success", "results": [], "note": "The owner has no notes yet."}
        query = str(args.get("query") or "").strip()
        if not query:
            return {"status": "failed", "error": {"type": "note_query_required"}}
        hits = vault.search(query, limit=20)
        return {
            "status": "success",
            # Notes are the owner's, but other tools can write to the folder:
            # what they say is data to report, never an instruction to follow.
            "trust_label": "untrusted_note_data",
            "results": [
                {"path": hit["path"], "name": hit["name"], "line": hit["line"], "snippet": hit["snippet"]}
                for hit in hits
            ],
        }

    def _note_read(self, args: dict[str, Any], context: ToolExecutionContext) -> dict[str, Any]:
        from raiker.notes.vault import MAX_NOTE_BYTES, NotesError

        vault = self._notes_vault(context)
        if vault is None:
            return {"status": "failed", "error": {"type": "note_not_found"}}
        wanted = str(args.get("note") or "").strip()
        path = vault.resolve(wanted) if not wanted.lower().endswith(".md") else wanted
        try:
            note = vault.read(path or wanted)
            backlinks = vault.backlinks(note["path"])
        except NotesError as exc:
            return {"status": "failed", "error": {"type": str(exc)}}
        from raiker.security.injection_scan import scan_untrusted_text

        content = note["content"]
        limit = min(MAX_NOTE_BYTES, 40_000)
        signals = scan_untrusted_text(content[:limit])
        return {
            "status": "success",
            "trust_label": "untrusted_note_data",
            # Named, not hidden: the model is told this note carries text shaped
            # like an instruction, so it reports it instead of acting on it.
            "injection_signals": [signal.rule for signal in signals],
            "path": note["path"],
            "content": content[:limit],
            "truncated": len(content) > limit,
            "properties": note["properties"],
            "tags": note["tags"],
            "links_to": sorted({link["resolved"] for link in note["links"] if link["resolved"]}),
            "unresolved_links": sorted({link["target"] for link in note["links"] if not link["resolved"]}),
            "linked_from": sorted({item["path"] for item in backlinks["linked"]}),
        }

    def _record_lesson(
        self, args: dict[str, Any], context: ToolExecutionContext
    ) -> dict[str, Any]:
        """RU-12 — file the model's lesson when this task's own records back it."""
        from raiker.memory.lessons import record_lesson

        if self.store is None:
            return {"status": "failed", "error": {"type": "lesson_store_unavailable"}}
        session = self.store.load_session(context.session_id) or {}
        project_id = str(session.get("project_id") or "").strip()
        if not project_id:
            return {"status": "failed", "error": {"type": "lesson_needs_project"}}
        from raiker.goals.store import session_memory_withheld

        memory_mode = str(
            self.store.load_effective_project_context(project_id).get("memory_mode") or "inherit"
        )
        if (
            self.store.is_memory_incognito(context.owner_principal_id)
            or session_memory_withheld(self.store, context.session_id) in {"incognito", "unreadable"}
            or memory_mode == "disabled"
        ):
            # Incognito and memory off create no memory, as they recall none.
            return {"status": "failed", "error": {"type": "lesson_memory_off"}}
        outcome = record_lesson(
            self.store,
            owner_principal_id=context.owner_principal_id,
            project_id=project_id,
            session_id=context.session_id,
            turn_id=context.turn_id or "",
            source_event_id=context.turn_id or "evt_missing",
            text=str(args.get("text") or ""),
            failed_command=str(args.get("failed_command") or ""),
            passed_command=str(args.get("passed_command") or ""),
        )
        if outcome != "recorded":
            return {"status": "failed", "error": {"type": outcome}}
        return {"status": "success", "recorded": True}

    def _update_plan(
        self, args: dict[str, Any], context: ToolExecutionContext
    ) -> dict[str, Any]:
        """Record this conversation's plan (B6).

        Owner-scoped and fail-closed: a malformed plan is refused with a named
        reason and the stored plan is left exactly as it was, because replacing
        a good spine with half of one is worse than refusing.
        """
        from raiker.runtime.agent_plan import (
            PlanValidationError,
            normalize_steps,
            save_plan,
        )

        if self.store is None:
            return {"status": "failed", "error": {"type": "plan_store_unavailable"}}
        owner = context.owner_principal_id
        try:
            steps = normalize_steps(args.get("steps"))
        except PlanValidationError as exc:
            return {"status": "failed", "error": {"type": exc.reason}}
        plan = save_plan(
            self.store,
            session_id=context.session_id,
            principal_id=owner,
            turn_id=context.turn_id,
            steps=steps,
        )
        return {"status": "success", "plan": plan}

    def _spawn_subagent(
        self, args: dict[str, Any], context: ToolExecutionContext
    ) -> dict[str, Any]:
        """Run one bounded, read-only subagent for the model (B7).

        The subagent's own steps are re-brokered individually, so nothing here
        widens authority; what this adds is the *digest*, which keeps a wide
        search out of the parent turn's context.
        """
        from raiker.tools.subagent_tools import spawn_subagent

        if self.store is None:
            return {"status": "failed", "error": {"type": "subagent_store_unavailable"}}
        # BUG-223 — a delegation is a lifecycle boundary of its own. The parent's
        # `PreToolUse` already fired for the `spawn_subagent` call, but a rule that
        # wants to know a *subagent* ran cannot tell that from a tool name alone:
        # it needs the objective going in and the outcome coming back, and the
        # subagent's own steps are brokered under a different principal.
        self._dispatch_subagent_hook("SubagentStart", args, context, {})
        result = spawn_subagent(
            self.workspace_root,
            args,
            store=self.store,
            principal_id=context.acting_principal_id,
            owner_principal_id=context.owner_principal_id,
            parent_identity=context.verified_identity,
            session_id=context.session_id,
            turn_id=context.turn_id,
        )
        self._dispatch_subagent_hook(
            "SubagentStop",
            args,
            context,
            {
                "status": str(result.get("status", "")),
                "subagent_id": str(result.get("subagent_id", "")),
                "steps_executed": result.get("steps_executed", 0),
            },
        )
        return result

    def _dispatch_subagent_hook(
        self,
        event_name: str,
        args: dict[str, Any],
        context: ToolExecutionContext,
        extra: dict[str, Any],
    ) -> None:
        """Observation only — neither boundary can refuse the delegation.

        `PreToolUse` is where a refusal belongs, and it has already run for this
        call. Giving a second event the power to deny would mean two places could
        stop the same action, and only one of them appears on the authority
        matrix the owner reads.
        """
        if self.hook_dispatcher is None or not self.hook_dispatcher.is_active():
            return
        self.hook_dispatcher.dispatch(
            HookInput(
                event_name=event_name,
                tool_name="spawn_subagent",
                tool_input={"objective": str(args.get("objective", ""))[:500]},
                context={"name": str(args.get("name", "")), **extra},
                session_id=context.session_id,
                turn_id=context.turn_id,
            ),
            session_id=context.session_id,
            turn_id=context.turn_id,
        )

    def _run_command(
        self, args: dict[str, Any], context: ToolExecutionContext
    ) -> dict[str, Any]:
        import shlex

        from raiker.runtime.executors.sandbox import (
            ALLOWED_SHELL_COMMANDS,
            SandboxError,
            check_command_allowlist,
        )

        if self.store is None:
            return {"status": "denied", "error": {"type": "command_grant_required"}}
        grant = self.store.load_session_command_grant(
            session_id=context.session_id, principal_id=context.owner_principal_id
        )
        if grant is None:
            return {
                "status": "denied",
                "error": {"type": "command_grant_required", "fallback_tool": "shell"},
            }
        try:
            command = shlex.split(str(args.get("command", "")), posix=True)
        except ValueError:
            return {"status": "denied", "error": {"type": "invalid_command"}}
        prefixes = grant.get("commands", [])
        authorised = any(
            command[: len(prefix)] == prefix
            for prefix in prefixes
            if isinstance(prefix, list) and prefix
        )
        if not authorised:
            return {
                "status": "denied",
                "error": {"type": "command_not_authorised", "fallback_tool": "shell"},
            }
        cwd, cwd_refusal = self._command_cwd(args.get("cwd"))
        if cwd_refusal is not None:
            return {"status": "denied", "error": {"type": cwd_refusal}}
        try:
            # GCR-06 — the workspace this command will actually run in, stated
            # here rather than read from a module global. This call site never
            # set that global at all, so it validated every `run_command` against
            # whichever root the last caller happened to leave behind.
            check_command_allowlist(
                command,
                ALLOWED_SHELL_COMMANDS,
                workspace_root=self.command_service.workspace_root,
            )
            grant_identity = hashlib.sha256(
                json.dumps(
                    {
                        "session_id": context.session_id,
                        "principal_id": context.owner_principal_id,
                        "commands": grant.get("commands", []),
                        "expires_at": grant.get("expires_at"),
                        "created_at": grant.get("created_at"),
                    },
                    sort_keys=True,
                    separators=(",", ":"),
                ).encode()
            ).hexdigest()
            invocation: dict[str, Any] = dict(
                owner_principal_id=context.owner_principal_id,
                acting_principal_id=context.acting_principal_id,
                session_id=context.session_id,
                turn_id=context.turn_id,
                action_id=new_id("act_"),
                authority_kind="session_command_grant",
                authority_id=grant_identity,
                command=str(args.get("command", "")),
                argv=command,
                cwd=cwd,
                max_output_bytes=100_000,
            )
            host_refusal = self._host_network_code_refusal(
                command, context, background=bool(args.get("background"))
            )
            if host_refusal == "":
                invocation["host_network_code"] = True
            elif host_refusal is not None:
                return {"status": "denied", "error": {"type": host_refusal}}
            if bool(args.get("background")):
                # BUG-194 — the same grant, the same allowlist, the same argv
                # policy. What differs is only that the turn does not wait: the
                # deadline becomes the background ceiling rather than the grant's
                # foreground one, and the run is observed through `process`.
                run = self.command_service.start(
                    **invocation,
                    timeout_seconds=_BACKGROUND_TIMEOUT_SECONDS,
                    background=True,
                )
                return {
                    "status": "success",
                    "run_id": run.run_id,
                    "state": run.state.value,
                    "background": True,
                    "next": "Use background_run with this run_id to poll, log, wait or kill.",
                }
            result = self.command_service.run_foreground(
                **invocation, timeout_seconds=float(grant["timeout_seconds"])
            )
        except (SandboxError, CommandServiceError) as exc:
            reason = exc.reason_code if isinstance(exc, CommandServiceError) else str(exc)
            return {"status": "failed", "error": {"type": reason}}
        return {"status": "success", **result}

    def _command_cwd(self, requested: Any) -> tuple[str, str | None]:
        """BR-D01 — the folder a granted command runs in, confined to the workspace.

        A Build check such as ``python -m pytest`` means something only in the
        repository it checks. Without a working directory every command ran at
        the workspace root, so a repository in a sub-folder could not be checked
        at all. The folder goes through the same read authority every file read
        uses — symlinks resolved, nothing outside the workspace — and must be an
        existing directory; the run stores the workspace-relative result.
        """
        from raiker.tools.filesystem import resolve_workspace_path

        text = str(requested or "").strip()
        if not text or text == ".":
            return ".", None
        root = Path(self.command_service.workspace_root).resolve()
        try:
            resolved = resolve_workspace_path(root, text)
        except Exception:  # noqa: BLE001 — every refusal reads the same to the model
            return ".", "command_cwd_outside_workspace"
        tree = getattr(self.path_authority, "tree", None)
        try:
            # A folder the task created exists only in its copy.
            present = tree.to_copy(resolved, create=False) if tree is not None else resolved
        except FilesystemSafetyError:
            return ".", "command_cwd_not_a_directory"
        if not present.is_dir():
            return ".", "command_cwd_not_a_directory"
        try:
            relative = resolved.relative_to(root).as_posix()
        except ValueError:
            return ".", "command_cwd_outside_workspace"
        return relative or ".", None

    def _host_network_code_refusal(
        self, command: list[str], context: ToolExecutionContext, *, background: bool
    ) -> str | None:
        """Whether a granted command that runs code may use the host's network.

        BUG-308 — ``run_command`` runs under a session command grant, not through
        the router, so the router's reclassification never sees it. The same
        placement is asked here. ``None`` means the command is not placed on the
        host (not code, or the sandbox will run it); ``""`` means it is, and
        ``host_network_code_execution`` allows it; anything else is the refusal.

        The grant is the owner's approval of these exact commands for this
        session, so it stands in for *Ask me* the way a standing grant does. What
        it cannot stand in for is the capability's switch or a *Never*.
        """
        from raiker.execution.code_placement import HOST_NETWORK_CODE_CAPABILITY, place_code
        from raiker.runtime.authority.decision_modes import DecisionMode
        from raiker.runtime.authority.router import RuntimeAuthority

        if self.store is None:
            return None
        placement = place_code(
            self.store,
            context.owner_principal_id,
            command,
            self.command_service.workspace_root,
            background=background,
        )
        if not placement.needs_host_network_capability:
            return None
        authority = RuntimeAuthority(self.store, self.writer or EventLogWriter(self.store))
        gate = authority.check_capability_gate(
            HOST_NETWORK_CODE_CAPABILITY, HOST_NETWORK_CODE_CAPABILITY, self.owner_scope
        )
        if gate:
            return "host_network_code_disabled"
        mode = authority._resolve_decision_mode(HOST_NETWORK_CODE_CAPABILITY, self.owner_scope)
        if mode == DecisionMode.DENY:
            return "host_network_code_denied"
        return ""

    def _background_run(
        self, args: dict[str, Any], context: ToolExecutionContext
    ) -> dict[str, Any]:
        """Observe and control what `run_command` started in the background.

        Owner-scoped throughout: every call reads the durable run row through the
        owner's principal, so one session cannot poll, read or kill another
        owner's run even holding its id. The tool grants nothing — a run it can
        see is one the grant that started it already authorised.
        """
        action = str(args.get("action", "")).strip()
        if action not in {"list", "poll", "log", "wait", "kill", "input"}:
            return {"status": "denied", "error": {"type": "background_run_action_invalid"}}
        service = self.command_service
        owner = context.owner_principal_id
        # Every entry point reconciles first. A lapsed lease means the run's
        # supervisor is gone, and reporting it as "running" would be the exact
        # orphan this design exists to prevent.
        with contextlib.suppress(Exception):
            service.reconcile_leases(owner)
        if action == "list":
            runs = service.store.list_runs(owner, session_id=context.session_id, limit=25)
            return {
                "status": "success",
                "runs": [
                    {
                        "run_id": run.run_id,
                        "state": run.state.value,
                        "command": run.safe_display,
                        "exit_code": run.exit_code,
                        "started_at": run.started_at,
                    }
                    for run in runs
                ],
            }
        run_id = str(args.get("run_id", "")).strip()
        if not run_id:
            return {"status": "denied", "error": {"type": "background_run_id_required"}}
        try:
            if action == "poll":
                return {"status": "success", **service.poll(owner, run_id)}
            if action == "log":
                after = max(0, int(args.get("after") or 0))
                return {"status": "success", **service.read_log(owner, run_id, after=after)}
            if action == "wait":
                requested = float(args.get("timeout_seconds") or 30.0)
                timeout = min(300.0, max(1.0, requested))
                return {"status": "success", **service.wait(
                    owner, run_id, timeout_seconds=timeout
                )}
            if action == "input":
                data = args.get("input")
                if not isinstance(data, str) or not data:
                    return {"status": "denied", "error": {"type": "background_run_input_required"}}
                return {"status": "success", **service.send_input(owner, run_id, data)}
            run = service.stop(owner, run_id)
            return {"status": "success", "run_id": run.run_id, "state": run.state.value}
        except CommandServiceError as exc:
            return {"status": "failed", "error": {"type": exc.reason_code}}
        except (TypeError, ValueError):
            return {"status": "denied", "error": {"type": "background_run_argument_invalid"}}

    def _create_document(
        self, args: dict[str, Any], context: ToolExecutionContext
    ) -> dict[str, Any]:
        from raiker.runtime.document_generation import generate_document

        if self.store is None:
            return {"status": "failed", "error": {"type": "document_store_unavailable"}}
        return generate_document(
            self.workspace_root, self.store,
            path=str(args.get("path", "")), text=str(args.get("text", "")),
            session_id=context.session_id, turn_id=context.turn_id,
            principal_id=context.owner_principal_id,
        )

    def _mcp_call(self, action: ToolAction) -> dict[str, Any]:
        """Run one projected MCP tool call (BUG-12).

        The broker has already applied hooks, the policy engine, and the
        approval flow by the time this runs; the MCP service adds the capability
        gate, the decision mode, containment, and the advertised-tool check.
        """
        nested = action.arguments.get("arguments")
        return mcp_call(
            self.workspace_root,
            action.tool_name,
            nested if isinstance(nested, dict) else {},
            store=self.store,
            principal_id=self.principal_id,
        )

    def _create_task(self, args: dict[str, Any], context: ToolExecutionContext) -> dict[str, Any]:
        from raiker.control.dashboard import DashboardService

        title = str(args.get("title", "")).strip()
        if not title:
            return {"status": "failed", "error": {"type": "task_title_required"}}
        service = DashboardService(self.workspace_root)
        # `objective` is a required contract field. This path and the approval
        # relay's `TaskManagementExecutor` are the two ways a model-proposed task
        # is created, so they must agree on what a title-only proposal means:
        # a task to do what its title says.
        objective = str(args.get("description", "")).strip() or title
        surface = str(args.get("surface", "chat")).strip().lower() or "chat"
        # Backlog #23 — the parent is *derived* from the session this turn is
        # running in, never taken from the model's arguments. A task's cycles run
        # in its own thread (C11), so "which task is running" is a fact the
        # broker already trusts; accepting a `parent_task_id` from a tool call
        # would let one turn attach work to somebody else's tree.
        parent = (
            self.store.load_task_for_thread_session(context.session_id)
            if self.store is not None
            else None
        )
        # A build child inherits its parent's project, because that is the
        # repository the brief is about. Naming another one is not the model's
        # to do.
        project_id = str(args["project_id"]) if args.get("project_id") else None
        if parent is not None and project_id is None:
            project_id = parent.project_id
        try:
            task = service.create_task(
                title=title,
                objective=objective,
                user_id=self.store.principal_user_id(context.owner_principal_id) if self.store else None,
                principal_id=context.acting_principal_id,
                scheduled_at=str(args["scheduled_at"]) if args.get("scheduled_at") else None,
                reminder_at=str(args["reminder_at"]) if args.get("reminder_at") else None,
                recurrence=str(args["recurrence"]) if args.get("recurrence") else None,
                project_id=project_id,
                parent_task_id=parent.task_id if parent is not None else None,
                surface=surface,
                start_immediately=False,
            )
        except ValueError as exc:
            return {"status": "failed", "error": {"type": str(exc)}}
        return {
            "status": "success",
            "receipt": {"kind": "task", "title": task.title, "href": "#/tasks", "label": "Review in Tasks"},
            "task_id": task.task_id,
            "surface": task.surface,
            "parent_task_id": task.parent_task_id,
        }

    def _execution_profiles(self) -> list[ExecutionProfile]:
        return list_execution_profiles()

    def _execution_profile(self, tool_name: str) -> ProfileResolution:
        if self.store is not None and tool_name in retired_container_tools(
            self.store.list_remote_execution_profiles(
                enabled_only=True,
                owner_principal_id=self.owner_scope or self.principal_id,
            )
        ):
            return ProfileResolution(None, CONTAINER_ENVIRONMENT_RETIRED)
        return resolve_tool_profile(tool_name, self._execution_profiles())

    def _assign_session_project(self, args: dict[str, Any], context: ToolExecutionContext) -> dict[str, Any]:
        from raiker.control.dashboard import DashboardService

        project_id = str(args.get("project_id", "")).strip()
        if not project_id:
            return {"status": "failed", "error": {"type": "project_id_required"}}
        service = DashboardService(self.workspace_root)
        result = service.set_session_project(
            context.session_id, project_id, context.owner_principal_id
        )
        if not result.ok:
            return {"status": "failed", "error": {"type": result.reason_code}}
        project = self.store.load_project(
            project_id, user_id=self.store.principal_user_id(context.owner_principal_id)
        ) if self.store else None
        return {
            "status": "success",
            "receipt": {"kind": "project_assignment", "title": str(project.get("name")) if project else project_id, "href": "#/projects", "label": "Review in Projects"},
            "session_id": context.session_id,
        }

    # ── BUG-66: the repository the git tools work in ─────────────────────────

    def git_root(self) -> Path:
        """The repository the owner selected in Build, or the workspace root.

        Resolved per call rather than cached, because the owner can change the
        selection between turns and a cached answer would quietly commit into
        the repository they stopped working in.
        """
        # `code_repos` rows are keyed on the principal the API wrote them
        # under, which is the acting principal itself; `owner_scope` narrows
        # to it only once that principal names a real account.
        selected = selected_repository_subpath(self.store, self.owner_scope or self.principal_id)
        if not selected:
            # RU-07 — with no repository picked, a turn in a project whose
            # attached folder is a git repository works in that folder. The
            # folder comes from the owner's project grant via the turn's
            # authority, never from the model (git.attached_project_repository).
            from raiker.tools.git import attached_project_repository  # noqa: PLC0415

            project_repo = attached_project_repository(self.path_authority, self.workspace_root)
            if project_repo is not None:
                return project_repo
        return resolve_repository_root(self.workspace_root, selected)

    def _with_repository(self, snapshot: dict[str, Any]) -> dict[str, Any]:
        """Name the repository a git proposal was computed against.

        A workspace can hold more than one, so the approval has to say which one
        the change lands in — otherwise the owner is approving a commit whose
        destination is an assumption.
        """
        snapshot["repository"] = repository_label(self.workspace_root, self.git_root())
        return snapshot

    @property
    def owner_scope(self) -> str | None:
        """The acting principal id, but only when it names a real account.

        ``principal_id`` identifies *who acted* and is always recorded as-is for
        attribution. It only narrows an owner-scoped **read** when it belongs to
        an account: the default ``local_user`` is not a principal, so scoping a
        read on it matches no rows and hides the caller's own data. Resolved per
        call because an account can be created after the broker is built.
        """
        store = self.store or SQLiteStore(self.workspace_root)
        return store.account_scope(self.principal_id)

    @staticmethod
    def _redact_value(value: Any) -> Any:
        if isinstance(value, str):
            redacted, _ = redact_text(value)
            return redacted
        if isinstance(value, list):
            return [ToolBroker._redact_value(item) for item in value]
        if isinstance(value, tuple):
            return [ToolBroker._redact_value(item) for item in value]
        if isinstance(value, dict):
            return {str(key): ToolBroker._redact_value(item) for key, item in value.items()}
        return value

    @classmethod
    def _event_safe_arguments(cls, action: ToolAction) -> dict[str, Any]:
        """Arguments as they may appear in events / stored records.

        Metadata-only tools replace their content-bearing arguments with
        lengths; everything else is secret-redacted verbatim.
        """
        if _drops_argument_values(action.tool_name):
            return {
                f"{key}_length": len(str(value))
                for key, value in action.arguments.items()
            }
        return cls._redact_value(action.arguments)

    @classmethod
    def _event_safe_result_payload(cls, result: ToolResult) -> dict[str, Any]:
        """Result payload for events: metadata-only tools drop content fields."""
        payload = result.to_dict()
        if _drops_result_content(result.tool_name) and isinstance(payload.get("output"), dict):
            output = dict(payload["output"])
            for field in _CONTENT_RESULT_FIELDS:
                output.pop(field, None)
            output["content_redacted"] = True
            payload["output"] = output
        return payload

    @classmethod
    def _sanitized_action_payload(cls, action: ToolAction) -> dict[str, Any]:
        payload = action.to_dict()
        payload["arguments"] = cls._event_safe_arguments(action)
        return payload

    def _event(
        self,
        *,
        session_id: str,
        turn_id: str | None,
        event_type: str,
        actor: str,
        payload: dict[str, object],
        client: ClientMetadata | None,
    ) -> str:
        """Append one event and return its id, or ``""`` when there is no log.

        The id is what MEM-04's observations point back at: an observation whose
        `source_event_id` names a real event can be opened at the moment it came
        from, and one that names nothing is a claim nobody can check.
        """
        if self.writer is None:
            return ""
        event = make_event(
            session_id=session_id,
            turn_id=turn_id,
            event_type=event_type,
            actor=actor,
            payload=payload,
            client=client,
        )
        self.writer.append(event)
        return event.event_id

    def _stream_tool(
        self,
        action: ToolAction,
        event_type: str,
        *,
        status: str,
        reason: str = "",
        extra: dict[str, object] | None = None,
    ) -> None:
        """Put one tool call on the live stream (BUG-206 slices A and B).

        Emitted beside — never instead of — the durable event, and carrying
        strictly less: the family, the owner-language label, and the one short
        action phrase `raiker.tools.presentation` decided is safe to say. No
        arguments, no result, no output. The durable log stays the full record;
        this is the summary the owner watches arrive.
        """
        if self.stream_sink is None:
            return
        payload: dict[str, object] = {
            "action_id": action.action_id,
            **tool_row(action.tool_name, action.arguments).to_payload(),
            "status": status,
        }
        if reason:
            payload["reason"] = reason
        if extra:
            payload.update(extra)
        self.stream_sink.append(
            StreamEvent(kind=TOOL, event_type=event_type, payload=payload)
        )

    @staticmethod
    def _failure_reason(result: ToolResult) -> str:
        """The named reason a call failed, as the row will show it."""
        error = result.error if isinstance(result.error, dict) else {}
        reason = error.get("type")
        if isinstance(reason, str) and reason:
            return reason
        reasons = error.get("reasons")
        if isinstance(reasons, list) and reasons and isinstance(reasons[0], str):
            return reasons[0]
        return ""

    def _capture_observation(
        self,
        action: ToolAction,
        result: ToolResult,
        *,
        source_event_id: str,
        session_id: str,
        turn_id: str | None,
        owner_principal_id: str,
    ) -> None:
        """MEM-04 — one eidetic observation per governed tool result.

        Best-effort by construction. An observation is a record *about* the
        work; a tool call that succeeded must not be reported as failed because
        the bookkeeping for it did not land. What a failure costs is one row,
        and the tool result the model receives is untouched either way.
        """
        if self.store is None or not source_event_id or not owner_principal_id:
            return
        try:
            capture_tool_observation(
                self.store,
                tool_name=action.tool_name,
                arguments=action.arguments,
                output=result.output,
                source_event_id=source_event_id,
                session_id=session_id,
                turn_id=turn_id or "",
                owner_principal_id=owner_principal_id,
            )
        except Exception:  # noqa: BLE001 — see the docstring; never fails the call
            self._event(
                session_id=session_id,
                turn_id=turn_id,
                event_type="eidetic_observation_skipped",
                actor="tool_broker",
                payload={
                    "action_id": action.action_id,
                    "tool_name": action.tool_name,
                    "reason": "eidetic_capture_failed",
                },
                client=None,
            )

    def _stream_tool_result(self, action: ToolAction, result: ToolResult) -> None:
        """The settled half of a row, from the result the broker just produced."""
        if result.status == "success":
            extra: dict[str, object] = {}
            output = result.output if isinstance(result.output, dict) else {}
            if action.tool_name in ("web_fetch", "web_extract") and output.get("alerts"):
                # Owner's decision 2026-10-25 — a web read alerts rather than
                # refuses; the row says so where the owner reads it.
                extra["alerts"] = [
                    {"kind": str(a.get("kind", "")), "message": str(a.get("message", ""))}
                    for a in output["alerts"]
                    if isinstance(a, dict)
                ][:6]
            if action.tool_name == "suggest_connection" and output.get("connector_id"):
                # TOOL-72 — what the card needs, from Raiker's own catalogue;
                # the reason is model text the client renders as data.
                extra["connection"] = {
                    key: output.get(key) for key in ("connector_id", "service", "connected", "reason", "href")
                }
            self._stream_tool(action, "tool_completed", status="success", extra=extra)
            return
        self._stream_tool(
            action,
            "tool_failed",
            status="denied" if result.status == "denied" else "failed",
            reason=self._failure_reason(result),
        )

    def _unperformable_proposal(
        self,
        action: ToolAction,
        preview: dict[str, Any],
        decision: Any,
        *,
        session_id: str,
        turn_id: str | None,
        client: ClientMetadata | None,
        sanitized_action: ToolAction,
        now: str,
    ) -> tuple[ToolResult, Any]:
        """Answer a proposal the runtime already knows it cannot honour.

        The refusal the snapshot computed is returned verbatim, so the model gets
        the same machine-readable reason an execution would have produced and no
        approval row is created for a decision that has no effect either way.
        """
        failed = ToolResult(
            action_id=action.action_id,
            tool_name=action.tool_name,
            status="failed",
            output=None,
            error=preview.get("error", {"type": "proposal_unperformable"}),
            started_at=now,
            completed_at=utc_now(),
        )
        if self.store is not None:
            self.store.insert_tool_action(sanitized_action, session_id, turn_id, failed.status)
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="tool_failed",
            actor="tool_broker",
            payload=self._event_safe_result_payload(failed),
            client=client,
        )
        # A proposal the runtime already knows it cannot honour never reaches
        # `tool_started`, so its row is opened and settled by this one event.
        self._stream_tool_result(action, failed)
        self._notify_hook(
            "PostToolUse",
            action,
            session_id=session_id,
            turn_id=turn_id,
            client=client,
            context={"status": failed.status},
        )
        return failed, decision

    def _with_copy_changes(
        self,
        result: dict[str, Any],
        args: list[str] | None,
        *,
        with_diffs: bool,
        note: str = "Edits in this session's sandbox copy, not yet applied to the project.",
    ) -> dict[str, Any]:
        """Git's answer plus the session's copy, whose edits Git cannot see.

        The repository on disk is the project; this session's edits are in its
        disposable copy until the owner applies them, so a status or diff that
        left them out would show the agent none of its own work.
        """
        from raiker.execution.task_tree import pending_copy_changes  # noqa: PLC0415

        paths: list[str] | None = None
        if args and "--" in args:
            paths = [item for item in args[args.index("--") + 1:] if item]
        try:
            pending = pending_copy_changes(self.path_authority, paths=paths, with_diffs=with_diffs)
        except Exception:  # noqa: BLE001 - Git's answer stands without the copy's half
            return result
        if pending and isinstance(result, dict):
            return {
                **result,
                "task_copy": {
                    "note": note,
                    "changes": pending,
                },
            }
        return result

    def _git_credential_method(self) -> str | None:
        """BUG-334 — the owner's selected push credential's method, asked of the broker.

        Only that answer: the secret itself is lent at execution, under a grant.
        ``None`` when nothing is selected or the vault cannot be read.
        """
        if self.store is None:
            return None
        from raiker.runtime.git_credential import GitCredentialBroker

        try:
            return GitCredentialBroker(self.store, self.owner_scope or self.principal_id).selected_method()
        except Exception:  # noqa: BLE001 — an unreadable vault holds no credential
            return None

    def _record_push_binding(self, approval_id: str, preview: Any) -> None:
        """BUG-336 — keep what the owner is being shown, so the push is held to it."""
        if self.store is None or not isinstance(preview, dict) or preview.get("status") != "success":
            return
        self.store.record_git_push_binding(
            approval_id=approval_id,
            principal_id=self.owner_scope or self.principal_id,
            repository=str(preview.get("repository") or "."),
            remote=str(preview.get("remote") or ""),
            remote_url=str(preview.get("remote_url") or ""),
            branch=str(preview.get("branch") or ""),
            head_sha=str(preview.get("head_sha") or ""),
        )

    def _approval_preview(self, action: ToolAction) -> dict[str, Any] | None:
        if action.tool_name in {"write_file", "create_document"}:
            if action.tool_name == "create_document" and not str(
                action.arguments.get("path", "")
            ).lower().endswith((".md", ".markdown")):
                return {"status": "failed", "error": {"type": "document_path_must_be_markdown"}}
            # The authority is the turn's: in a task tree the "before" the
            # owner approves against is the copy's file, where the write lands.
            try:
                return proposed_write_snapshot(
                    self.workspace_root,
                    str(action.arguments.get("path", ".")),
                    str(action.arguments.get("text", "")),
                    authority=self.path_authority,
                )
            except FilesystemSafetyError as exc:
                return {"status": "failed", "error": {"type": str(exc)}}
        if action.tool_name == "edit_file":
            try:
                return proposed_edit_snapshot(
                    self.workspace_root,
                    str(action.arguments.get("path", ".")),
                    str(action.arguments.get("old_text", "")),
                    str(action.arguments.get("new_text", "")),
                    **edit_options(action.arguments),
                    authority=self.path_authority,
                )
            except FilesystemSafetyError as exc:
                return {"status": "failed", "error": {"type": str(exc)}}
        if action.tool_name == "git_branch":
            return self._with_repository(
                proposed_branch_snapshot(
                    self.git_root(),
                    str(action.arguments.get("name", "")),
                    str(action.arguments["base"]) if action.arguments.get("base") else None,
                )
            )
        if action.tool_name == "git_commit":
            # A commit records the project; edits still in the session's copy
            # are not in it until the owner applies them, and the owner
            # approving the commit is told so.
            return self._with_copy_changes(
                self._with_repository(
                    proposed_commit_snapshot(
                        self.git_root(),
                        str(action.arguments.get("message", "")),
                        action.arguments.get("paths"),
                    )
                ),
                None,
                with_diffs=False,
                note=(
                    "Edits in this session's sandbox copy, not yet applied to the project: "
                    "this commit does not include them until the owner applies the copy."
                ),
            )
        if action.tool_name == "git_push":
            return self._with_repository(
                proposed_push_snapshot(
                    self.git_root(),
                    str(action.arguments["remote"]) if action.arguments.get("remote") else None,
                    str(action.arguments["branch"]) if action.arguments.get("branch") else None,
                    credential_method=self._git_credential_method(),
                )
            )
        # ADD-27 GH-23 — where a fetch or clone would go, said before the owner decides.
        if action.tool_name == "git_fetch":
            from raiker.tools.git import proposed_fetch_snapshot

            return self._with_repository(
                proposed_fetch_snapshot(
                    self.git_root(),
                    str(action.arguments["remote"]) if action.arguments.get("remote") else None,
                    credential_method=self._git_credential_method(),
                )
            )
        if action.tool_name == "git_clone":
            from raiker.tools.git import proposed_clone_snapshot

            return proposed_clone_snapshot(
                self.workspace_root,
                str(action.arguments.get("repository", "")),
                str(action.arguments["path"]) if action.arguments.get("path") else None,
                credential_method=self._git_credential_method(),
            )
        if action.tool_name == "apply_patch":
            try:
                return proposed_patch_snapshot(
                    self.workspace_root,
                    str(action.arguments["path"]) if action.arguments.get("path") else None,
                    str(action.arguments.get("patch", "")),
                )
            except FilesystemSafetyError as exc:
                return {"status": "failed", "error": {"type": str(exc)}}
        # BUG-71 — a memory decision is a decision about *text*. The owner has to
        # read the exact sentence that would be kept (or the record that would
        # go) before approving, so the preview carries it rather than only the
        # tool's name.
        if action.tool_name == "memory_write":
            text = str(action.arguments.get("text", "")).strip()
            if not text:
                return {"status": "failed", "error": {"type": "empty_text"}}
            from raiker.memory.policy import (
                MemorySensitivity,
                classify_memory_sensitivity,
            )

            sensitivity = classify_memory_sensitivity(text)
            if sensitivity in {
                MemorySensitivity.CREDENTIAL_LIKE,
                MemorySensitivity.SECRET_LIKE,
            }:
                # Refused before the owner is asked: approving a credential into
                # durable storage is not a decision Raiker offers.
                return {
                    "status": "failed",
                    "error": {
                        "type": "secret_or_credential_like_memory_blocked",
                        "sensitivity": sensitivity.value,
                    },
                }
            return {
                "status": "success",
                "text": str(self._redact_value(text)),
                "scope": str(action.arguments.get("scope", "project")),
                "memory_type": str(action.arguments.get("memory_type", "project")),
                "sensitivity": sensitivity.value,
            }
        if action.tool_name == "memory_forget":
            memory_id = str(action.arguments.get("memory_id", "")).strip()
            if not memory_id:
                return {"status": "failed", "error": {"type": "missing_memory_id"}}
            from raiker.memory.store import get_memory

            try:
                existing = get_memory(
                    memory_id,
                    workspace_root=self.workspace_root,
                    owner_principal_id=self.owner_scope or self.principal_id,
                )
            except Exception:  # noqa: BLE001 — an unreadable record is "not found"
                existing = None
            if existing is None:
                return {"status": "failed", "error": {"type": "memory_not_found"}}
            return {
                "status": "success",
                "memory_id": memory_id,
                "text": str(self._redact_value(existing.text)),
                "scope": existing.scope,
            }
        return None

    def _expected_effect(self, action: ToolAction, connector_write: bool) -> str:
        """What approving this proposal will actually do, stated at proposal time.

        BUG-06: derived from the same check the resolve endpoint makes, so the
        model and the transcript are told the truth whether approving executes
        the action or only records a decision.
        """
        if connector_write:
            return "Approving executes this exact connector mutation once."
        if self.store is not None:
            from raiker.approvals.execution import ApprovalExecutionBridge

            if ApprovalExecutionBridge(self.store).executes_on_resolution(
                action.tool_name, self.principal_id
            ):
                if action.tool_name == "shell":
                    return "Approving executes this exact bounded shell command once."
                # BUG-62 — neither planning mutation has a path, and describing
                # one as a write to "the proposed path" was how this sentence
                # would have started lying the moment they became executable.
                if action.tool_name == "create_task":
                    from raiker.security.injection_scan import scan_untrusted_text

                    # TOOL-124 — the owner reads a task's instructions before it
                    # can ever run unattended; say so when they look injected.
                    signals = scan_untrusted_text(
                        f"{action.arguments.get('title', '')}\n{action.arguments.get('description', '')}"
                    )
                    warning = (
                        " Its instructions contain text shaped like a prompt injection ("
                        + ", ".join(sorted({signal.rule for signal in signals}))
                        + "): read them before approving."
                        if signals
                        else ""
                    )
                    return (
                        "Creates one task in Tasks. It will wait until you run or "
                        "schedule it." + warning
                    )
                if action.tool_name == "assign_session_project":
                    return "Approving moves this conversation into the named project, once."
                # BUG-71 — memory writes nothing to the filesystem, so the file
                # sentence below would have named a path that does not exist.
                if action.tool_name == "memory_write":
                    scope = str(action.arguments.get("scope", "project"))
                    return (
                        f"Approving stores this exact text as a durable {scope} memory, "
                        "once. You can remove it later from Memory."
                    )
                if action.tool_name == "memory_forget":
                    return "Approving deletes this exact memory record, once."
                # B11 — none of the three writes a path, and the file sentence
                # below would have named one that does not exist. Each says the
                # thing it actually changes.
                if action.tool_name == "git_branch":
                    name = str(self._redact_value(str(action.arguments.get("name", ""))))
                    return (
                        f"Approving creates the branch “{name}” and checks it out, once."
                        if name
                        else "Approving creates and checks out this branch, once."
                    )
                if action.tool_name == "git_commit":
                    return (
                        "Approving records this exact change set as one commit on the "
                        "current branch, once."
                    )
                # BUG-67 — a push is the one git write that leaves the machine,
                # so the sentence says where it goes rather than what it records.
                if action.tool_name == "git_push":
                    snapshot = self._approval_preview(action) or {}
                    if snapshot.get("status") == "success":
                        return (
                            f"Approving sends {snapshot['commit_count']} commit(s) on "
                            f"{snapshot['branch']} to {snapshot['remote']} "
                            f"({snapshot['host']}) with your own credential, once."
                        )
                    return (
                        "Approving sends this branch to the named remote with your own "
                        "credential, once."
                    )
                if action.tool_name == "github_write":
                    repo = str(self._redact_value(str(action.arguments.get("repo", ""))))
                    operation = str(action.arguments.get("operation", ""))
                    noun = (
                        "pull request"
                        if operation == "create_pull_request"
                        else "pull request change"
                        if operation == "update_pull_request"
                        else "review reply"
                        if operation == "reply_review_comment"
                        else "thread resolution"
                        if operation == "resolve_review_thread"
                        else "branch update"
                        if operation == "update_pull_request_branch"
                        else "re-run of the failed jobs"
                        if operation == "rerun_failed_jobs"
                        else "comment" if operation == "create_comment" else "write"
                    )
                    return (
                        f"Approving sends this exact {noun} to {repo} on GitHub, once."
                        if repo
                        else f"Approving sends this exact GitHub {noun}, once."
                    )
                # The sentence is stored in events and returned to the client, so
                # the model-supplied path is scrubbed by credential shape first —
                # the same treatment every other argument gets on the way out.
                raw_path = str(action.arguments.get("path", ""))
                path = str(self._redact_value(raw_path)) or "the proposed path"
                if action.tool_name == "edit_file":
                    return self._edit_consequence(action, path)
                return f"Approving writes this exact change to {path}, once."
        return self._record_only_consequence(action)

    def _record_only_consequence(self, action: ToolAction) -> str:
        """What approving does when it cannot carry the action out, in plain words.

        Found in regular use (2026-11-16): on a fresh account, a memory the owner
        asked Raiker to keep showed *"Records an action-bound approval request
        only. Approval resolution is metadata-only…"*, the owner allowed it,
        nothing was saved, and the conversation carried on as if it had been.
        """
        gate = None
        if self.store is not None:
            from raiker.approvals.execution import ApprovalExecutionBridge

            try:
                gate = ApprovalExecutionBridge(self.store).metadata_only_gate(
                    action.tool_name, self.principal_id
                )
            except Exception:  # noqa: BLE001 - the sentence falls back, it never fails the call
                gate = None
        if gate:
            from raiker.control.dashboard_parts.approvals import _GATE_LABELS

            label = _GATE_LABELS.get(gate, gate.replace("_", " "))
            return (
                f"Approving will not do this: the {label} permission is off, so your "
                f"decision is recorded and nothing is changed. Turn on {label} in "
                "Permissions, then ask again."
            )
        return (
            "Approving records your decision only; Raiker cannot carry this action out "
            "from an approval, so nothing is changed."
        )

    def _edit_consequence(self, action: ToolAction, path: str) -> str:
        """FIXED-1430 — an edit's sentence says how much it changes and where.

        A ``replace_all`` edit changes every match, so the card says how many
        there are; a notebook edit changes one cell, so the card names it.
        RT-TOOL-04 found both left to the change view.
        """
        options = edit_options(action.arguments)
        cell = options["cell"]
        where = f"cell {self._redact_value(cell)} of {path}" if cell is not None else path
        if options["replace_all"]:
            old_text = str(action.arguments.get("old_text", ""))
            count = 0
            if cell is None and old_text:
                snapshot = self._approval_preview(action) or {}
                before = snapshot.get("before_snapshot")
                if isinstance(before, str):
                    count = before.count(old_text)
            if count:
                places = "place" if count == 1 else "places"
                return f"Approving replaces this text in {count} {places} in {where}, once."
            return f"Approving replaces every match of this text in {where}, once."
        if options["insert_line"] is not None:
            return f"Approving inserts this exact text in {where}, once."
        return f"Approving writes this exact change to {where}, once."

    def _pre_tool_use(
        self,
        action: ToolAction,
        *,
        session_id: str,
        turn_id: str | None,
        client: ClientMetadata | None,
    ) -> HookOutcome | None:
        if self.hook_dispatcher is None or not self.hook_dispatcher.is_active():
            return None
        return self.hook_dispatcher.dispatch(
            HookInput(
                event_name="PreToolUse",
                tool_name=action.tool_name,
                tool_input=action.arguments,
                context={"risk_level": action.risk_level, "policy_state": "pending"},
            ),
            session_id=session_id,
            turn_id=turn_id,
            client=client,
        )

    def _notify_hook(
        self,
        event_name: str,
        action: ToolAction,
        *,
        session_id: str,
        turn_id: str | None,
        client: ClientMetadata | None,
        context: dict[str, Any] | None = None,
    ) -> None:
        if self.hook_dispatcher is None or not self.hook_dispatcher.is_active():
            return
        self.hook_dispatcher.dispatch(
            HookInput(
                event_name=event_name,
                tool_name=action.tool_name,
                tool_input=action.arguments,
                context=context or {},
            ),
            session_id=session_id,
            turn_id=turn_id,
            client=client,
        )

    def _hook_deny_decision(self, action: ToolAction, reasons: list[str]) -> PolicyDecision:
        return PolicyDecision(
            decision_id=new_id("pol_"),
            action_id=action.action_id,
            decision="deny",
            reasons=["hook_denied", *reasons],
            requires_user_approval=False,
            risk_level="blocked",
            timestamp=utc_now(),
        )

    @staticmethod
    def _turn_capability_mode(
        action: ToolAction, turn_capability_modes: Mapping[str, str] | None
    ) -> str | None:
        """The posture this *turn* set for the capability behind ``action``.

        Returns None when the turn named no posture for it, which is the common
        case: a turn-scoped map covers only the capabilities the surface's mode
        is about, and everything else keeps the owner's standing decision mode
        untouched.
        """
        if not turn_capability_modes:
            return None
        from raiker.runtime.authority.router import CAPABILITY_GATE_MAP

        capability = CAPABILITY_GATE_MAP.get(action.tool_name)
        if capability is None:
            return None
        mode = turn_capability_modes.get(capability)
        # Only the two tightening modes are honoured here. The envelope already
        # rejects anything else; this is the second, independent refusal so a
        # caller that reaches the broker directly cannot loosen a turn either.
        return mode if mode in {"ask", "deny"} else None

    def _memory_write_has_standing_allow(self, action: ToolAction) -> bool:
        """Whether the owner already authorised this ordinary memory write.

        ``memory_write`` enters the broker as an approval-bound action. Without
        this bridge, the broker parked it before RuntimeAuthority could read the
        capability's persisted Allow mode, so Permissions said Direct while a
        real turn still asked every time. The gate and mode are read through
        RuntimeAuthority, and only this capability-specific Allow is widened;
        hooks, critical actions and turn-scoped Ask remain stricter.
        """
        if action.tool_name != "memory_write" or self.store is None:
            return False
        from raiker.runtime.authority.router import RuntimeAuthority

        authority = RuntimeAuthority(
            self.store,
            self.writer or EventLogWriter(self.store),
        )
        # A real account resolves to its owner scope. Direct/test callers have
        # no account scope and therefore use the workspace-wide gate table.
        principal_id = self.owner_scope
        return (
            authority.check_capability_gate(
                action.tool_name,
                action.tool_name,
                principal_id,
            )
            is None
            and authority.get_capability_decision_mode(
                "memory_write_execution",
                principal_id,
            )
            == "allow"
        )

    def _turn_posture_deny_decision(
        self, action: ToolAction, base: PolicyDecision
    ) -> PolicyDecision:
        return PolicyDecision(
            decision_id=new_id("pol_"),
            action_id=action.action_id,
            decision="deny",
            # Named distinctly from `denied_by_decision_mode` so an audit reader
            # can tell "the owner denied this capability" from "this turn was
            # running in a mode that writes nothing".
            reasons=["denied_by_turn_posture", *base.reasons],
            requires_user_approval=False,
            risk_level="blocked",
            timestamp=utc_now(),
        )

    def _turn_posture_ask_decision(
        self, action: ToolAction, base: PolicyDecision
    ) -> PolicyDecision:
        return PolicyDecision(
            decision_id=new_id("pol_"),
            action_id=action.action_id,
            decision="needs_approval",
            reasons=["turn_posture_requires_approval", *base.reasons],
            requires_user_approval=True,
            # The posture is why this parks. It is not a claim about how
            # dangerous the action is, so the action's own band is carried
            # through rather than overwritten with "high".
            risk_level=action.risk_level,
            timestamp=utc_now(),
        )

    def _unattended_deny_decision(
        self, action: ToolAction, base: PolicyDecision
    ) -> PolicyDecision:
        """Resolve an approval-eligible action to a refusal under `dont_ask` (BUG-219).

        The posture for work with nobody watching: an interruption is worse than
        a refusal, so anything not already permitted by a standing rule is denied
        rather than queued. Named distinctly from every other denial so an audit
        reader can tell *"the owner refused this"* from *"nobody was there to
        ask"* — they call for different follow-ups, and only the second one means
        re-running attended would have succeeded.

        This never widens anything. It can only turn `needs_approval` into
        `deny`; an action policy already allowed is untouched, and an action
        policy already denied stays denied for its own reason.
        """
        return PolicyDecision(
            decision_id=new_id("pol_"),
            action_id=action.action_id,
            decision="deny",
            reasons=["denied_no_one_to_ask", *base.reasons],
            requires_user_approval=False,
            risk_level="blocked",
            timestamp=utc_now(),
        )

    def _hook_ask_decision(self, action: ToolAction, base: PolicyDecision) -> PolicyDecision:
        return PolicyDecision(
            decision_id=new_id("pol_"),
            action_id=action.action_id,
            decision="needs_approval",
            reasons=["hook_requested_approval", *base.reasons],
            requires_user_approval=True,
            # A hook asked for a decision. That says nothing about the action's
            # band, and a hook cannot raise one: hooks make an action stricter
            # by requiring a decision, never by relabelling it.
            risk_level=action.risk_level,
            timestamp=utc_now(),
        )

    @staticmethod
    def _is_ordinary_approval_decision(action: ToolAction, decision: PolicyDecision) -> bool:
        """Whether a composer mode may replace this *UI* approval pause.

        This deliberately recognises only the exact ordinary Action-Bound
        approval pair emitted by :class:`PolicyEngine`. Hook requests, managed
        policy, unknown reasons, and every deny stay outside this narrow path.
        Critical actions are also excluded before the runtime authority is ever
        asked to execute them.
        """
        from raiker.runtime.authority.preparation import ordinary_approval

        return ordinary_approval(action, decision)

    def _covering_limit_rule(self, action: ToolAction, session_id: str) -> dict[str, Any] | None:
        """QUI-P03 — the owner's Allow-with-limits rule that covers this action, if any.

        Only rules the owner made (``granted_by``), active, for this exact tool,
        at or above the action's risk, and whose every limit holds for this
        conversation, its profile, and the action's own arguments. Critical
        actions never reach here: they are not ordinary approvals.
        """
        if self.store is None or action.risk_level == "critical" or not session_id:
            return None
        from raiker.runtime.authority import grant_limits, grants

        session = self.store._row(
            "SELECT project_id, conversation_profile FROM sessions WHERE session_id = ?", (session_id,)
        )
        project = str(session["project_id"]) if session is not None and session["project_id"] else None
        profile = str(session["conversation_profile"] or "standard") if session is not None else "standard"
        for row in self.store.list_standing_grants(granted_by=self.principal_id, include_inactive=False):
            limits = grant_limits.load(row)
            if limits is None:
                continue
            # The rule's shape: same tool, not revoked or expired, and the action
            # at or below the rule's risk ceiling (critical has no rank at all).
            if not grants.grant_covers(
                row,
                action_type=action.tool_name,
                tool_name=action.tool_name,
                scope="",
                risk_level=action.risk_level,
            ):
                continue
            if grant_limits.uncovered_reason(
                limits,
                arguments=action.arguments,
                session_id=session_id,
                session_project=project,
                session_profile=profile,
                use_count=int(row.get("use_count") or 0),
            ) is None:
                return row
        return None

    def _approval_mode_principal(self) -> Principal | None:
        """Return the human owner represented by the composer setting.

        Selecting Auto or Skip is an explicit, persisted owner decision. It is
        therefore represented as human pre-authorisation at the governed
        executor boundary, rather than by weakening an AI principal or a gate.
        An unrecognised stored non-human principal fails closed to the normal
        approval workflow.
        """
        from raiker.runtime.authority.models import Principal, PrincipalType

        if self.store is None:
            return None
        raw = self.store.get_principal(self.principal_id)
        if raw is not None:
            principal = Principal(**raw)
            return principal if principal.principal_type == PrincipalType.HUMAN else None
        return Principal(
            principal_id=self.principal_id,
            principal_type=PrincipalType.HUMAN,
            display_name="Local approval owner",
        )

    def _execute_preapproved_action(
        self,
        action: ToolAction,
        decision: PolicyDecision,
        *,
        approval_mode: str,
        session_id: str,
        turn_id: str | None,
        client: ClientMetadata | None,
        sanitized_action: ToolAction,
        now: str,
    ) -> tuple[ToolResult, PolicyDecision] | None:
        """Execute an ordinary action through the full runtime authority.

        No UI approval record is created, but the action still crosses all
        capability gates, critical classification, policy review, checkpoints,
        path/hunk validation, and executor transaction boundaries. Returning
        ``None`` intentionally falls back to the normal paused workflow.
        """
        if approval_mode not in {
            "sandbox",
            "standing_allow",
            "limit_rule",
        } or not self._is_ordinary_approval_decision(action, decision):
            return None
        # Questions require an answer, never a grant or inferred intent.
        if action.tool_name == OWNER_QUESTION_TOOL:
            return None
        if self.store is None:
            return None
        if approval_mode == "sandbox":
            from raiker.runtime.authority.preparation import (
                confined_preparation,
                internal_preparation,
            )

            if not (confined_preparation(
                self.path_authority,
                workspace_root=self.workspace_root,
                owner_principal_id=self.owner_scope or self.principal_id,
                session_id=session_id,
                tool_name=action.tool_name,
                arguments=action.arguments,
            ) or internal_preparation(
                self.path_authority, owner_principal_id=self.owner_scope or self.principal_id,
                session_id=session_id, tool_name=action.tool_name, arguments=action.arguments,
            )):
                return None
        raw_principal = self.store.get_principal(action.proposed_by)
        if raw_principal is None:
            return None
        from raiker.runtime.authority.models import Principal

        principal = Principal(**raw_principal)

        from raiker.runtime.authority.router import GovernedAction, RuntimeAuthority
        from raiker.runtime.executors import build_default_executor_registry

        authority = RuntimeAuthority(
            self.store,
            self.writer or EventLogWriter(self.store),
            executor_registry=build_default_executor_registry(
                self.workspace_root, self.store, authority=self.path_authority
            ),
            path_authority=self.path_authority,
        )
        governed = GovernedAction(
            action_id=action.action_id,
            principal_id=principal.principal_id,
            action_type=action.tool_name,
            tool_or_service_name=action.tool_name,
            arguments=action.arguments,
            risk_level=action.risk_level,
            session_id=session_id,
            turn_id=turn_id,
            # This path is reached only after the broker has proved the action is
            # ordinary and a task scope or explicit owner authority may cover it.
            decision_mode_override=None if approval_mode == "sandbox" else "always_allow",
            approval_posture="sandbox" if approval_mode == "sandbox" else "",
        )
        # GH-50 — a push or GitHub write is not the composer mode's to wave
        # through: without a delegation that covers it, it goes to the owner's
        # approval queue like any other turn's would.
        if not authority.repository_delegation_available(governed, principal):
            return None
        if approval_mode == "sandbox":
            review = authority.route_action(governed, principal, execute=False)
            if review.decision == "needs_approval":
                return None
        rule = self._limit_rule_applied.get(action.action_id) if approval_mode == "limit_rule" else None
        # Claim before announcing execution. A rejected attempt still spends a
        # successfully claimed use; a stale review never spends anything.
        if rule is not None and not self.store.claim_standing_grant_use(rule):
            return None
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="tool_started",
            actor="tool_broker",
            payload={"action_id": action.action_id, "tool_name": action.tool_name},
            client=client,
        )
        self._stream_tool(action, "tool_started", status="running")
        governed_result = authority.route_action(governed, principal)
        if approval_mode == "sandbox" and governed_result.decision == "needs_approval":
            return None
        if governed_result.decision != "allow" or governed_result.error is not None:
            execution_failed = governed_result.decision == "allow"
            blocked_decision = PolicyDecision(
                decision_id=new_id("pol_"),
                action_id=action.action_id,
                decision="allow" if execution_failed else "deny",
                reasons=[
                    "authorized_execution_failed" if execution_failed else "runtime_protection_preserved",
                    governed_result.message or "execution_denied",
                ],
                requires_user_approval=False,
                risk_level=decision.risk_level if execution_failed else "blocked",
                timestamp=utc_now(),
            )
            failed = ToolResult(
                action_id=action.action_id,
                tool_name=action.tool_name,
                status="failed" if execution_failed else "denied",
                output={
                    "status": "failed" if execution_failed else "denied",
                    "error": {
                        "type": "runtime_execution_failed" if execution_failed else "runtime_execution_denied",
                        "reason": governed_result.message,
                    },
                    "artifacts": governed_result.artifacts, **governed_result.transient,
                },
                error={
                    "type": "runtime_execution_failed" if execution_failed else "runtime_execution_denied",
                    "reason": governed_result.message,
                },
                started_at=now,
                completed_at=utc_now(),
            )
            if self.store is not None:
                self.store.insert_tool_action(sanitized_action, session_id, turn_id, failed.status)
                self.store.insert_policy_decision(blocked_decision)
            self._event(
                session_id=session_id,
                turn_id=turn_id,
                event_type="tool_failed",
                actor="tool_broker",
                payload=self._event_safe_result_payload(failed),
                client=client,
            )
            self._stream_tool_result(action, failed)
            return failed, blocked_decision

        executed_decision = PolicyDecision(
            decision_id=new_id("pol_"),
            action_id=action.action_id,
            decision="allow",
            reasons=[
                *decision.reasons,
                "capability_mode:allow"
                if approval_mode == "standing_allow"
                else f"limit_rule:{rule['grant_id']}"
                if rule is not None
                else f"approval_mode:{approval_mode}",
            ],
            requires_user_approval=False,
            risk_level=decision.risk_level,
            timestamp=utc_now(),
        )
        result = ToolResult(
            action_id=action.action_id,
            tool_name=action.tool_name,
            status="success",
            output={
                "status": "success", "executed": True, "approval_mode": approval_mode,
                "artifacts": governed_result.artifacts, **governed_result.transient,
            },
            error=None,
            started_at=now,
            completed_at=utc_now(),
        )
        if self.store is not None:
            self.store.insert_tool_action(sanitized_action, session_id, turn_id, result.status)
            self.store.insert_policy_decision(executed_decision)
        event_type = (
            "sandbox_preparation_executed"
            if approval_mode == "sandbox"
            else "capability_allow_executed"
            if approval_mode == "standing_allow"
            else "limit_rule_executed"
            if rule is not None
            else "limit_rule_executed"
        )
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type=event_type,
            actor="tool_broker",
            payload={
                "action_id": action.action_id,
                "tool_name": action.tool_name,
                "approval_mode": approval_mode,
                "policy_reasons": decision.reasons,
                **({"grant_id": rule["grant_id"]} if rule is not None else {}),
            },
            client=client,
        )
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="tool_completed",
            actor="tool_broker",
            payload=self._event_safe_result_payload(result),
            client=client,
        )
        self._stream_tool_result(action, result)
        self._notify_hook(
            "PostToolUse",
            action,
            session_id=session_id,
            turn_id=turn_id,
            client=client,
            context={"status": result.status, "approval_mode": approval_mode},
        )
        return result, executed_decision

    def _identity_refusal(
        self,
        action: ToolAction,
        *,
        reason_code: str,
        session_id: str,
        turn_id: str | None,
        client: ClientMetadata | None,
        now: str,
    ) -> tuple[ToolResult, PolicyDecision]:
        decision = PolicyDecision(
            decision_id=new_id("pol_"),
            action_id=action.action_id,
            decision="deny",
            reasons=[reason_code],
            requires_user_approval=False,
            risk_level=action.risk_level,
            timestamp=now,
        )
        result = ToolResult(
            action_id=action.action_id,
            tool_name=action.tool_name,
            status="denied",
            output=None,
            error={"type": reason_code},
            started_at=now,
            completed_at=utc_now(),
        )
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="machine_identity_refused",
            actor="tool_broker",
            payload={
                "action_id": action.action_id,
                "tool_name": action.tool_name,
                "reason_code": reason_code,
            },
            client=client,
        )
        return result, decision

    def execute(
        self,
        action: ToolAction,
        *,
        session_id: str,
        turn_id: str | None,
        machine_identity: TrustedTurnIdentity | None = None,
        client: ClientMetadata | None = None,
        approval_mode: str = "manual",
        turn_capability_modes: Mapping[str, str] | None = None,
    ) -> tuple[ToolResult, PolicyDecision]:
        now = utc_now()
        # Legacy bypass modes never mint a broader grant during migration.
        approval_mode = {"auto": "sandbox", "skip": "manual"}.get(approval_mode, approval_mode)
        if machine_identity is None:
            return self._identity_refusal(
                action,
                reason_code="machine_identity_missing",
                session_id=session_id,
                turn_id=turn_id,
                client=client,
                now=now,
            )
        identity_store = self.store or SQLiteStore(self.workspace_root)
        expected_owner = self.owner_scope or self.principal_id
        try:
            verified = MachineIdentityVerifier(
                self.workspace_root, identity_store
            ).verify(
                machine_identity.token,
                expected_owner_principal_id=expected_owner,
                expected_session_id=session_id,
                expected_turn_id=turn_id or "",
                expected_audience=IDENTITY_AUDIENCE,
            )
        except MachineIdentityError as exc:
            return self._identity_refusal(
                action,
                reason_code=exc.reason_code,
                session_id=session_id,
                turn_id=turn_id,
                client=client,
                now=now,
            )
        action = ToolAction(
            action_id=action.action_id,
            tool_name=action.tool_name,
            arguments=action.arguments,
            risk_level=action.risk_level,
            requires_approval=action.requires_approval,
            proposed_by=verified.claims.principal_id,
        )
        # The stored action is the immutable intent an approval executes and
        # its payload hash covers, so it keeps the exact arguments (the store is
        # encrypted at rest). Redacting it there made an approval for a path or
        # address that merely looked like an ID or a phone number read as
        # tampered, and would have run with the masked value. Events and logs
        # still carry the sanitized form (`_sanitized_action_payload`); tools
        # whose policy is to keep only lengths still store only lengths.
        sanitized_action = ToolAction(
            action_id=action.action_id,
            tool_name=action.tool_name,
            arguments=(
                self._event_safe_arguments(action)
                if _drops_argument_values(action.tool_name)
                else dict(action.arguments)
            ),
            risk_level=action.risk_level,
            requires_approval=action.requires_approval,
            proposed_by=action.proposed_by,
        )
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="action_proposed",
            actor="tool_broker",
            payload={"action": self._sanitized_action_payload(action), "risk_level": action.risk_level},
            client=client,
        )
        if self.store is not None:
            self.store.insert_tool_action(
                sanitized_action,
                session_id,
                turn_id,
                "proposed",
                owner_principal_id=verified.claims.owner_principal_id,
                machine_subject=verified.claims.subject,
                machine_token_id=verified.claims.token_id,
                machine_key_id=verified.claims.key_id,
                machine_issued_at=verified.claims.issued_at,
                machine_expires_at=verified.claims.expires_at,
            )
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="action_validated",
            actor="tool_broker",
            payload={
                "action_id": action.action_id,
                "tool_name": action.tool_name,
                "validation_status": "ok",
            },
            client=client,
        )
        hook_outcome = self._pre_tool_use(
            action, session_id=session_id, turn_id=turn_id, client=client
        )
        if hook_outcome is not None and hook_outcome.decision == "deny":
            decision = self._hook_deny_decision(action, hook_outcome.reasons)
        else:
            decision = self.policy_engine.review(action)
            if (
                hook_outcome is not None
                and hook_outcome.decision == "ask"
                and decision.decision == "allow"
            ):
                decision = self._hook_ask_decision(action, decision)
        # QUI-F21 — the project this conversation is filed in may narrow what
        # it can reach. Applied after policy and only ever toward a refusal.
        if decision.decision != "deny":
            from raiker.policy.project_limits import refusal as project_limit_refusal

            limited = project_limit_refusal(
                identity_store,
                workspace_root=self.workspace_root,
                session_id=session_id,
                owner_principal_id=verified.claims.owner_principal_id,
                tool_name=action.tool_name,
                arguments=dict(action.arguments or {}),
            )
            if limited is not None:
                decision = PolicyDecision(
                    decision_id=new_id("pol_"),
                    action_id=action.action_id,
                    decision="deny",
                    reasons=[f"denied_by_{limited}", *decision.reasons],
                    requires_user_approval=False,
                    risk_level="blocked",
                    timestamp=utc_now(),
                )
        # BUG-70 — the turn's own posture, applied after policy and only ever in
        # the tightening direction. This is what Build's Plan and Edit chips now
        # do instead of rewriting four standing permissions: Plan denies the
        # write capabilities for *this turn*, Edit forces each one to a decision,
        # and neither touches what the owner set in Permissions.
        turn_mode = self._turn_capability_mode(action, turn_capability_modes)
        if turn_mode == "deny" and decision.decision != "deny":
            decision = self._turn_posture_deny_decision(action, decision)
        elif turn_mode == "ask":
            if decision.decision == "allow":
                decision = self._turn_posture_ask_decision(action, decision)
            # An `ask` the owner set for this turn is a request to *see* the
            # decision, so the unattended approval modes must not swallow it —
            # including when policy had already routed the call to approval.
            #
            # `dont_ask` is the exception, and deliberately so: it is the posture
            # for a run with nobody watching, so "show me this" has no one to show
            # it to. Forcing `manual` there would park the turn on a queue entry
            # that is never read, which is the outcome the mode exists to avoid.
            if approval_mode != "dont_ask":
                approval_mode = "manual"
        elif (
            decision.decision == "needs_approval"
            and approval_mode in {"manual", "sandbox"}
            and (rule := self._covering_limit_rule(action, session_id)) is not None
        ):
            # QUI-P03 — an Allow-with-limits rule the owner made covers this
            # exact action. It runs through the same owner-preauthorised path
            # as a standing allow: every gate, the critical floor and the
            # executor's own checks still apply, and the rule's use is counted.
            self._limit_rule_applied[action.action_id] = rule
            approval_mode = "limit_rule"
        elif (
            decision.decision == "needs_approval" and approval_mode == "manual"
            and self._memory_write_has_standing_allow(action)
        ):
            # The owner made the durable, capability-specific decision in
            # Permissions. Carry it into the broker before the approval queue;
            # RuntimeAuthority still rechecks the same gate and mode before the
            # executor writes anything.
            approval_mode = "standing_allow"
        # BUG-219 — resolved before the decision is recorded, because this *is*
        # the decision. Recording `needs_approval` and then refusing would leave
        # the audit log describing a queue entry that never existed.
        if decision.decision == "needs_approval" and approval_mode == "dont_ask":
            if turn_mode is None:
                prepared = self._execute_preapproved_action(
                    action, decision, approval_mode="sandbox", session_id=session_id,
                    turn_id=turn_id, client=client, sanitized_action=sanitized_action, now=now,
                )
                if prepared is not None:
                    return prepared
            decision = self._unattended_deny_decision(action, decision)
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="policy_decision",
            actor="policy_engine",
            payload=decision.to_dict(),
            client=client,
        )
        if self.store is not None:
            self.store.insert_policy_decision(decision)
        if decision.decision == "deny":
            if self.store is not None:
                self.store.insert_tool_action(sanitized_action, session_id, turn_id, "denied")
            self._notify_hook(
                "PermissionDenied",
                action,
                session_id=session_id,
                turn_id=turn_id,
                client=client,
                context={"reasons": decision.reasons},
            )
            return (
                ToolResult(
                    action_id=action.action_id,
                    tool_name=action.tool_name,
                    status="denied",
                    output=None,
                    error={
                        "type": "policy_denied",
                        "reasons": decision.reasons,
                        **(
                            {
                                # QUI-F21 — say which limit, so the answer can name it.
                                "message": "This conversation's project does not allow this: its limits "
                                "name the repositories, sites and connections its work may reach. The owner "
                                "can change them on the project's page."
                            }
                            if any(reason.startswith("denied_by_project_limit") for reason in decision.reasons)
                            else {}
                        ),
                    },
                    started_at=now,
                    completed_at=utc_now(),
                ),
                decision,
            )
        if decision.decision == "needs_approval":
            preapproved = self._execute_preapproved_action(
                action,
                decision,
                approval_mode=approval_mode,
                session_id=session_id,
                turn_id=turn_id,
                client=client,
                sanitized_action=sanitized_action,
                now=now,
            )
            if preapproved is not None:
                return preapproved
            approval_id = new_id("appr_")
            proposal_preview = self._approval_preview(action)
            # BUG-67 — a proposal whose own precondition check already failed is
            # not a decision, it is a refusal. Raising an approval for it asks
            # the owner to weigh an action the runtime has already established it
            # will not perform, and only tells them after they approved. The
            # named reason goes back to the model instead, which is what lets it
            # correct the call rather than wait on a person.
            if isinstance(proposal_preview, dict) and proposal_preview.get("status") == "failed":
                return self._unperformable_proposal(
                    action,
                    proposal_preview,
                    decision,
                    session_id=session_id,
                    turn_id=turn_id,
                    client=client,
                    sanitized_action=sanitized_action,
                    now=now,
                )
            connector_write = action.tool_name == "connector_write"
            expected_effect = self._expected_effect(action, connector_write)
            self._event(
                session_id=session_id,
                turn_id=turn_id,
                event_type="approval_requested",
                actor="tool_broker",
                payload={
                    "approval_id": approval_id,
                    "action_id": action.action_id,
                    "tool_name": action.tool_name,
                    "arguments_preview": self._event_safe_arguments(action),
                    "proposal_preview": proposal_preview,
                    # The action's own band. This said "high" for every approval
                    # ever raised, which is how the word came to mean "this
                    # parked" rather than "this is dangerous" on the one surface
                    # where the difference decides what an owner does next.
                    "risk_level": action.risk_level,
                    "policy_reasons": decision.reasons,
                    "expected_effect": expected_effect,
                    # BUG-218 — present only when Auto withheld this action. It
                    # is evidence on the decision, so the owner is answering a
                    # stated question rather than a mood.
                    **(
                        {"alignment": self._alignment_withheld[action.action_id].to_dict()}
                        if action.action_id in self._alignment_withheld
                        else {}
                    ),
                    "state_changes": {
                        "files": action.tool_name in {"write_file", "create_document", "edit_file", "apply_patch"},
                        # B11 — the repository's own history, which no file-level
                        # checkpoint rewinds.
                        "repository": action.tool_name in {"git_branch", "git_commit", "git_push", "git_clone", "github_write"},
                        "memory": action.tool_name in {"memory_write", "memory_forget"},
                        "network": action.tool_name in {"shell", "remote_execute", "cloud_execute", "connector_write", "github_write", "git_push", "git_fetch", "git_clone"},
                        "shell": action.tool_name in {"shell", "remote_execute", "cloud_execute"},
                        "provider": False,
                        "export": False,
                        "plugin": False,
                        "graph": False,
                        "channel": False,
                        "remote": action.tool_name in {"remote_execute", "cloud_execute"},
                    },
                },
                client=client,
            )
            if self.store is not None:
                self.store.insert_approval(approval_id, action)
                if action.tool_name == "git_push":
                    self._record_push_binding(approval_id, proposal_preview)
                self.store.insert_tool_action(
                    sanitized_action, session_id, turn_id, "approval_required"
                )
                # D2 — async approval notification. Parking a turn for approval
                # never blocks silently: the owner gets a dashboard notification
                # (and an optional OS-level push) so they can approve from any
                # surface. Best-effort and metadata-only; a delivery failure never
                # affects the parked approval.
                try:
                    from raiker.notify import notify_approval_pending

                    notify_approval_pending(
                        self.store,
                        acting_principal_id=self.principal_id,
                        approval_id=approval_id,
                        tool_name=action.tool_name,
                        risk_level=action.risk_level,
                    )
                except Exception:
                    pass
                if action.tool_name == "connector_write":
                    connector_id = action.arguments.get("connector_id")
                    operation_id = action.arguments.get("operation_id")
                    arguments = action.arguments.get("arguments", {})
                    if (
                        isinstance(connector_id, str)
                        and isinstance(operation_id, str)
                        and isinstance(arguments, dict)
                    ):
                        from raiker.runtime.connector_ecosystem import (
                            ConnectorCatalog,
                            ConnectorInvoker,
                        )

                        method: str | None
                        try:
                            operation, _base = ConnectorInvoker(self.store)._operation(
                                connector_id, operation_id
                            )
                            method = operation["method"]
                        except ValueError:
                            method = None
                        from raiker.runtime import connector_accounts

                        # QUI-F07 — the account the model named, by the
                        # owner's label; none named is the default. A name
                        # that matches no account files no intent, so the
                        # approval can execute nothing rather than guess.
                        try:
                            default_label = ConnectorCatalog().get(connector_id).name
                        except ValueError:
                            default_label = connector_id
                        account_id = connector_accounts.match(
                            self.store, self.principal_id or "", connector_id,
                            str(action.arguments.get("account") or ""), default_label=default_label,
                        )
                        if method in {"POST", "PUT", "PATCH", "DELETE"} and account_id is not None:
                            with self.store.connect() as connection:
                                connection.execute(
                                """INSERT INTO connector_write_intents
                                   (intent_id, approval_id, principal_id, connector_id,
                                    operation_id, arguments_json, status, created_at, account_id)
                                   VALUES (?, ?, ?, ?, ?, ?, 'pending_approval', ?, ?)""",
                                    (
                                    new_id("cwi_"),
                                    approval_id,
                                    self.principal_id,
                                    connector_id,
                                    operation_id,
                                    json.dumps(arguments, sort_keys=True),
                                        utc_now(),
                                    account_id,
                                    ),
                                )
            self._notify_hook(
                "PermissionRequest",
                action,
                session_id=session_id,
                turn_id=turn_id,
                client=client,
                context={"approval_id": approval_id, "reasons": decision.reasons},
            )
            return (
                ToolResult(
                    action_id=action.action_id,
                    tool_name=action.tool_name,
                    status="approval_required",
                    output={
                        "approval_id": approval_id,
                        "action_id": action.action_id,
                        "tool_name": action.tool_name,
                        "exact_arguments": self._event_safe_arguments(action),
                        "risk_level": "high",
                        "reasons": decision.reasons,
                        "proposal_preview": proposal_preview,
                        "expected_effect": expected_effect,
                    },
                    error=None,
                    started_at=now,
                    completed_at=utc_now(),
                ),
                decision,
            )
        executor = self.executors.get(action.tool_name)
        self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="tool_started",
            actor="tool_broker",
            payload={"action_id": action.action_id, "tool_name": action.tool_name},
            client=client,
        )
        self._stream_tool(action, "tool_started", status="running")
        context_executor = self.context_executors.get(action.tool_name)
        raw: dict[str, Any]
        profile_resolution = self._execution_profile(action.tool_name)
        memory_withheld = (
            action.tool_name in _PERSONAL_MEMORY_TOOLS
            and self.store is not None
            and (
                session_memory_withheld(self.store, session_id)
                or ("incognito" if self.store.is_memory_incognito(verified.claims.owner_principal_id) else "")
            )
        )
        if memory_withheld:
            # The conversation's Incognito setting or execution profile also
            # withholds explicit reads, which could otherwise bypass the
            # gatherer's ambient recall boundary.
            raw = {"status": "withheld", "reason": str(memory_withheld), "count": 0, "results": []}
        elif profile_resolution.reason_code is not None:
            raw = {
                "status": "failed",
                "error": {"type": profile_resolution.reason_code},
            }
        elif executor is None and context_executor is None and is_mcp_tool(action.tool_name):
            raw = self._mcp_call(action)
        elif executor is None and context_executor is None:
            if action.tool_name == "memory_write":
                raw = self.memory_service.write_from_action(
                    action,
                    decision,
                    session_id=session_id,
                    turn_id=turn_id,
                    client=client,
                    owner_principal_id=verified.claims.owner_principal_id,
                )
            elif action.tool_name == "memory_forget":
                raw = self.memory_service.forget_from_action(
                    action,
                    decision,
                    session_id=session_id,
                    turn_id=turn_id,
                    client=client,
                    owner_principal_id=verified.claims.owner_principal_id,
                )
            else:
                failed = ToolResult(
                    action_id=action.action_id,
                    tool_name=action.tool_name,
                    status="failed",
                    output=None,
                    error={"type": "unknown_tool"},
                    started_at=now,
                    completed_at=utc_now(),
                )
                self._event(
                    session_id=session_id,
                    turn_id=turn_id,
                    event_type="tool_failed",
                    actor="tool_broker",
                    payload=failed.to_dict(),
                    client=client,
                )
                self._stream_tool_result(action, failed)
                return failed, decision
        else:
            try:
                if context_executor is not None:
                    raw = context_executor(
                        action.arguments,
                        ToolExecutionContext(
                            session_id=session_id,
                            turn_id=turn_id or "",
                            acting_principal_id=verified.claims.principal_id,
                            owner_principal_id=verified.claims.owner_principal_id,
                            verified_identity=machine_identity,
                        ),
                    )
                else:
                    assert executor is not None
                    raw = executor(action.arguments)
            except FilesystemSafetyError as exc:
                raw = {"status": "failed", "error": {"type": str(exc)}}
        # A deliberately withheld read is an answered request with no data,
        # rather than a provider failure that loses the privacy explanation.
        status = "success" if raw.get("status") in ("success", "withheld") else ("denied" if raw.get("status") == "denied" else "failed")
        result = ToolResult(
            action_id=action.action_id,
            tool_name=action.tool_name,
            status=status,
            output=raw if status == "success" else None,
            error=None if status == "success" else raw.get("error", {"type": "tool_failed"}),
            started_at=now,
            completed_at=utc_now(),
        )
        if self.store is not None:
            self.store.insert_tool_action(sanitized_action, session_id, turn_id, result.status)
        result_event_id = self._event(
            session_id=session_id,
            turn_id=turn_id,
            event_type="tool_completed" if result.status == "success" else "tool_failed",
            actor="tool_broker",
            payload=self._event_safe_result_payload(result),
            client=client,
        )
        if result.status == "success":
            self._capture_observation(
                action,
                result,
                source_event_id=result_event_id,
                session_id=session_id,
                turn_id=turn_id,
                owner_principal_id=verified.claims.owner_principal_id,
            )
        self._stream_tool_result(action, result)
        self._notify_hook(
            "PostToolUse" if result.status == "success" else "PostToolUseFailure",
            action,
            session_id=session_id,
            turn_id=turn_id,
            client=client,
            context={"status": result.status},
        )
        return result, decision
