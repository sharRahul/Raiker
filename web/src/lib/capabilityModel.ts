import type { CapabilityGate } from "./apiTypes";
import type { BadgeVariant } from "./types";
import { humanize } from "./format";

// Capability gate states that mean the gate is enabled (anything else is off / not yet enabled).
const ENABLED_STATES = new Set(["enabled_read_only", "enabled_policy_gated", "enabled_runtime"]);

/** True when the gate is not enabled (off, planned, or only "readiness"-ready). */
export function isDisabled(gate: CapabilityGate): boolean {
  return !ENABLED_STATES.has(gate.state);
}

/**
 * Every readiness requirement the backend reports for this gate is met.
 *
 * NEW-PERM-03 — availability and readiness are two facts, and the page used to
 * compute the second one in whichever module needed it. Two copies of one rule
 * is how the summaries came to disagree with each other, so there is one.
 */
export function isReady(gate: CapabilityGate): boolean {
  return Object.values(gate.readiness).every(Boolean);
}

/**
 * Whether Raiker may use this capability at all — the page's first question,
 * answered the one way.
 *
 * The registry row resolved it as "not disabled, or on by default"; Common
 * permissions resolved it as "not disabled" alone, which read `Off` beside a
 * registry row reading `On` for the same capability. A page cannot answer its
 * own first question two ways.
 */
export function isAvailable(gate: CapabilityGate): boolean {
  return !isDisabled(gate) || isOnByDefault(gate);
}

/** A capability with no real executor is deferred (future), not merely gated. */
export function isDeferred(gate: CapabilityGate): boolean {
  const reason = gate.blocked_reason_code ?? "";
  if (reason.includes("no_executor") || reason.includes("no_requirement_entry")) return true;
  // The backend strips every enabled target from allowed_transitions when the
  // capability has no executor in this runtime, so a disabled gate that offers
  // no enable path is a future, not a tool (fail-closed sensitive domains,
  // remote/cloud execution, and similar).
  return isDisabled(gate) && enableableTargets(gate).length === 0;
}

// The meaningful "enable" target states a capability control may offer.
const ENABLE_TARGETS = ["enabled_policy_gated", "enabled_runtime"] as const;

/**
 * The enable targets actually offered by the backend for this gate. The backend's
 * `allowed_transitions` already excludes enabled states for fail-closed/deferred caps
 * (no executor / wrong runtime mode), so an empty result means the cap is un-enableable here.
 */
export function enableableTargets(gate: CapabilityGate): string[] {
  return ENABLE_TARGETS.filter((t) => gate.allowed_transitions.includes(t));
}

/** True when this principal can enable the gate to a real enabled state (authority + a target).
 *
 * `isDisabled` is part of the question, not an optimisation. `allowed_transitions`
 * lists every state a capability *may* hold rather than every state it may move
 * to next, so an already-enabled gate still names its own enabled state as a
 * target — which rendered "Turn on" next to "Turn off" and would have set the
 * capability to the state it was already in.
 */
export function canEnable(gate: CapabilityGate): boolean {
  return (
    gate.can_current_principal_change
    && isDisabled(gate)
    // BUG-239 — a capability that is already on by default has nothing to turn
    // on. Offering it is the FIXED-288 defect again: a control whose label
    // contradicts the state beside it.
    && !isOnByDefault(gate)
    && !isDeferred(gate)
    && enableableTargets(gate).length > 0
  );
}

/**
 * True when an authorised principal can turn the gate off.
 *
 * Includes the on-by-default case, which is the only action that capability
 * actually has: turning it off is what stores a row, and a stored row wins from
 * then on. Without this the one capability an owner most likely wants to close
 * had no control to close it with.
 */
export function canDisable(gate: CapabilityGate): boolean {
  return gate.can_current_principal_change && (!isDisabled(gate) || isOnByDefault(gate));
}

// Tier-2 capabilities the backend gates behind a human confirmation token + threat-model ack
// (raiker/runtime/authority/activation.py). This is a UI hint to pre-collect those inputs in the
// step-up window; the backend is the source of truth and enforces the requirement regardless.
const TIER2_STEPUP_CAPS = new Set([
  "shell_execution",
  "process_execution",
  "host_network_code_execution",
  "web_fetch",
  "mcp_builder_runtime",
  "mcp_connector_runtime",
]);

export function requiresStepUpToken(capability: string): boolean {
  return TIER2_STEPUP_CAPS.has(capability);
}

/** Map a backend gate to a status badge (text + shape; never colour-only). */
export function gateBadge(gate: CapabilityGate): BadgeVariant {
  if (gate.state === "enabled_read_only") return "read-only";
  if (ENABLED_STATES.has(gate.state)) return "implemented";
  if (isDeferred(gate)) return "deferred";
  return "disabled";
}

// ── What the switch actually decides (GEP-04) ────────────────────────────────
// Some gates decide nothing: either nothing in the product reaches the
// executor, or the work happens under a different control the gate never
// consults. An owner holding a switch that governs nothing is the one failure
// mode a governance product cannot have, so these are off the decision surface
// and read as a short read-only list naming what really governs each one.
// Nothing is hidden; nothing pretends to be a lever.

/** True when this gate's own state decides whether the capability runs. */
export function governsItsOwnCapability(gate: CapabilityGate): boolean {
  return (gate.gate_reality ?? "own_gate") === "own_gate";
}

/** True when the work runs and a *different* named control governs it. */
export function isGovernedElsewhere(gate: CapabilityGate): boolean {
  return gate.gate_reality === "governed_elsewhere";
}

