import { api, hasToken } from "./api";
import type { ModelProfile, ModelReadinessView } from "./apiTypes";
import { refreshModels, setModels } from "./models.svelte";

export const setupDialog = $state<{
  open: boolean;
  profile: ModelProfile | null;
  readiness: ModelReadinessView | null;
  returnFocus: HTMLElement | null;
}>({ open: false, profile: null, readiness: null, returnFocus: null });

/**
 * What an owner-triggered check found for one exact `(profile, model)` pair.
 *
 * The models list only carries observations for its own quick list, so a pair
 * outside it read as unchecked even after the dialog had just checked it — and
 * a held message never went (the dialog said *ready*, Send asked again). The
 * server still re-checks the pair before it admits the turn; this only stops
 * the browser contradicting the answer it was just given.
 */
const checkedPairs = $state<Record<string, ModelReadinessView>>({});

function pairKey(profileId: string, model: string): string {
  return `${profileId}\u0000${model}`;
}

export function rememberCheckedReadiness(view: ModelReadinessView | null): void {
  if (view === null || !view.profile_id || !view.model) return;
  checkedPairs[pairKey(view.profile_id, view.model)] = view;
}

export function checkedReadiness(profileId: string, model: string): ModelReadinessView | null {
  const view = checkedPairs[pairKey(profileId, model)];
  if (view === undefined) return null;
  const expires = view.expires_at ? Date.parse(view.expires_at) : Number.NaN;
  if (!Number.isNaN(expires) && expires <= Date.now()) return null;
  return view;
}

function forgetCheckedReadiness(): void {
  for (const key of Object.keys(checkedPairs)) delete checkedPairs[key];
}

export function readinessForProfile(profile: ModelProfile): ModelReadinessView {
  return {
    owner_principal_id: "",
    profile_id: profile.profile_id,
    model: profile.model,
    endpoint_fingerprint: "",
    state: profile.readiness_state ?? "not_configured",
    checked_at: profile.readiness_checked_at ?? null,
    expires_at: profile.readiness_expires_at ?? null,
    summary: profile.readiness_summary ?? "This model has not passed a reachability check.",
    reason_code: profile.readiness_reason_code ?? "model_not_checked",
    remediation: profile.readiness_remediation ?? "Set up or check this model before sending.",
    // The composer needs to know whether the owner has connected this provider,
    // because that is exactly what decides whether the server will take the
    // first readiness check itself — a saved connection, and nothing else. A
    // local runtime has none, and counting it as connected told the owner "you
    // can still send" before a turn the server then refused. `evidence` is the
    // view's free-form half, where a fact like this belongs.
    evidence: {
      provider: profile.provider,
      connection_configured: profile.connection_configured === true,
    },
    ready: profile.ready === true,
  };
}

/**
 * BUG-314 — the profile a composer is about to send with, as the bound pair says.
 *
 * Chat, Build and Tasks each looked the bound `(profile, model)` up in the quick
 * list and fell back to the default, so a model reached through **Search all
 * models** — which is not in the quick list — was described by the default's
 * readiness and context window while the turn named the searched model. The
 * pair is resolved the way the picker resolves it (FIXED-723): the provider's
 * profile with the bound model. Raiker holds no observation for a pair it has
 * not checked, so it reads as *checked when you send*, and its context window
 * as unknown rather than the default's.
 */
export function activeComposerProfile(
  quickList: readonly ModelProfile[],
  profileId: string,
  model: string,
  registry: readonly ModelProfile[] = [],
): ModelProfile | null {
  const selected = quickList.find((profile) => profile.selected) ?? null;
  const exact = quickList.find(
    (profile) => profile.profile_id === profileId && (!model || profile.model === model),
  );
  if (exact) return exact;
  if (!profileId || !model) return selected;
  const base =
    quickList.find((profile) => profile.profile_id === profileId) ??
    registry.find((profile) => profile.profile_id === profileId);
  if (!base) return selected;
  return {
    ...base,
    model,
    selected: false,
    ready: false,
    readiness_state: "not_configured",
    readiness_reason_code: "model_not_checked",
    readiness_summary: "Checked when you send.",
    readiness_remediation: "Raiker checks this model before the turn runs.",
    readiness_rate_limited_until: null,
    readiness_checked_at: null,
    readiness_expires_at: null,
    context_window_tokens: null,
    context_window_source: null,
  };
}

