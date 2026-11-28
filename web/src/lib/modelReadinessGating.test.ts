// BUG-238 — what actually stops a send.
//
// A readiness observation expires so no turn runs on a claim older than the
// owner's window. It was also deciding whether the model was *configured*: once
// the window passed, the composer disabled Send and offered "Set up model" —
// for a model the owner had already set up, after every restart and after any
// five idle minutes.
//
// The server now re-takes a stale observation before admitting the turn, so the
// browser has nothing to block on. Every other not-ready state is a real answer
// about the model and still blocks, because those are the ones an owner can fix.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModelProfile, ModelReadinessView } from "./apiTypes";
import {
  blocksSending,
  isChoosableModel,
  readinessForProfile,
  isReachableProfile,
  isRevalidating,
  readinessForSelection,
  rememberCheckedReadiness,
  resetModelSetup,
  revalidateSelectedModel,
} from "./modelReadiness.svelte";
import { resetModels, selectedModelReadiness } from "./models.svelte";
import { setToken } from "./api";
import { stubFetch } from "./test-helpers";

function readiness(overrides: Partial<ModelReadinessView> = {}): ModelReadinessView {
  return {
    owner_principal_id: "principal_owner",
    profile_id: "ollama-local-openai-compatible",
    model: "gemma4:31b-cloud",
    endpoint_fingerprint: "fingerprint",
    state: "ready",
    checked_at: "2026-08-23T10:00:00Z",
    expires_at: "2026-08-23T10:05:00Z",
    summary: "The exact model is reachable.",
    reason_code: "model_ready",
    remediation: "",
    evidence: {},
    ready: true,
    ...overrides,
  };
}

const STALE = readiness({
  state: "stale",
  ready: false,
  summary: "The last model check has expired.",
  reason_code: "readiness_expired",
});

describe("model readiness gating", () => {
  it("does not block a send on an observation that merely aged out", () => {
    expect(isRevalidating(STALE)).toBe(true);
    expect(blocksSending(STALE)).toBe(false);
  });

  it("blocks a send when the model is genuinely unavailable", () => {
    for (const state of [
      "runtime_stopped",
      "authentication_failed",
      "quota_exhausted",
      "model_missing",
      "policy_blocked",
      "unreachable",
    ] as const) {
      const view = readiness({ state, ready: false, reason_code: state });
      expect(blocksSending(view), state).toBe(true);
      expect(isRevalidating(view), state).toBe(false);
    }
  });

  it("does not block a send on a connected provider nobody has checked yet", () => {
    // The server takes that first check before it admits the turn, so demanding
    // it by hand asked the owner to press Test on a provider they had just
    // connected and a model they had just selected.
    const unmeasured = readiness({
      state: "not_configured",
      ready: false,
      reason_code: "model_not_checked",
      evidence: { connection_configured: true },
    });
    expect(blocksSending(unmeasured)).toBe(false);
  });

  it("still blocks a send on a provider the owner has not connected", () => {
    // Raiker never reaches a provider on its own initiative, so an unchecked
    // model there is still the owner's to set up.
    const unconnected = readiness({
      state: "not_configured",
      ready: false,
      reason_code: "model_not_checked",
      evidence: { connection_configured: false },
    });
    expect(blocksSending(unconnected)).toBe(true);
  });

  it("does not count a local runtime as connected", () => {
    // Found live: a local Ollama model chosen in setup read "you can still
    // send", and the server — which takes a first check only for a saved
    // connection — refused the turn as never checked.
    const local = readinessForProfile({
      profile_id: "ollama-local-openai-compatible",
      provider: "ollama",
      model: "gpt-oss:20b-cloud",
      off_machine: false,
      connection_configured: false,
      readiness_state: "not_configured",
      ready: false,
    } as never);
    expect(blocksSending(local)).toBe(true);
  });

  it("does not offer a managed slot nothing has been deployed into", () => {
    // `llama-server` installed and no GGUF served: My models offered **Use** on
    // four slots that could not answer.
    expect(isChoosableModel({ off_machine: false, configured: false })).toBe(false);
    expect(isChoosableModel({ off_machine: false, configured: true })).toBe(true);
  });

  it("blocks a send when no model is named at all", () => {
    const nothing = readiness({
      state: "not_configured",
      ready: false,
      profile_id: "",
      model: "",
      reason_code: "model_not_configured",
    });
    expect(blocksSending(nothing)).toBe(true);
  });

  it("never blocks a ready model", () => {
    expect(blocksSending(readiness())).toBe(false);
    expect(isRevalidating(readiness())).toBe(false);
  });

  it("treats an absent readiness as nothing to block on", () => {
    // A surface that has not resolved a profile yet must not disable its own
    // composer on the strength of not knowing.
    expect(blocksSending(null)).toBe(false);
    expect(isRevalidating(null)).toBe(false);
  });
});