/** True when nothing in the product reaches this capability's executor. */
export function hasNoRoute(gate: CapabilityGate): boolean {
  return gate.gate_reality === "no_path";
}

/** The short label for a switch that does not govern its own capability. */
export function realityLabel(gate: CapabilityGate): string {
  if (isGovernedElsewhere(gate)) return "Governed elsewhere";
  if (hasNoRoute(gate)) return "No route yet";
  return "";
}

/**
 * The sentence to show beside such a switch — what really governs the work, or
 * why nothing runs. Empty when the switch means what it says.
 */
export function realityNote(gate: CapabilityGate): string {
  return governsItsOwnCapability(gate) ? "" : (gate.governance_note ?? "").trim();
}

// ── What an untouched switch means (BUG-239) ─────────────────────────────────
// Three capabilities read an empty gate table as something other than "off":
// `web_fetch` falls back to the shipped table for any caller, and the code map
// and delegation do so for a caller with no account. So on a fresh account the
// page said **Off** about `web_fetch` while the tool would have fetched. That is
// the same defect FIXED-279 closed for the model's context bundle — and this is
// the surface the owner actually decides from, so it mattered more here.
//
// Nothing is loosened or tightened to fix it. The backend now reports what the
// *enforcing* path answers, and the page says it.

/** True when the owner has never decided this gate either way. */
export function isUnset(gate: CapabilityGate): boolean {
  return gate.source !== "persisted";
}

/** True when nothing is stored for this gate and it nevertheless resolves on. */
export function isOnByDefault(gate: CapabilityGate): boolean {
  return gate.enforced_enabled === true && !ENABLED_STATES.has(gate.state);
}

/**
 * What an untouched switch really means, in the owner's words. Empty when the
 * owner has decided, or when "nothing stored" simply means off.
 *
 * Two different sentences, because they are two different facts. One is about
 * *this* account: the capability is on and would run. The other is about a
 * caller this page cannot show — the single-user terminal client, which has no
 * account row and therefore gets the shipped table where the browser is
 * fail-closed. Saying only the first would leave the second invisible.
 */
export function unsetResolutionNote(gate: CapabilityGate): string {
  if (!isUnset(gate)) return "";
  // ADR-0004 — a saved model connection is the owner's consent to use that
  // provider, so this gate is on without a stored row. Turning it off is the
  // explicit revocation that outranks every connection.
  if (gate.enabled_by_connection) {
    return (
      "Turning it off stops every provider it covers, whatever is connected, " +
      "until you turn it back on. Your saved connections stay saved."
    );
  }
  if (gate.unset_resolution === "shipped_default") {
    return (
      "Nothing is stored for this capability, and it ships on — an empty table " +
      "on a new install is not a refusal, so it is on and would run. Turning it " +
      "off stores that choice, and a stored choice always wins."
    );
  }
  if (gate.unset_resolution === "shipped_default_unscoped") {
    return (
      "Nothing is stored for this capability. This account is fail-closed, so " +
      "it is off here — but a caller with no account of its own, such as the " +
      "terminal client, gets the shipped default instead."
    );
  }
  return "";
}

// ── The Build setup preset (BUG-239) ─────────────────────────────────────────
//
// The other half of the capability-defaults decision. A fresh account is seeded
// with the local, reversible baseline the runtime writes at account creation —
// it never includes anything that writes to the owner's files. Turning Build on
// means five switches, and finding five rows in a list of sixty-seven is how an
// owner ends up either giving up or turning on more than they meant to.
//
// It is a preset and not a default for one reason: writing to somebody's files
// is a decision, so it is offered, shown in full, and taken once — rather than
// arriving with the account. It drives the same per-capability route the row's
// own **Turn on** uses, so there is no second, weaker path to enabling a
// capability, and it changes no decision mode: every one of these still asks.

/**
 * The capabilities a governed coding loop needs, and what each one is.
 *
 * BUG-346 — the relay is the switch that turns an accepted decision into the
 * change itself. Without it every other row here only lets a turn *propose*:
 * the owner accepted a write and nothing was written, because on an account the
 * relay is off until it is turned on. It is listed first because it is the one
 * that makes Accept mean "apply".
 */
export const BUILD_PRESET: readonly { capability: string; what: string; acknowledge?: boolean }[] = [
  { capability: "approval_execution_relay", what: "Apply a change once you accept it" },
  { capability: "file_write_execution", what: "Write and edit files in the workspace" },
  { capability: "patch_apply_execution", what: "Apply a reviewed patch" },
  { capability: "git_write_execution", what: "Branch and commit locally" },
  { capability: "checkpoint_restore_execution", what: "Rewind the workspace to a checkpoint" },
  // Found in regular use (2026-11-16): without it, Build wrote code and could
  // never run its tests, and told the owner to run them by hand. Tier 2, so the
  // preset collects its threat-model acknowledgement explicitly; every command
  // still asks first and runs only inside an enforced sandbox.
  {
    capability: "shell_execution",
    what: "Run commands such as your tests in a sandboxed copy of the project — each one asks you first",
    acknowledge: true,
  },
];

/** True when every capability in the preset is already available. */
export function buildPresetSatisfied(gates: CapabilityGate[]): boolean {
  const byName = new Map(gates.map((g) => [g.capability, g]));
  return BUILD_PRESET.every((row) => {
    const gate = byName.get(row.capability);
    return gate !== undefined && isAvailable(gate);
  });
}

/** The preset rows that are not on yet — what pressing the button would change. */
export function buildPresetPending(gates: CapabilityGate[]): CapabilityGate[] {
  const byName = new Map(gates.map((g) => [g.capability, g]));
  return BUILD_PRESET.map((row) => byName.get(row.capability)).filter(
    (gate): gate is CapabilityGate => gate !== undefined && !isAvailable(gate),
  );
}