/**
 * The readiness of whatever the surface currently has selected.
 *
 * The no-selection case is two different situations, and saying the same thing
 * about both became wrong in one of them the moment the shared catalogue landed. An
 * instance with no provider connected genuinely has no model to run; an
 * instance whose provider is connected has a catalogue full of them and is
 * missing only a choice. Sending the second owner to the Models page to
 * "connect a provider" sends them to do something they have already done.
 *
 * `reachable` is how many models the composer's own picker can reach. Nothing
 * is loosened by it: no model is selected in either case, and the turn is
 * blocked in either case. This is which sentence is true.
 */
export function readinessForSelection(
  profile: ModelProfile | null,
  reachable = 0,
): ModelReadinessView {
  if (profile) {
    const described = readinessForProfile(profile);
    if (described.ready) return described;
    // A model reached through Search all models is described as "checked when
    // you send" until it is in the quick list. The dialog's **Check again**
    // proves the exact pair, so the composer takes that answer instead of
    // asking again for a model the owner was just told is ready.
    const checked = checkedReadiness(profile.profile_id, profile.model);
    if (checked !== null && checked.ready) {
      return { ...checked, evidence: { ...described.evidence, ...checked.evidence } };
    }
    return described;
  }
  return {
    owner_principal_id: "", profile_id: "", model: "", endpoint_fingerprint: "",
    state: "not_configured", checked_at: null, expires_at: null,
    summary: reachable > 0 ? "No model is chosen." : "No model is set up.",
    reason_code: "model_not_configured",
    remediation:
      reachable > 0
        ? "Choose one from the model menu beside Send."
        : "Open Models to connect a provider or set up a local model.",
    evidence: {}, ready: false,
  };
}

/**
 * BUG-238 — a stale observation is not an unset-up model.
 *
 * A readiness observation expires so that no turn runs on a claim older than
 * the owner's window. It was also deciding whether the model was *configured*:
 * once the window passed, the composer disabled **Send** and offered
 * **Set up model** — for a model the owner had already set up, after every
 * restart and after any five idle minutes.
 *
 * The server now re-takes a stale observation before admitting the turn
 * (`require_ready_async`), so the browser has nothing to block on: `stale`
 * means "Raiker is confirming this", not "you have work to do". Every other
 * not-ready state is a real answer about the model and still blocks, because
 * those are the ones the owner can actually fix.
 */
export function isRevalidating(readiness: ModelReadinessView | null): boolean {
  return readiness !== null && !readiness.ready && readiness.state === "stale";
}

/**
 * Whether this model may be offered as a choice.
 *
 * Every picker in the app answers the same question — "can the owner pick
 * this?" — so they answer it here rather than each inventing a rule. A model
 * with a failing check is not a choice: offering it only produces a selection
 * the next turn refuses. A model whose observation has merely aged out *is* a
 * choice, for the same reason `isRevalidating` does not block sending: nothing
 * is known to be wrong, and the server re-takes the observation before the turn
 * runs. A model nobody has checked yet is not known to be broken either.
 */
const MEASURED_UNAVAILABLE = new Set([
  "runtime_missing",
  "runtime_stopped",
  "model_missing",
  "policy_blocked",
  "authentication_failed",
  "quota_exhausted",
  "unreachable",
  "unsupported",
]);

export function isChoosableModel(profile: {
  readiness_state?: string | null;
  connection_configured?: boolean;
  configured?: boolean;
  off_machine?: boolean;
}): boolean {
  // `ready === false` is not the test: it is also false for a model nobody has
  // checked, and excluding those emptied every picker on a fresh instance. What
  // disqualifies a model is a check that *answered badly*.
  if (profile.readiness_state && MEASURED_UNAVAILABLE.has(profile.readiness_state)) return false;
  // The server's own answer that the profile names no model this owner has —
  // a managed llama.cpp slot before anything is deployed into it.
  if (profile.configured === false) return false;
  // A provider the owner holds an account with is only reachable once they have
  // connected it. Listing "Anthropic — Sonnet 5" on an instance with no
  // Anthropic credential offered a model that cannot answer, which is the same
  // mistake as listing a llama.cpp slot with nothing served.
  return profile.connection_configured === true || profile.off_machine !== true;
}