describe("background revalidation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetModels();
    setToken(null);
  });

  it("asks for nothing before the owner has a session", async () => {
    // The loop starts at mount, which is the lock screen. Reaching /api/models
    // there earns a 401 and a console error on every single load.
    const fetchMock = stubFetch({ "GET /api/models": { profiles: [] } });
    await revalidateSelectedModel();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // BUG-238 — the server re-checks a stale model when it admits a turn, so the
  // stored observation can become `ready` without the browser asking. The tick
  // used to return early when no check was due, leaving the composer saying
  // "Re-checking this model" long after the turn had finished.
  it("publishes what it read even when no check is due", async () => {
    const profile = {
      profile_id: "openai-hosted",
      provider: "openai",
      model: "gpt-4",
      configured: true,
      selected: true,
      ready: true,
      readiness_state: "ready",
      readiness_checked_at: new Date().toISOString(),
      readiness_expires_at: new Date(Date.now() + 300_000).toISOString(),
    };
    stubFetch({
      "GET /api/models": {
        profiles: [profile],
        chat_profiles: [profile],
        current_profile_id: "openai-hosted",
      },
    });

    setToken("test-token");
    expect(selectedModelReadiness()).toBeNull();
    await revalidateSelectedModel();

    expect(selectedModelReadiness()?.readiness_state).toBe("ready");
  });
});

describe("what the composer says when nothing is selected", () => {
  /**
   * Two different situations wore the same sentence, and the shared catalogue made
   * the difference visible: an instance with no provider connected has no model
   * to run, and an instance whose provider is connected has a catalogue full of
   * them and is missing only a choice. Telling the second owner to go and
   * connect a provider sends them to do something they have already done.
   */
  it("names the missing choice when the picker can reach models", () => {
    const view = readinessForSelection(null, 11);

    expect(view.summary).toBe("No model is chosen.");
    expect(view.remediation).toMatch(/model menu/i);
    expect(view.ready).toBe(false);
  });

  it("still names the missing provider when there is nothing to reach", () => {
    const view = readinessForSelection(null, 0);

    expect(view.summary).toBe("No model is set up.");
    expect(view.remediation).toMatch(/connect a provider/i);
  });

  it("blocks the turn either way — this is wording, not authority", () => {
    expect(blocksSending(readinessForSelection(null, 11))).toBe(true);
    expect(blocksSending(readinessForSelection(null, 0))).toBe(true);
  });
});

/**
 * A model reached through Search all models reads as "checked when you send".
 * For a local runtime that blocks, and the dialog's Check again said *ready* —
 * yet Send kept reopening the dialog, because nothing remembered the answer.
 */
describe("a pair the dialog just checked", () => {
  afterEach(() => resetModelSetup());

  const searched = {
    profile_id: "ollama-local-openai-compatible",
    provider: "ollama",
    model: "qwen3.5:9b",
    selected: false,
    ready: false,
    readiness_state: "not_configured",
    readiness_reason_code: "model_not_checked",
  } as unknown as ModelProfile;

  it("blocks before the check and sends after it", () => {
    expect(blocksSending(readinessForSelection(searched))).toBe(true);

    rememberCheckedReadiness(readiness({ model: "qwen3.5:9b", expires_at: "2999-01-01T00:00:00Z" }));

    const view = readinessForSelection(searched);
    expect(view.ready).toBe(true);
    expect(blocksSending(view)).toBe(false);
  });

  it("does not lend one model's check to another", () => {
    rememberCheckedReadiness(readiness({ model: "gemma4:12b", expires_at: "2999-01-01T00:00:00Z" }));
    expect(blocksSending(readinessForSelection(searched))).toBe(true);
  });

  it("ignores a check that has expired or failed", () => {
    rememberCheckedReadiness(readiness({ model: "qwen3.5:9b", expires_at: "2000-01-01T00:00:00Z" }));
    expect(blocksSending(readinessForSelection(searched))).toBe(true);
    rememberCheckedReadiness(
      readiness({ model: "qwen3.5:9b", ready: false, state: "runtime_stopped", expires_at: null }),
    );
    expect(blocksSending(readinessForSelection(searched))).toBe(true);
  });
});


/**
 * REM-MODEL-01 — onboarding, the overview and the composers answer
 * "could Raiker reach this profile right now" from one place.
 *
 * The first-run screen and the recommendation each used to answer it out of
 * `configured` and `provider_detected`, neither of which has ever meant
 * reachable: a provider whose key the last check rejected read as usable, so
 * the last screen of first-run called a mode ready and the composer behind it
 * could not send.
 */
describe("isReachableProfile", () => {
  it("refuses a connected account whose last check rejected the key", () => {
    expect(
      isReachableProfile({
        connection_configured: true,
        off_machine: true,
        readiness_state: "authentication_failed",
      }),
    ).toBe(false);
  });

  it("refuses a connected account that has run out of credit", () => {
    expect(
      isReachableProfile({
        connection_configured: true,
        off_machine: true,
        readiness_state: "quota_exhausted",
      }),
    ).toBe(false);
  });

  it("refuses a detected runtime whose last check found no model", () => {
    expect(
      isReachableProfile({ provider_detected: true, readiness_state: "model_missing" }),
    ).toBe(false);
  });

  it("accepts a connected account nothing has found fault with", () => {
    expect(
      isReachableProfile({
        connection_configured: true,
        off_machine: true,
        readiness_state: "ready",
      }),
    ).toBe(true);
  });

  it("accepts a runtime this machine is running", () => {
    expect(isReachableProfile({ provider_detected: true })).toBe(true);
  });

  it("accepts an aged-out observation, which is not a fault", () => {
    expect(
      isReachableProfile({ connection_configured: true, readiness_state: "stale" }),
    ).toBe(true);
  });

  it("refuses a hosted provider with no credential, however configured", () => {
    expect(isReachableProfile({ off_machine: true, configured: true })).toBe(false);
  });

  it("refuses a local profile that is neither configured nor detected", () => {
    expect(isReachableProfile({ provider_detected: false })).toBe(false);
  });
});