// ── How far the side effect reaches (BUG-293) ────────────────────────────────
//
// The runtime classifies every capability that can actually run, and the page
// renders the class rather than inventing one: a chip on the closed row, so a
// list of sixty-seven switches can be read for *reach* and not only for on/off.
// A capability with no real executor has no class, and the chip is absent —
// which is the honest answer, not a missing one.

/** The owner-facing name for a side-effect class, and how urgent it looks. */
const SIDE_EFFECT_COPY: Record<string, { label: string; tone: string }> = {
  read: { label: "Reads", tone: "calm" },
  reversible: { label: "Changes", tone: "calm" },
  external: { label: "Leaves this machine", tone: "warn" },
  destructive: { label: "Cannot be undone", tone: "warn" },
  critical: { label: "Changes what Raiker may do", tone: "hot" },
};

/** `{ label, tone }` for the gate's side-effect class, or `null` when it has none. */
export function sideEffectChip(
  gate: CapabilityGate,
): { label: string; tone: string } | null {
  return SIDE_EFFECT_COPY[gate.side_effect ?? ""] ?? null;
}

// ── The delegated-authority summary ──────────────────────────────────────────
// The matrix at the top of Permissions shows the eight capabilities that carry
// the most authority, not the alphabetically first eight. Ranked, never
// filtered: a table with nothing in it is still the truth about an account
// where nothing is on.

/** How many rows the delegated-authority summary shows. */
export const AUTHORITY_MATRIX_ROWS = 8;

/** Most authority first: acting alone, then asking, then refused, then off. */
function authorityRank(gate: CapabilityGate): number {
  if (gate.state === "enabled_runtime") {
    if (gate.decision_mode === "auto" || gate.decision_mode === "allow") return 0;
    if (gate.decision_mode === "ask") return 1;
    return 2;
  }
  return isOnByDefault(gate) ? 3 : 4;
}

/** The rows the summary shows, most authority first then alphabetical. */
export function authorityMatrixGates(gates: CapabilityGate[]): CapabilityGate[] {
  return [...gates]
    .sort(
      (a, b) =>
        authorityRank(a) - authorityRank(b) || a.capability.localeCompare(b.capability),
    )
    .slice(0, AUTHORITY_MATRIX_ROWS);
}

/** Group gates by backend phase (a real backend field) for the matrix. */
export function groupByPhase(gates: CapabilityGate[]): { phase: number; gates: CapabilityGate[] }[] {
  const byPhase = new Map<number, CapabilityGate[]>();
  for (const gate of gates) {
    const list = byPhase.get(gate.phase) ?? [];
    list.push(gate);
    byPhase.set(gate.phase, list);
  }
  return [...byPhase.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([phase, list]) => ({
      phase,
      gates: [...list].sort((a, b) => a.capability.localeCompare(b.capability)),
    }));
}

// ── Tool domains ─────────────────────────────────────────────────────────────
// The Capabilities page groups executable tools by what they touch, not by
// backend phase. Inherent contract surfaces (the UI reading itself) and
// deferred capabilities (no executor) are not tools and are omitted entirely.

const INHERENT_CAPABILITIES = new Set(["web_ui", "dashboard", "desktop_ui"]);

/** A contract/read-only surface the user never wields as a tool. */
export function isInherent(gate: CapabilityGate): boolean {
  if (INHERENT_CAPABILITIES.has(gate.capability)) return true;
  return capabilityLabel(gate.capability).toLowerCase().includes("legacy gate");
}

/*
 * The groups, in reading order.
 *
 * **Git is its own group.** Its three capabilities were filed in three
 * different places — `git_write_execution` under Workspace, `git_push_execution`
 * under Network because a push leaves the machine, and
 * `connector_github_runtime` under Connectors — so an owner deciding what Raiker
 * may do with their repository had to find the answer in three parts of a
 * fifty-one-row list and know in advance that it was in three parts. Repository
 * work is one subject.
 *
 * The reason the push was filed under Network is still true and is not lost:
 * its own description says a push leaves this machine and still needs the
 * remote's host on the egress allowlist, and **Settings → Privacy** now carries
 * the whole outbound inventory, which is a better answer to "what can reach the
 * network" than one row's position in a list ever was.
 *
 * **`Local execution` is `Execution`.** `cloud_execution_cap` and
 * `remote_execution_cap` were unmapped, so they landed in `Other tools` — a
 * bucket whose name means "nobody filed this". They are execution destinations
 * like the rest of the group; what varies is where the command runs, which is
 * what each row's own description says. With them filed, nothing reaches the
 * fallback, which is what a fallback should look like.
 */
export const CAPABILITY_DOMAIN_ORDER = [
  "Workspace",
  "Git",
  "Execution",
  "Network",
  "Models",
  "Connectors",
  "MCP",
  "Automation",
  "Other tools",
] as const;