/**
 * REM-MODEL-01 — one answer to "could Raiker reach this profile right now".
 *
 * `isChoosableModel` above answers a picker's question: may this be *offered*?
 * A local profile nobody has checked is a legitimate choice there, because the
 * server takes the first check before it admits a turn. Onboarding and the
 * first-run recommendation ask a different question — will this actually serve
 * — and each had invented its own answer to it out of `configured` and
 * `provider_detected`, neither of which has ever meant "reachable".
 *
 * The cost of that was concrete and is the one BUG-198 first found: a provider
 * whose key the last check *rejected* still read as usable, so the last screen
 * of first-run called a mode ready and the composer behind it could not send.
 * Both callers now come here, and both inherit the one rule the rest of the
 * app already keeps: a check that answered badly disqualifies the profile, and
 * nothing else claims reachability on its behalf.
 */
export function isReachableProfile(profile: {
  readiness_state?: string | null;
  connection_configured?: boolean;
  configured?: boolean;
  provider_detected?: boolean | null;
  off_machine?: boolean;
}): boolean {
  if (profile.readiness_state && MEASURED_UNAVAILABLE.has(profile.readiness_state)) return false;
  // A connected account is reachable whether or not anything local was found.
  if (profile.connection_configured === true) return true;
  // A hosted provider with no credential is not reachable, however the profile
  // is otherwise configured — there is nothing to authenticate with.
  if (profile.off_machine === true) return false;
  return profile.configured === true || profile.provider_detected === true;
}

/**
 * BUG-311 — whether anything this owner can reach returns images.
 *
 * Design researches on the chat model and draws on an image model, so a
 * decision that is "ready" says nothing about the drawing half. Setup's Ready
 * step and the Models overview both ask this one question, so they can no
 * longer give an owner two answers about the same model.
 */
export function drawsImages(
  profiles: readonly (Parameters<typeof isReachableProfile>[0] & {
    image_models?: readonly string[];
  })[],
): boolean {
  return profiles.some(
    (profile) => isReachableProfile(profile) && (profile.image_models?.length ?? 0) > 0,
  );
}

/**
 * True when the owner has something to fix before a turn can run.
 *
 * A model nobody has checked yet is not one of those things. The server takes
 * that check itself before it admits the turn, exactly as it does for an
 * observation that aged out, so blocking here asked the owner to press **Test**
 * on a provider they had just connected and a model they had just selected.
 * "No model at all" still blocks: that readiness names no model, and there is
 * nothing to look at.
 */
export function blocksSending(readiness: ModelReadinessView | null): boolean {
  if (readiness === null) return false;
  if (readiness.ready) return false;
  if (isRevalidating(readiness)) return false;
  // Only a provider the owner has connected gets its first check taken for
  // them, so only that case may skip the block. Everything else still asks.
  const unmeasured =
    readiness.state === "not_configured" &&
    readiness.model !== "" &&
    !readiness.model.includes("<") &&
    readiness.evidence?.connection_configured === true;
  return !unmeasured;
}

export function openModelSetup(
  profile: ModelProfile | null,
  readiness: ModelReadinessView | null = null,
): void {
  setupDialog.returnFocus = document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null;
  setupDialog.profile = profile;
  setupDialog.readiness = readiness ?? (profile ? readinessForProfile(profile) : null);
  setupDialog.open = true;
}

export function closeModelSetup(): void {
  const returnFocus = setupDialog.returnFocus;
  setupDialog.open = false;
  setupDialog.profile = null;
  setupDialog.readiness = null;
  setupDialog.returnFocus = null;
  queueMicrotask(() => returnFocus?.focus());
}

export function resetModelSetup(): void {
  forgetCheckedReadiness();
  setupDialog.open = false;
  setupDialog.profile = null;
  setupDialog.readiness = null;
  setupDialog.returnFocus = null;
}

export async function refreshModelReadiness(
  profile: ModelProfile | null = setupDialog.profile,
): Promise<ModelReadinessView | null> {
  const current = setupDialog.readiness;
  const profileId = profile?.profile_id ?? current?.profile_id;
  const model = profile?.model ?? current?.model;
  if (!profileId || !model) return null;
  const readiness = await api.checkModelReadiness(profileId, model);
  setupDialog.readiness = readiness;
  rememberCheckedReadiness(readiness);
  await refreshModels();
  return readiness;
}