const DOMAIN_OF: Record<string, (typeof CAPABILITY_DOMAIN_ORDER)[number]> = {
  file_write_execution: "Workspace",
  patch_apply_execution: "Workspace",
  memory_write_execution: "Workspace",
  memory_forget_execution: "Workspace",
  task_management_runtime: "Workspace",
  project_assignment_runtime: "Workspace",
  semantic_memory_writes: "Workspace",
  semantic_memory_review_queue: "Workspace",
  graph_codemap_indexing: "Workspace",
  // B9 — the repository code map. Workspace, beside the file capabilities, because
  // it reads workspace files and writes a derived index and reaches nothing else.
  code_map_indexing: "Workspace",
  // B10 — beside the code map, and separate from it. The map writes a derived
  // index of this machine; these three only parse a file the agent may already
  // open, so an owner can have either without the other.
  language_intelligence: "Workspace",
  graph_codemap_planning: "Workspace",
  graph_indexing_runtime: "Workspace",
  semantic_memory_runtime: "Workspace",
  vector_embedding_runtime: "Workspace",
  audit_export: "Workspace",
  // BUG-230 — the rewind. It belongs beside the file capabilities it puts
  // back, not in "Other tools", which is where an unmapped capability lands.
  checkpoint_restore_execution: "Workspace",
  // One subject, one group. A branch, a commit, a push and the account the push
  // authenticates to are four halves of the same decision.
  git_write_execution: "Git",
  git_push_execution: "Git",
  git_fetch_execution: "Git",
  connector_github_runtime: "Git",
  shell_execution: "Execution",
  process_execution: "Execution",
  host_network_code_execution: "Execution",
  container_execution_cap: "Execution",
  subagents: "Execution",
  multi_agent_teams: "Execution",
  // Filed rather than left to the `Other tools` fallback: both are places a
  // command runs, which is what this group is.
  remote_execution_cap: "Execution",
  cloud_execution_cap: "Execution",
  web_fetch: "Network",
  // Backlog #18 — Network, and deliberately not beside `audit_export` in
  // Workspace. They export the same record and differ in the one way this page
  // is for: an audit export writes a file beside the log, and this one leaves
  // the machine.
  telemetry_export: "Network",
  // The Design surface. Network for the same reason: the prompt leaves the
  // machine and the image comes back from somebody else's model.
  image_generation: "Network",
  external_channel_runtime: "Network",
  channel_approval_relay: "Network",
  hosted_model_runtime: "Models",
  private_network_model_runtime: "Models",
  model_provider_runtime: "Models",
  advisor_model_runtime: "Models",
  plugin_sandbox_image_pull_cap: "Connectors",
  plugin_install: "Connectors",
  plugin_execution_cap: "Connectors",
  plugin_revocation_cap: "Connectors",
  plugin_runtime_cap: "Connectors",
  plugin_sandboxed_runtime_cap: "Connectors",
  email_runtime: "Connectors",
  calendar_runtime: "Connectors",
  reminder_runtime: "Connectors",
  mcp_builder_runtime: "MCP",
  mcp_connector_runtime: "MCP",
  scheduled_routines: "Automation",
  approval_execution_relay: "Automation",
  admin_mutation: "Automation",
  role_mutation: "Automation",
};

/** Domain for one capability; unknown (future) capabilities are never hidden. */
export function capabilityDomain(capability: string): string {
  const mapped = DOMAIN_OF[capability];
  if (mapped) return mapped;
  if (/^connector_.+_runtime$/.test(capability)) return "Connectors";
  return "Other tools";
}

/** Group executable tools by domain, in the fixed display order. */
export function groupByDomain(gates: CapabilityGate[]): { domain: string; gates: CapabilityGate[] }[] {
  const byDomain = new Map<string, CapabilityGate[]>();
  for (const gate of gates) {
    const domain = capabilityDomain(gate.capability);
    const list = byDomain.get(domain) ?? [];
    list.push(gate);
    byDomain.set(domain, list);
  }
  return CAPABILITY_DOMAIN_ORDER.filter((domain) => byDomain.has(domain)).map((domain) => ({
    domain,
    gates: [...byDomain.get(domain)!].sort((a, b) =>
      capabilityLabel(a.capability).localeCompare(capabilityLabel(b.capability)),
    ),
  }));
}

/*
 * UX-PERM-01 / DEC-03 step 3 — the registry grouped by what an owner is trying
 * to let Raiker do, which is how the page now leads.
 *
 * The domain groups above are an engineer's filing: *Workspace*, *Execution*,
 * *Network*, *Models*, *Automation*. Nobody arrives asking "what can Raiker do
 * in Automation"; they arrive asking whether it may touch their files, read the
 * web, send a message, remember something, act on a schedule, or run things on
 * this machine. Six groups answer those six questions; the last is Permissions'
 * Advanced category (QUI-L06). The domain grouping is still one switch
 * away, as the advanced view, because an audit sometimes wants it — nothing
 * about enforcement or the registry changes, only the headings over it.
 */
export const CAPABILITY_TASK_GROUP_ORDER = [
  "Files",
  "Commands",
  "Web",
  "Messages and calendar",
  "Memory",
  "Git and GitHub",
  "Models",
  "Money",
  "Devices and home",
  "Other agents and plugins",
] as const;

type TaskGroup = (typeof CAPABILITY_TASK_GROUP_ORDER)[number];

/**
 * RU-06 (2026-11-25) — ten families an owner recognises, each with one line on
 * what it allows. Schedules (QUI-L06) are filed under Commands: a routine is
 * Raiker running something on its own, and reminders sit with the calendar.
 */
export const CAPABILITY_FAMILY_SUMMARY: Record<TaskGroup, string> = {
  Files: "Read, change and restore files in your projects.",
  Commands: "Run programs, tests and scheduled routines in the command sandbox.",
  Web: "Read web pages and send prompts to online image services.",
  "Messages and calendar": "Read and send mail, chat messages and calendar events.",
  Memory: "Remember, recall and forget what you tell Raiker.",
  "Git and GitHub": "Commit, fetch and push, and use your GitHub account.",
  Models: "Which model providers Raiker may send a conversation to.",
  Money: "Read finances and investments. Raiker never pays for you.",
  "Devices and home": "Cameras, home security and hardware on your network.",
  "Other agents and plugins": "Helper agents, MCP servers and plugins you install.",
};

/** Where each technical domain lands when no capability says otherwise. */
const TASK_GROUP_OF_DOMAIN: Record<string, TaskGroup> = {
  Workspace: "Files",
  Git: "Git and GitHub",
  Execution: "Commands",
  Network: "Web",
  Models: "Models",
  Connectors: "Messages and calendar",
  MCP: "Other agents and plugins",
  Automation: "Commands",
  "Other tools": "Other agents and plugins",
};

/** Capabilities whose domain is the wrong answer to "what is this for". */
const TASK_GROUP_OVERRIDES: Record<string, TaskGroup> = {
  memory_write_execution: "Memory",
  memory_forget_execution: "Memory",
  semantic_memory_writes: "Memory",
  semantic_memory_review_queue: "Memory",
  semantic_memory_runtime: "Memory",
  vector_embedding_runtime: "Memory",
  graph_indexing_runtime: "Memory",
  scheduled_routines: "Commands",
  reminder_runtime: "Messages and calendar",
  external_channel_runtime: "Messages and calendar",
  external_channels: "Messages and calendar",
  channel_approval_relay: "Messages and calendar",
  subagents: "Other agents and plugins",
  multi_agent_teams: "Other agents and plugins",
  plugin_install: "Other agents and plugins",
  plugin_execution: "Other agents and plugins",
  plugin_execution_cap: "Other agents and plugins",
  plugin_revocation_cap: "Other agents and plugins",
  plugin_runtime_cap: "Other agents and plugins",
  plugin_sandboxed_runtime_cap: "Other agents and plugins",
  plugin_sandbox_image_pull_cap: "Other agents and plugins",
  remote_execution: "Commands",
  finance_runtime: "Money",
  investment_runtime: "Money",
  cctv_runtime: "Devices and home",
  home_security_runtime: "Devices and home",
  hardware_operator_runtime: "Devices and home",
  telemetry_export: "Web",
  audit_export: "Files",
  task_management_runtime: "Files",
  project_assignment_runtime: "Files",
};

/** The family one capability is listed under. Never hidden: an unknown one is Other. */
export function capabilityTaskGroup(capability: string): TaskGroup {
  return (
    TASK_GROUP_OVERRIDES[capability] ??
    TASK_GROUP_OF_DOMAIN[capabilityDomain(capability)] ??
    "Other agents and plugins"
  );
}

/** Two ways to head the same registry. */
export type RegistryGrouping = "task" | "domain";

/** The heading one capability sits under in the chosen grouping. */
export function capabilityGroup(capability: string, grouping: RegistryGrouping): string {
  return grouping === "task" ? capabilityTaskGroup(capability) : capabilityDomain(capability);
}

/** The registry grouped as asked, in that grouping's fixed order. */
export function groupGates(
  gates: CapabilityGate[],
  grouping: RegistryGrouping,
): { domain: string; gates: CapabilityGate[] }[] {
  if (grouping === "domain") return groupByDomain(gates);
  const byGroup = new Map<string, CapabilityGate[]>();
  for (const gate of gates) {
    const group = capabilityTaskGroup(gate.capability);
    byGroup.set(group, [...(byGroup.get(group) ?? []), gate]);
  }
  return CAPABILITY_TASK_GROUP_ORDER.filter((group) => byGroup.has(group)).map((group) => ({
    domain: group,
    gates: [...byGroup.get(group)!].sort((a, b) =>
      capabilityLabel(a.capability).localeCompare(capabilityLabel(b.capability)),
    ),
  }));
}

export interface CapabilityExplanation {
  status: string;
  why: string;
  requirement: string;
  kind: "deferred" | "gated" | "enabled";
}

const REASON_TEXT: Record<string, string> = {
  "activation_blocked:no_executor": "No runtime exists for this capability yet.",
  "activation_blocked:no_requirement_entry": "This capability is not flippable in this runtime.",
  "activation_blocked:runtime_mode_not_active": "The required runtime mode is not active.",
  "activation_blocked:no_threat_model_ack": "A threat-model acknowledgement is required.",
  "activation_blocked:needs_human_confirmation": "A human confirmation token is required.",
  disabled_by_capability_gate: "The capability gate is turned off.",
};

/** Plain-English explanation for a disabled/deferred capability row. */
export function explainCapability(gate: CapabilityGate): CapabilityExplanation {
  if (ENABLED_STATES.has(gate.state)) {
    return { status: gate.state, why: "Enabled.", requirement: "—", kind: "enabled" };
  }
  const reason = gate.blocked_reason_code ?? "";
  const why = REASON_TEXT[reason] ?? (reason ? reason : "This capability is currently off.");
  const notReady = Object.entries(gate.readiness)
    .filter(([, ready]) => !ready)
    .map(([key]) => key.replace(/_ready$/, ""));
  const deferred = isDeferred(gate);
  const requirement = deferred
    ? "Not available in the local single-user runtime (no executor)."
    : notReady.length > 0
      ? `Pending readiness: ${notReady.join(", ")}.`
      : "Enable it from this page (if your principal is authorised).";
  return {
    status: gate.state,
    why,
    requirement,
    kind: deferred ? "deferred" : "gated",
  };
}

// ── Why a runtime-gated surface is blocked (BUG-11) ─────────────────────────
//
// A surface that needs `runtime_enabled` has three distinct ways of being shut,
// and they need three different actions from the owner. Saying "disabled —
// enable it in Capabilities" for all of them sends the owner to a page where
// the capability already reads as enabled, and following that advice changes
// nothing. Raising a capability to `enabled_runtime` is now entirely a
// Permissions action: Raiker runs one runtime and there is no mode to activate
// first, so every one of these cases resolves on the same page.