/**
 * Opportunistic background revalidation of the selected model (BUG-83).
 *
 * A readiness observation expires, and until this existed nothing re-checked
 * it: a model that was ready five minutes ago became `stale` and the owner had
 * to press a button before working again. That is the wrong trade in both
 * directions during a long editing session.
 *
 * So while a work surface is open — and only while the tab is actually visible,
 * because a background tab is not a session — Raiker re-confirms the selected
 * model as its observation approaches expiry. This never *grants* readiness: it
 * runs the same owner-triggered check the Models page runs, and the server's
 * invalidation hooks (connection, selection, pull, endpoint, credential change)
 * stay authoritative over any timer.
 */
const REVALIDATION_TICK_MS = 30_000;
// Re-confirm once an observation is inside the last quarter of its own window,
// so the check lands before the expiry rather than after it.
const REFRESH_WITHIN_FRACTION = 0.25;

let revalidationTimer: ReturnType<typeof setInterval> | undefined;
let revalidationInFlight = false;

function dueForRevalidation(profile: ModelProfile, now: number): boolean {
  if (profile.readiness_state === "stale") return true;
  if (profile.readiness_state !== "ready") return false;
  const checkedAt = profile.readiness_checked_at;
  const expiresAt = profile.readiness_expires_at;
  if (!checkedAt || !expiresAt) return false;
  const checked = Date.parse(checkedAt);
  const expires = Date.parse(expiresAt);
  if (Number.isNaN(checked) || Number.isNaN(expires) || expires <= checked) return false;
  return now >= expires - (expires - checked) * REFRESH_WITHIN_FRACTION;
}

export async function revalidateSelectedModel(): Promise<void> {
  if (revalidationInFlight) return;
  // Nothing to revalidate before the owner has a session, and asking anyway
  // costs a 401 on the lock screen — which is a console error on every load.
  if (!hasToken()) return;
  if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
  revalidationInFlight = true;
  try {
    const view = await api.models();
    // BUG-238 — publish what this read already learned, even when no check is
    // due. The server re-checks a stale model when it admits a turn, so the
    // stored observation can become `ready` without the browser asking; without
    // this the tick returned early and the composer kept saying "Re-checking
    // this model" long after the turn it was re-checked by had finished.
    setModels(view);
    const selected =
      view.profiles.find((profile) => profile.selected) ??
      view.profiles.find((profile) => profile.profile_id === view.current_profile_id) ??
      null;
    if (selected === null || !selected.model) return;
    if (!dueForRevalidation(selected, Date.now())) return;
    await api.checkModelReadiness(selected.profile_id, selected.model);
    await refreshModels();
  } catch {
    // A failed background check changes nothing: the stored observation and its
    // expiry remain exactly what the last real check found.
  } finally {
    revalidationInFlight = false;
  }
}

/** Start background revalidation; returns the stop function. */
export function startReadinessRevalidation(): () => void {
  if (revalidationTimer !== undefined) return stopReadinessRevalidation;
  // BUG-238 — run once immediately. A restart is exactly the moment an
  // observation is most likely to have aged out, and waiting a full tick before
  // the first check is what made "set up your model" the first thing an owner
  // saw after reopening Raiker.
  void revalidateSelectedModel();
  revalidationTimer = setInterval(() => void revalidateSelectedModel(), REVALIDATION_TICK_MS);
  return stopReadinessRevalidation;
}

export function stopReadinessRevalidation(): void {
  if (revalidationTimer !== undefined) {
    clearInterval(revalidationTimer);
    revalidationTimer = undefined;
  }
}

/**
 * MD-5 — "Rate-limited until 14:32" while a provider's Retry-After is ahead,
 * in the owner's own clock; null once it has passed or when none was given.
 */
export function rateLimitedLabel(until: string | null | undefined, now: number = Date.now()): string | null {
  if (!until) return null;
  const at = Date.parse(until);
  if (Number.isNaN(at) || at <= now) return null;
  return `Rate-limited until ${new Intl.DateTimeFormat([], { hour: "2-digit", minute: "2-digit" }).format(at)}`;
}