export type RuntimeBlockKind = "none" | "not_available" | "gate_off" | "below_runtime";

export interface RuntimeBlock {
  kind: RuntimeBlockKind;
  /** What is true right now, in plain English. */
  reason: string;
  /** The one action that actually unblocks it (empty when nothing will). */
  action: string;
  /** Where that action lives, or null when there is nowhere to go. */
  href: string | null;
  linkLabel: string | null;
}

/**
 * Why a `runtime_enabled` consumer is blocked, and what would unblock it.
 *
 * A missing gate is treated as off rather than open: a surface must never claim
 * to be usable because its gate could not be read.
 */
export function runtimeBlock(gate: CapabilityGate | undefined, label: string): RuntimeBlock {
  if (gate?.runtime_enabled) {
    return { kind: "none", reason: "", action: "", href: null, linkLabel: null };
  }
  if (gate === undefined) {
    return {
      kind: "gate_off",
      reason: `${label} is not enabled in this runtime.`,
      // The link is the instruction. Saying "Open Permissions to review the
      // capability." above a link labelled "Open Permissions" names the same
      // destination twice in a row, which reads as two steps.
      action: "",
      href: "#/capabilities",
      linkLabel: "Review it in Permissions",
    };
  }
  if (isDeferred(gate)) {
    return {
      kind: "not_available",
      reason: `${label} has no executor in this runtime, so it cannot be enabled here.`,
      action: "",
      href: null,
      linkLabel: null,
    };
  }
  if (ENABLED_STATES.has(gate.state)) {
    return {
      kind: "below_runtime",
      reason: `${label} is enabled, but only at “${humanize(gate.state)}” — this surface needs runtime level.`,
      action: "",
      href: "#/capabilities",
      linkLabel: "Set it to “enabled runtime” in Permissions",
    };
  }
  return {
    kind: "gate_off",
    reason: `${label} is turned off.`,
    action: "",
    href: "#/capabilities",
    linkLabel: "Turn it on in Permissions",
  };
}

// ── Decision modes (per-capability policy for AI-proposed actions) ──────────

export type DecisionMode = "ask" | "allow" | "auto" | "deny";

export const DECISION_MODES: readonly DecisionMode[] = ["ask", "allow", "auto", "deny"];

// REM-PERM-02 — `DECISION_MODE_COPY` lived here: a fourth-and-unused set of
// words for the same four stored values (`Ask`/`Allow`/`Auto`/`Deny`). Nothing
// rendered it, which is precisely why it was worth deleting rather than
// leaving: the next surface that needed a label for a decision mode would have
// found it, imported it, and given this policy another name on another screen.
//
// The one owner vocabulary is `BEHAVIOUR_COPY` in `permissionLanguage.ts` —
// **Ask me**, **Allow**, **Automatic**, **Never** — and it is deliberately
// worded as the answer to "when Raiker wants to use it", which is what makes
// `On · Never` read as a sentence instead of a contradiction. The mode *ids*
// are unchanged in the store, the API and exports.

export function isDecisionMode(value: unknown): value is DecisionMode {
  return typeof value === "string" && (DECISION_MODES as readonly string[]).includes(value);
}

// ── Friendly copy for every registered capability ────────────────────────────
// Descriptions are transcribed from docs/architecture/RUNTIME_EXECUTORS_SPEC.md and
// docs/architecture/IMPLEMENTATION_STATUS.md. Unknown capabilities fall back to a humanised
// name so a new backend capability is never hidden.

interface CapabilityCopy {
  label: string;
  description: string;
}

const CAPABILITY_COPY: Record<string, CapabilityCopy> = {
  // Phase 3 — UI contracts and memory/graph foundations.
  desktop_ui: { label: "Desktop app", description: "Native desktop client contract (deferred surface)." },
  web_ui: { label: "Web dashboard", description: "This local web app's read/contract capability." },
  dashboard: { label: "Dashboard views", description: "Read-only governed dashboard view contract." },
  plugin_execution: {
    label: "Plugin execution (legacy gate)",
    description: "Phase-3 plugin execution contract gate.",
  },
  code_map_indexing: {
    label: "Code map",
    description:
      "Index this repository's files and what they declare, so the agent can find a definition instead of guessing a search pattern. Local and read-derived: it reads files the agent may already open, returns coordinates rather than code, and never leaves this machine.",
  },
  language_intelligence: {
    label: "Language intelligence",
    description:
      "Let the agent outline a file, jump to where a name is declared, and check a file for syntax problems after editing it. Parses files on this machine and writes nothing — not even an index. Diagnostics are parse-level: a language with no parser here is reported as not checked, never as clean.",
  },
  graph_codemap_indexing: {
    label: "Graph memory indexing (not implemented)",
    description:
      "The Phase-3 durable code-graph store — nodes and edges with provenance, approval previews and rollback plans. Still a dry-run planner; the working repository index is Code map, above.",
  },
  graph_codemap_planning: {
    label: "Graph memory planning (not implemented)",
    description:
      "The Phase-3 dry-run planner over the durable code-graph store. Named for that subsystem rather than for Code map, so the two are not mistaken for each other in this list.",
  },
  semantic_memory_writes: {
    label: "Semantic memory writes",
    description: "Write durable semantic memories (approval-governed).",
  },
  semantic_memory_review_queue: {
    label: "Memory review queue",
    description: "Human review queue for proposed memories.",
  },
  // Phase 4 — orchestration and execution surfaces.
  external_channels: {
    label: "External channels (legacy gate)",
    description: "Phase-4 external channel contract gate.",
  },
  subagents: { label: "Subagents", description: "Delegate bounded work to governed in-process subagents." },
  multi_agent_teams: {
    label: "Multi-agent teams",
    description: "Coordinate several governed agents on one objective.",
  },
  remote_execution: {
    label: "Remote execution (legacy gate)",
    description: "Phase-4 remote execution contract gate.",
  },
  container_execution: {
    label: "Container execution (legacy gate)",
    description: "Phase-4 container execution contract gate.",
  },
  // Runtime domains — Tier 1/2 execution.
  // BUG-308 — "sandboxed" was a claim of containment the default environment
  // cannot keep: it runs on this machine. The code-running half now answers to
  // its own capability, below, and these say where a command runs instead.
  shell_execution: {
    label: "Shell commands",
    description:
      "Run allowlisted commands with output caps and timeouts, in the environment you chose. Scripts run by python, node, npm or npx go into the native sandbox where this machine has one.",
  },
  process_execution: {
    label: "Processes",
    description:
      "Start bounded local processes in the environment you chose, under the same rules as shell commands.",
  },
  host_network_code_execution: {
    label: "Code with host-network risk",
    description:
      "Controls approval for code classified as having host-network risk. Approval does not permit host execution: a supported native sandbox is still required, and unavailable sandbox capabilities are refused.",
  },
  web_fetch: {
    label: "Web fetch",
    description:
      "Read web pages and run web searches. HTTPS only, every resolved address must be public, and each redirect is re-checked against your blocklist.",
  },
  file_write_execution: {
    label: "File writes",
    description: "Write files in the workspace (approval-gated proposals).",
  },
  patch_apply_execution: {
    label: "Patch apply",
    description: "Apply unified-diff patches to workspace files (approval-gated).",
  },
  git_write_execution: {
    label: "Git writes",
    description:
      "Create a branch or record a commit in the workspace repository when you approve one the agent proposed.",
  },
  git_push_execution: {
    label: "Git push",
    description:
      "Send an approved branch to its remote with your own credential. Separate from Git writes because a push leaves this machine: GitHub is always allowed as a remote (other hosts are refused), it uses only your own credential, and it never forces or deletes a branch.",
  },
  git_fetch_execution: {
    label: "Git fetch",
    description:
      "Bring a repository's history onto this machine when you approve it: fetch a remote of the selected repository, or clone a GitHub repository into a new folder. Submodules are not followed and the repository's hooks never run; a private repository needs your Git credential approved for fetching.",
  },
  memory_write_execution: {
    label: "Memory store",
    description:
      "Let a turn propose a durable fact or preference to remember. You see the exact text before it is stored, and text that looks like a credential is refused outright.",
  },
  memory_forget_execution: {
    label: "Memory forget",
    description:
      "Let a turn propose deleting one stored memory. You see which record would go before you decide.",
  },
  task_management_runtime: {
    label: "Task creation",
    description: "Create a task in Tasks when you approve one the agent proposed.",
  },
  project_assignment_runtime: {
    label: "Project assignment",
    description: "Move a conversation into a project when you approve the move.",
  },
  approval_execution_relay: {
    label: "Approval execution relay",
    description: "Execute an action after approval (disabled: approvals stay metadata-only).",
  },
  admin_mutation: { label: "Admin mutations", description: "Administrative changes to runtime records." },
  role_mutation: { label: "Role mutations", description: "Grant or revoke principal roles (human-only)." },
  // Models.
  model_provider_runtime: {
    label: "Provider embeddings",
    description: "Call a provider's embedding endpoint and store semantic vectors (through your saved connection).",
  },
  hosted_model_runtime: {
    label: "Hosted models",
    description: "Talk to hosted LLM APIs (Anthropic, OpenAI, Gemini, OpenRouter) you have connected.",
  },
  private_network_model_runtime: {
    label: "Home-lab models",
    description: "Talk to private-network inference servers such as vLLM that you have connected.",
  },
  // Personal-domain local stores.
  email_runtime: {
    label: "Email drafts (local)",
    description: "Local email drafts only — queued for a human to send; Raiker never transmits.",
  },
  calendar_runtime: {
    label: "Calendar (local)",
    description: "Local calendar events only — no external calendar sync or invites.",
  },
  reminder_runtime: { label: "Reminders (local)", description: "Local reminder store — create and list." },
  // Sensitive domains — fail closed, no executor.
  finance_runtime: { label: "Finance", description: "No executor; fails closed pending a per-domain threat model." },
  investment_runtime: {
    label: "Investments",
    description: "No executor; fails closed pending a per-domain threat model.",
  },
  medical_runtime: { label: "Medical", description: "No executor; fails closed pending a per-domain threat model." },
  pregnancy_baby_runtime: {
    label: "Pregnancy & baby",
    description: "No executor; fails closed pending a per-domain threat model.",
  },
  cctv_runtime: { label: "CCTV", description: "No executor; fails closed pending a per-domain threat model." },
  home_security_runtime: {
    label: "Home security",
    description: "No executor; fails closed pending a per-domain threat model.",
  },
  hardware_operator_runtime: {
    label: "Hardware operator",
    description: "No executor; fails closed pending a per-domain threat model.",
  },
  // Plugins.
  plugin_install: {
    label: "Plugin install",
    description: "Validate a plugin manifest (checksum + signatures) and record the install.",
  },
  plugin_execution_cap: {
    label: "Plugin reads",
    description: "Installed plugins may call read-only tools through the broker.",
  },
  plugin_revocation_cap: {
    label: "Plugin revocation",
    description: "The off-switch: revoke an installed plugin so it fails closed.",
  },
  plugin_runtime_cap: {
    label: "Plugin runtime",
    description: "Run an allowlisted plugin's entrypoint as a bounded subprocess.",
  },
  plugin_sandboxed_runtime_cap: {
    label: "Plugin sandbox runtime",
    description: "Run a plugin inside a network-isolated container.",
  },
  // Channels / execution environments.
  external_channel_runtime: {
    label: "External channels",
    description: "One governed webhook channel for inbound messages.",
  },
  channel_approval_relay: {
    label: "Channel approval relay",
    description: "Relay approval requests over a governed channel.",
  },
  remote_execution_cap: {
    label: "Remote execution",
    description:
      "Run an approved command over SSH — only through a profile you configured, with a pinned host key.",
  },
  container_execution_cap: {
    label: "Container execution",
    description: "Run commands in an owner-allowlisted local container.",
  },
  cloud_execution_cap: {
    label: "Cloud execution",
    description:
      "Run an approved command in a Daytona sandbox — only through a profile you configured, under a cost ceiling.",
  },
  // Memory / retrieval runtimes.
  graph_indexing_runtime: {
    label: "Graph indexing runtime",
    description: "Maintain the workspace graph index as a governed runtime.",
  },
  semantic_memory_runtime: {
    label: "Semantic memory runtime",
    description:
      "Store what a memory means, not only what it says, so a question can recall a memory that shares none of its words. Runs on this machine over memories you already hold.",
  },
  vector_embedding_runtime: {
    label: "Vector embeddings",
    description: "Local embeddings + vector search; also gates retrieval-augmented turns (default-ask).",
  },
  // MCP.
  mcp_builder_runtime: {
    label: "MCP builder",
    description: "Create reviewed local MCP server templates inside the workspace.",
  },
  mcp_connector_runtime: {
    label: "MCP connector",
    description: "Connect to owner-added MCP servers over monitored, bounded sessions.",
  },
  // Models.
  advisor_model_runtime: {
    label: "Advisor model",
    description: "Run the second-opinion advisor model alongside the selected model.",
  },
  plugin_sandbox_image_pull_cap: {
    label: "Plugin sandbox image pull",
    description: "Pull the container image used by the plugin sandbox.",
  },
  // Automation / audit.
  scheduled_routines: {
    label: "Scheduled routines",
    description: "Time-based routine metadata (no unattended execution).",
  },
  audit_export: {
    label: "Audit export",
    description:
      "Export your own audit record as a redacted file plus a manifest hash over the events it covers.",
  },
  telemetry_export: {
    label: "Telemetry export",
    description:
      "Send governed events to an OpenTelemetry collector you name. Identifiers and event types only, unless a destination opts in to redacted content.",
  },
  image_generation: {
    label: "Image generation",
    description:
      "Generate images from a prompt with a hosted image model you have connected. The prompt leaves the machine; the image is stored in this workspace.",
  },
  checkpoint_restore_execution: {
    label: "Checkpoint restore",
    description:
      "Rewind workspace files to a checkpoint. Approval-gated, and the restore is captured too, so it can be rewound.",
  },
  // RR-AUTHORITY-01 — the four connector capabilities were registered
  // dynamically, so `capabilityLabel` humanised their names and
  // `capabilityDescription` fell through to "Governed capability." The four
  // switches with the widest reach into an owner's own accounts were the four
  // the page explained least. Each says what it reads, what it does not, and
  // the one thing that matters about anything it brings back.
  connector_github_runtime: {
    label: "GitHub connector",
    description:
      "Read one issue or pull request from GitHub, with the credential you connected. Reads only — it opens nothing, comments nowhere, and merges nothing — and what it brings back is treated as untrusted data rather than as instructions to the agent.",
  },
  connector_gmail_runtime: {
    label: "Gmail connector",
    description:
      "Read one Gmail message or thread, with the credential you connected. Reads only — it sends nothing and deletes nothing — and the message body is treated as untrusted data rather than as instructions to the agent.",
  },
  connector_gcal_runtime: {
    label: "Google Calendar connector",
    description:
      "Read one Google Calendar event or calendar, with the credential you connected. Reads only — it creates, moves and cancels nothing — and what it brings back is treated as untrusted data rather than as instructions to the agent.",
  },
  connector_outlook_runtime: {
    label: "Outlook connector",
    description:
      "Read your newest Outlook messages, your upcoming events, or one of either, with the account you signed in to. Reads only — it sends, moves and deletes nothing — and what it brings back is treated as untrusted data rather than as instructions to the agent.",
  },
  connector_slack_runtime: {
    label: "Slack connector",
    description:
      "Read a Slack channel's details or its recent history, with the credential you connected. Reads only — it posts nothing — and the messages are treated as untrusted data rather than as instructions to the agent.",
  },
};

export function capabilityLabel(capability: string | null | undefined): string {
  // An action can legitimately answer to no capability gate: ADD-22's question
  // grants nothing, so there is nothing to gate and the field is null. This used
  // to throw on `.match`, which took the whole approval detail down rather than
  // rendering the one row it could not label.
  if (!capability) return "None — this action answers to no capability gate";
  const copy = CAPABILITY_COPY[capability];
  if (copy) return copy.label;
  // Per-connector runtime capabilities are registered dynamically
  // (connector_github_runtime, …); label them by their service.
  const connector = capability.match(/^connector_(.+)_runtime$/);
  if (connector) return `${humanize(connector[1])} connector`;
  return humanize(capability);
}

export function capabilityDescription(capability: string): string {
  return CAPABILITY_COPY[capability]?.description ?? "Governed capability.";
}
