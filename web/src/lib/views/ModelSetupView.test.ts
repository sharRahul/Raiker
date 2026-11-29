import { fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { allProfiles, resetModels } from "../models.svelte";
import { stubFetch } from "../test-helpers";
import ModelSetupView from "./ModelSetupView.svelte";
import { takeChatHandoff } from "../chatHandoff";

afterEach(() => {
  vi.unstubAllGlobals();
  resetModels();
});

const required = {
  owner_principal_id: "principal_owner",
  status: "required",
  stage: "model",
  selected_profile_id: null,
  selected_model: null,
  model_deferred: false,
  privacy_mode: null,
  privacy_acknowledged_at: null,
  backup_mode: "later",
  backup_target: null,
  backup_verified_at: null,
  background_service_enabled: false,
  created_at: null,
  updated_at: null,
};

/** The registry shape the matrix builds its rows from: one row per provider. */
function profile(partial: Record<string, unknown>) {
  return {
    profile_id: "p",
    provider: "ollama",
    model: "<model>",
    default_state: "enabled_runtime",
    local_only: true,
    requires_network: false,
    endpoint_kind: "loopback",
    requires_egress_policy: false,
    requires_budget_policy: false,
    runtime_gate: null,
    off_machine: false,
    selected: false,
    connection_configured: false,
    prompt_cache_ttl: null,
    ...partial,
  };
}

const REGISTRY = [
  profile({ profile_id: "raiker-local-llama-cpp", provider: "llama.cpp", model: "local-gguf" }),
  profile({ profile_id: "ollama-local", provider: "ollama" }),
  profile({ profile_id: "lm-studio-local", provider: "lm-studio" }),
  profile({
    profile_id: "anthropic-hosted",
    provider: "anthropic",
    local_only: false,
    requires_network: true,
    endpoint_kind: "remote_hosted",
    off_machine: true,
  }),
  profile({
    profile_id: "openrouter-policy-gated",
    provider: "openrouter",
    local_only: false,
    requires_network: true,
    endpoint_kind: "remote_hosted",
    off_machine: true,
  }),
  profile({
    profile_id: "chatgpt-codex-subscription",
    provider: "chatgpt-codex",
    local_only: false,
    requires_network: true,
    endpoint_kind: "remote_hosted",
    off_machine: true,
  }),
];

/** QUI-W03 — the providers open from "An account I have", as an owner opens them. */
async function openProviders() {
  await fireEvent.click(await screen.findByRole("button", { name: /An account I have/ }));
}

describe("first-run setup", () => {
  it("opens on Hello and saves the name Raiker will call the owner (QUI-W02)", async () => {
    // FIRST-02 — no Account stage after the account exists. QUI-W02 — the
    // stored `welcome` stage is the Hello step of the setup conversation.
    const fetchMock = stubFetch({
      "GET /api/setup": { ...required, stage: "welcome" },
      "PUT /api/setup": { ...required, status: "in_progress", stage: "model" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "GET /api/host/update": { installation: { distribution: "desktop", version: "1.0.0" } },
      "GET /api/settings": { settings: { "ui.theme": "dark" }, status: { username: "owner" }, revision: "r1" },
      "PUT /api/settings": { settings: {}, revision: "r2", merged_keys: [] },
    });
    render(ModelSetupView);

    expect(await screen.findByRole("heading", { name: /^Hi, I'm Raiker\./ })).toBeInTheDocument();
    const rail = screen.getByRole("list", { name: "Setup progress" });
    // RU-09 — four steps, however many screens each holds.
    await waitFor(() => expect(within(rail).getAllByRole("listitem")).toHaveLength(4));
    for (const step of ["Account", "Model", "This machine", "Posture"]) {
      expect(within(rail).getByText(step)).toBeInTheDocument();
    }
    for (const gone of ["Welcome", "Permissions", "Name", "Voice", "Check", "Backup", "Ready"]) {
      expect(within(rail).queryByText(gone)).not.toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Skip setup" })).toBeInTheDocument();
    const name = screen.getByLabelText("Your name");
    await waitFor(() => expect(name).toHaveValue("owner"));
    await fireEvent.input(name, { target: { value: "Rahul" } });
    await fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => {
      const put = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/api/settings") && init?.method === "PUT");
      expect(JSON.parse(String(put?.[1]?.body)).settings["account.display_name"]).toBe("Rahul");
    });
    // The answered step stays, as an exchange, above the next one.
    expect(await screen.findByRole("heading", { name: "Where should I think?" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Setup so far" })).getByText("Rahul")).toBeInTheDocument();
  });

  it("skips setup into a plain new chat (QUI-W06)", async () => {
    const fetchMock = stubFetch({
      "GET /api/setup": { ...required, stage: "welcome" },
      "PUT /api/setup": { ...required, status: "complete", stage: "finish", model_deferred: true },
      "GET /api/models": { profiles: [], chat_profiles: [] },
    });
    render(ModelSetupView);
    await fireEvent.click(await screen.findByRole("button", { name: "Skip setup" }));
    await waitFor(() => expect(window.location.hash).toBe("#/new-chat"));
    const put = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/api/setup") && init?.method === "PUT");
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({ status: "complete", model_deferred: true });
  });

  it("answers Where should I think with three cards (QUI-W03)", async () => {
    stubFetch({
      "GET /api/setup": required,
      "GET /api/models": { profiles: REGISTRY, chat_profiles: [] },
      "GET /api/model-library": { roots: [], models: [] },
    });
    render(ModelSetupView);
    await screen.findByRole("heading", { name: "Where should I think?" });
    for (const card of [/On this computer/, /An account I have/, /Decide later/]) {
      expect(screen.getByRole("button", { name: card })).toBeInTheDocument();
    }
    await fireEvent.click(screen.getByRole("button", { name: /An account I have/ }));
    // The providers open, each with its own secure key field; the cards go.
    await waitFor(() => expect(screen.queryByRole("button", { name: /An account I have/ })).toBeNull());
  });

  it("shows a stored account stage as the first stage rather than a blank one", async () => {
    stubFetch({
      "GET /api/setup": { ...required, stage: "account" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
    });
    render(ModelSetupView);

    // A retired stage opens on the first step, which is now Hello.
    expect(await screen.findByRole("heading", { name: /^Hi, I'm Raiker\./ })).toBeInTheDocument();
  });

  it("leads with the easiest working path and keeps the matrix on request", async () => {
    // FIRST-05 — a runtime installed here needs no account and no key.
    stubFetch({
      "GET /api/setup": required,
      "GET /api/models": {
        profiles: [profile({ profile_id: "ollama-local", provider: "ollama", provider_detected: true, configured: true })],
        chat_profiles: [],
      },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/ollama-local/provider-models": {
        profile_id: "ollama-local", provider: "ollama", status: "unavailable", reason_code: "x", models: [],
      },
    });
    render(ModelSetupView);

    expect(await screen.findByText("Recommended")).toBeInTheDocument();
    expect(screen.getByText(/Ollama is installed here/)).toBeInTheDocument();
    // The full matrix is one press away rather than the opening move (QUI-W03).
    expect(screen.getByRole("button", { name: /An account I have/ })).toBeInTheDocument();
  });

  // Found in the 2026-10-11 live round: a global model chosen on Models before
  // returning to setup left this step offering only "Decide later".
  it("counts a global model already chosen elsewhere as the choice", async () => {
    const fetchMock = stubFetch({
      "GET /api/setup": required,
      "PUT /api/setup": {
        ...required, status: "in_progress", selected_profile_id: "openrouter-policy-gated", selected_model: "openai/gpt-4o-mini",
      },
      "GET /api/models": {
        profiles: [],
        chat_profiles: [],
        current_profile_id: "openrouter-policy-gated",
        current_model: "openai/gpt-4o-mini",
      },
    });
    render(ModelSetupView);

    expect(await screen.findByRole("button", { name: "Continue" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Decide later" })).not.toBeInTheDocument();
    const put = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/api/setup") && init?.method === "PUT");
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({
      selected_profile_id: "openrouter-policy-gated", selected_model: "openai/gpt-4o-mini", model_deferred: false,
    });
  });

  it("opens the providers when the recommendation asks for a model", async () => {
    stubFetch({
      "GET /api/setup": required,
      "GET /api/models": {
        profiles: [
          profile({
            profile_id: "openrouter-policy-gated", provider: "openrouter", local_only: false,
            requires_network: true, endpoint_kind: "remote_hosted", off_machine: true,
            connection_configured: true, configured: true,
          }),
        ],
        chat_profiles: [],
      },
      "GET /api/model-library": { roots: [], models: [] },
      // BUG-332 — asked once before it is recommended as connected.
      "GET /api/models/openrouter-policy-gated/provider-models": {
        status: "available", models: ["openai/gpt-4o-mini"], reason_code: null,
      },
    });
    render(ModelSetupView);

    expect(await screen.findByText(/OpenRouter is connected/)).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Choose a model" }));
    expect(screen.queryByRole("button", { name: "Other options" })).not.toBeInTheDocument();
    // BUG-344 — one press: that provider's picker opens, not a second button.
    const picker = await screen.findByRole("dialog", { name: "OpenRouter models" });
    expect(within(picker).getAllByRole("button", { name: /^Use / })).toHaveLength(1);
    // 2026-11-16 regular use — which models suit numbers and code, before the choice.
    expect(screen.getByText(/For sums, tables and code, choose a larger model/)).toBeInTheDocument();
  });

  it("does not call a stored key that lists nothing connected (BUG-332)", async () => {
    stubFetch({
      "GET /api/setup": required,
      "GET /api/models": {
        profiles: [
          profile({
            profile_id: "anthropic-hosted", provider: "anthropic", local_only: false,
            requires_network: true, endpoint_kind: "remote_hosted", off_machine: true,
            connection_configured: true, configured: true,
          }),
        ],
        chat_profiles: [],
      },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/anthropic-hosted/provider-models": {
        status: "unavailable", models: [], reason_code: "provider_workspace_required",
      },
    });
    render(ModelSetupView);

    expect(await screen.findByText("Anthropic needs its workspace ID")).toBeInTheDocument();
    expect(screen.queryByText(/Anthropic is connected/)).toBeNull();
    expect(screen.getByRole("button", { name: "Add the workspace ID" })).toBeInTheDocument();
  });

  it("lets model setup be deferred", async () => {
    const fetchMock = stubFetch({
      "GET /api/setup": required,
      "PUT /api/setup": { ...required, status: "in_progress", stage: "privacy", model_deferred: true },
      "GET /api/models": { profiles: [], chat_profiles: [] },
    });
    render(ModelSetupView);

    expect(
      await screen.findByRole("heading", { name: "Where should I think?" }),
    ).toBeInTheDocument();
    // FIRST-06 — the Models page is deeper configuration, not the way out of an
    // incomplete flow.
    expect(screen.getByRole("link", { name: "Advanced setup" })).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: /Decide later/ }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) =>
      String(url).endsWith("/api/setup") && init?.method === "PUT",
    )).toBe(true));
  });

  it("gives every provider its own row, detecting the local ones on open", async () => {
    // The old stage listed only profiles that already had a concrete model, so a
    // fresh install read "No model connection yet" and sent the owner elsewhere.
    stubFetch({
      "GET /api/setup": required,
      "GET /api/models": { profiles: REGISTRY, chat_profiles: [] },
      "GET /api/model-library": { roots: [{ path: "D:\\Models" }], models: [] },
      "GET /api/models/ollama-local/provider-models": {
        profile_id: "ollama-local",
        provider: "ollama",
        status: "available",
        reason_code: null,
        models: ["gemma4:31b-cloud", "qwen3:8b"],
      },
      "GET /api/models/lm-studio-local/provider-models": {
        profile_id: "lm-studio-local",
        provider: "lm-studio",
        status: "unavailable",
        reason_code: "provider_unreachable",
        models: [],
      },
    });
    render(ModelSetupView);
    await openProviders();

    // One row each, and the local runtimes are asked without being clicked.
    expect(await screen.findByText("Local GGUF")).toBeInTheDocument();
    for (const label of ["Ollama", "LM Studio", "Anthropic", "OpenRouter"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    // BUG-264 — the row no longer carries a `<select>` of the catalogue. It
    // reports what the runtime answered and opens the picker, which is the one
    // place a model is chosen and the only one with a search.
    const ollama = await screen.findByRole("group", { name: "Ollama" });
    expect(await within(ollama).findByText(/2 models from Ollama/)).toBeInTheDocument();
    expect(within(ollama).getByRole("button", { name: "Choose a model" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Ollama model")).not.toBeInTheDocument();
    // A runtime that is not running says so rather than offering a guess.
    expect(await screen.findByText(/LM Studio is not running on this device/)).toBeInTheDocument();
    // A key-based provider has an input until a key is stored, and no picker.
    expect(screen.getByLabelText("Anthropic API key")).toBeInTheDocument();
    expect(screen.queryByLabelText("Anthropic model")).not.toBeInTheDocument();
  });

  it("stores a key, then lists that provider's own models and pins one", async () => {
    const fetchMock = stubFetch({
      "GET /api/setup": required,
      "PUT /api/setup": { ...required, status: "in_progress", selected_model: "claude-opus-4-5" },
      "GET /api/models": { profiles: REGISTRY, chat_profiles: [] },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/ollama-local/provider-models": {
        profile_id: "ollama-local", provider: "ollama", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/lm-studio-local/provider-models": {
        profile_id: "lm-studio-local", provider: "lm-studio", status: "unavailable", reason_code: "x", models: [],
      },
      "PUT /api/models/anthropic-hosted/connection": { ok: true, connection_configured: true },
      "GET /api/models/anthropic-hosted/provider-models": {
        profile_id: "anthropic-hosted",
        provider: "anthropic",
        status: "available",
        reason_code: null,
        models: ["claude-opus-4-5", "claude-haiku-4-5-20251001"],
      },
      "PUT /api/model-selection": { ok: true, profile_id: "anthropic-hosted", model: "claude-opus-4-5" },
      "POST /api/model-readiness/check": { profile_id: "anthropic-hosted", model: "claude-opus-4-5", state: "ready", ready: true },
    });
    render(ModelSetupView);
    await openProviders();

    const row = await screen.findByRole("group", { name: "Anthropic" });
    await fireEvent.input(within(row).getByLabelText("Anthropic API key"), {
      target: { value: "sk-ant-test" },
    });
    await fireEvent.click(within(row).getByRole("button", { name: "Save and list models" }));

    expect(await screen.findByText(/Anthropic answered with 2 models/)).toBeInTheDocument();
    // The key's value never comes back — the row can only say one is stored.
    expect(screen.queryByLabelText("Anthropic API key")).not.toBeInTheDocument();

    // BUG-264 — choosing happens in the picker, which is also where the search
    // is. The catalogue is the provider's own answer; no model name is invented.
    await fireEvent.click(within(row).getByRole("button", { name: "Choose a model" }));
    const dialog = await screen.findByRole("dialog", { name: "Anthropic models" });
    expect(
      [...dialog.querySelectorAll(".name")].map((name) => name.textContent),
    ).toEqual(["Opus 4.5", "Haiku 4.5"]);

    await fireEvent.click(within(dialog).getAllByRole("button", { name: /^Use / })[0]);
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith("/api/model-selection") && init?.method === "PUT",
        ),
      ).toBe(true),
    );
    expect(await screen.findByText(/Opus 4.5 is selected/)).toBeInTheDocument();
    // The choice is the owner's own act, so its first check is taken with it.
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith("/api/model-readiness/check") && init?.method === "POST",
        ),
      ).toBe(true),
    );
    // …and the composer's shared store holds what setup now knows, so Ready →
    // Chat opens on the chosen, checked model rather than the earlier default.
    await waitFor(() => expect(allProfiles().length).toBeGreaterThan(0));
  });

  // BUG-274 — an identity-linked key authenticates and then acts inside one
  // workspace. First run is where an owner most often meets that refusal, and
  // it used to answer with a bare reason code and no way forward.
  it("raises the workspace field on the row the provider asked it of", async () => {
    const fetchMock = stubFetch({
      "GET /api/setup": required,
      "GET /api/models": { profiles: REGISTRY, chat_profiles: [] },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/ollama-local/provider-models": {
        profile_id: "ollama-local", provider: "ollama", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/lm-studio-local/provider-models": {
        profile_id: "lm-studio-local", provider: "lm-studio", status: "unavailable", reason_code: "x", models: [],
      },
      "PUT /api/models/anthropic-hosted/connection": { ok: true, connection_configured: true },
      "GET /api/models/anthropic-hosted/provider-models": {
        profile_id: "anthropic-hosted",
        provider: "anthropic",
        status: "unavailable",
        reason_code: "provider_workspace_required:http_400",
        models: [],
      },
    });
    render(ModelSetupView);
    await openProviders();

    const row = await screen.findByRole("group", { name: "Anthropic" });
    // Not offered up front: a box asking for a "workspace ID" on first run is a
    // question most owners cannot answer.
    expect(within(row).queryByLabelText("Anthropic workspace ID")).toBeNull();

    await fireEvent.input(within(row).getByLabelText("Anthropic API key"), {
      target: { value: "sk-ant-test" },
    });
    await fireEvent.click(within(row).getByRole("button", { name: "Save and list models" }));

    // The refusal is a repair, in words, not a reason code.
    expect(await within(row).findByText(/identity-linked/i)).toBeInTheDocument();
    const field = await within(row).findByLabelText("Anthropic workspace ID");
    await fireEvent.input(field, { target: { value: "wrkspc_01" } });
    await fireEvent.click(within(row).getByRole("button", { name: "Add workspace" }));

    // Sent on its own, so it merges into the connection rather than replacing
    // the key that was just stored.
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/models/anthropic-hosted/connection",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({
            endpoint: null,
            api_key: null,
            admin_api_key: null,
            workspace_id: "wrkspc_01",
            label: null,
            backup_api_keys: null,
          }),
        }),
      ),
    );
  });

  it("signs in to the ChatGPT subscription without asking for an API key", async () => {
    vi.stubGlobal("open", vi.fn());
    const fetchMock = stubFetch({
      "GET /api/setup": required,
      "GET /api/models": { profiles: REGISTRY, chat_profiles: [] },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/ollama-local/provider-models": {
        profile_id: "ollama-local", provider: "ollama", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/lm-studio-local/provider-models": {
        profile_id: "lm-studio-local", provider: "lm-studio", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/chatgpt-codex/status": { connection_status: "signed_out", plan_type: null },
      "POST /api/models/chatgpt-codex/login": { ok: true, connection_status: "login_pending", method: "browser", url: "https://auth.openai.com/oauth/authorize", user_code: null },
    });
    render(ModelSetupView);
    await openProviders();

    const row = await screen.findByRole("group", { name: "ChatGPT subscription" });
    expect(within(row).queryByLabelText(/API key/i)).not.toBeInTheDocument();
    await fireEvent.click(within(row).getByRole("button", { name: "Sign in with ChatGPT" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/models/chatgpt-codex/login",
        expect.objectContaining({ method: "POST" }),
      ),
    );
    expect(await within(row).findByText(/Finish signing in to ChatGPT/)).toBeInTheDocument();
  });

  it("names the connected plan and still offers a way to change accounts", async () => {
    // The row used to replace every account control with a model picker as soon
    // as Codex reported a session, so an owner holding both a Plus and a Pro
    // subscription had no way to move Raiker from one to the other.
    stubFetch({
      "GET /api/setup": required,
      "GET /api/models": { profiles: REGISTRY, chat_profiles: [] },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/ollama-local/provider-models": {
        profile_id: "ollama-local", provider: "ollama", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/lm-studio-local/provider-models": {
        profile_id: "lm-studio-local", provider: "lm-studio", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/chatgpt-codex/status": { connection_status: "connected", plan_type: "pro" },
      "GET /api/models/chatgpt-codex-subscription/provider-models": {
        profile_id: "chatgpt-codex-subscription", provider: "chatgpt-codex",
        status: "available", reason_code: null, models: ["gpt-5.6"],
      },
    });
    render(ModelSetupView);
    await openProviders();

    const row = await screen.findByRole("group", { name: "ChatGPT subscription" });
    expect(await within(row).findByText("Pro connected")).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Switch account" })).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(within(row).queryByLabelText(/API key/i)).not.toBeInTheDocument();
  });

  it("says Codex is missing rather than blaming the status read", async () => {
    stubFetch({
      "GET /api/setup": required,
      "GET /api/models": { profiles: REGISTRY, chat_profiles: [] },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/ollama-local/provider-models": {
        profile_id: "ollama-local", provider: "ollama", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/lm-studio-local/provider-models": {
        profile_id: "lm-studio-local", provider: "lm-studio", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/chatgpt-codex/status": { connection_status: "codex_missing", plan_type: null },
    });
    render(ModelSetupView);
    await openProviders();

    const row = await screen.findByRole("group", { name: "ChatGPT subscription" });
    expect(await within(row).findByText("Codex is not installed on this device.")).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Sign in with ChatGPT" })).toBeInTheDocument();
  });

  it("puts a filter over a catalogue too long to scroll", async () => {
    // OpenRouter really does serve 413 models. A native select of that length is
    // technically honest and practically unusable, and the first-run wizard is the
    // worst place to make someone scroll one.
    const many = Array.from({ length: 40 }, (_, index) => `vendor/model-${index}-instruct`);
    stubFetch({
      "GET /api/setup": required,
      "GET /api/models": { profiles: REGISTRY, chat_profiles: [] },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/ollama-local/provider-models": {
        profile_id: "ollama-local", provider: "ollama", status: "unavailable", reason_code: "x", models: [],
      },
      "GET /api/models/lm-studio-local/provider-models": {
        profile_id: "lm-studio-local", provider: "lm-studio", status: "unavailable", reason_code: "x", models: [],
      },
      "PUT /api/models/openrouter-policy-gated/connection": { ok: true, connection_configured: true },
      "GET /api/models/openrouter-policy-gated/provider-models": {
        profile_id: "openrouter-policy-gated",
        provider: "openrouter",
        status: "available",
        reason_code: null,
        models: many,
      },
    });
    render(ModelSetupView);
    await openProviders();

    const row = await screen.findByRole("group", { name: "OpenRouter" });
    await fireEvent.input(within(row).getByLabelText("OpenRouter API key"), {
      target: { value: "sk-or-test" },
    });
    await fireEvent.click(within(row).getByRole("button", { name: "Save and list models" }));

    // BUG-260/BUG-264 — the search is inside the picker, over the whole
    // catalogue, instead of a filter field wedged beside a dropdown.
    await fireEvent.click(await within(row).findByRole("button", { name: "Choose a model" }));
    const dialog = await screen.findByRole("dialog", { name: "OpenRouter models" });
    const search = within(dialog).getByLabelText("Search models");
    expect(dialog.querySelectorAll(".name")).toHaveLength(40);

    await fireEvent.input(search, { target: { value: "model-7-" } });
    await waitFor(() => expect(dialog.querySelectorAll(".name")).toHaveLength(1));
    expect(dialog).toHaveTextContent("Model 7 Instruct");

    // A search that matches nothing says so rather than showing an empty list.
    await fireEvent.input(search, { target: { value: "nothing-like-this" } });
    await waitFor(() => expect(dialog).toHaveTextContent(/No model matches/));
  });

  it("states where model requests go and offers no unenforced Local only", async () => {
    // FIRST-07 — not a second Permissions. BUG-345 — *Local only* was a promise
    // nothing kept, so the owner removed it; Continue records `balanced`.
    const calls = stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "privacy" },
      "PUT /api/setup": { ...required, status: "in_progress", stage: "permissions", privacy_mode: "balanced" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
    });
    render(ModelSetupView);

    // QUI-W04 — how Raiker will ask, and where data goes; no connection requests.
    expect(await screen.findByRole("heading", { name: "Here is how I'll work for you." })).toBeInTheDocument();
    expect(screen.getByText(/I'll ask before I send, delete, pay or share anything/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Permissions" })).toHaveAttribute("href", "#/capabilities");
    // RU-09 — the posture choice; Ask first is chosen and changes nothing.
    expect(screen.getByRole("radio", { name: /Ask first/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Work in the sandbox/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Connect/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Local only/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Nothing reaches a provider you have not set up/)).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => {
      const put = calls.mock.calls.find(
        ([url, init]) => String(url).endsWith("/api/setup") && (init as RequestInit | undefined)?.method === "PUT",
      );
      expect(put && JSON.parse(String((put[1] as RequestInit).body)).privacy_mode).toBe("balanced");
    });
  });

  it("ends on the first task, kept in Chats as Getting started (QUI-W05)", async () => {
    const fetchMock = stubFetch({
      "GET /api/setup": {
        ...required,
        status: "in_progress",
        stage: "finish",
        privacy_mode: "balanced",
        selected_model: "claude-sonnet-4",
        selected_profile_id: "p",
      },
      "PUT /api/setup": { ...required, status: "complete", stage: "finish" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
    });
    render(ModelSetupView);

    expect(await screen.findByRole("heading", { name: "You're set. What should we do first?" })).toBeInTheDocument();
    const starters = screen.getByRole("list", { name: "Ways to start" });
    expect(within(starters).getAllByRole("listitem")).toHaveLength(4);
    // Still offered, and still real: nothing claims a backup until one verifies.
    expect(screen.getByRole("button", { name: "Set up backup" })).toBeInTheDocument();
    expect(screen.queryByText("Model requests")).not.toBeInTheDocument();

    await fireEvent.click(within(starters).getByRole("button", { name: "Plan my week" }));
    const box = screen.getByLabelText("What should we do first?");
    expect((box as HTMLTextAreaElement).value).not.toBe("");
    await fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(window.location.hash).toBe("#/new-chat"));
    expect(takeChatHandoff()).toMatchObject({ title: "Getting started" });
    const put = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/api/setup") && init?.method === "PUT");
    expect(JSON.parse(String(put?.[1]?.body)).status).toBe("complete");
  });

  /*
   * REM-LAUNCH-01 — the last stage may not claim a readiness it has not got.
   */
  it("says setup is saved, not set, when the model was deferred", async () => {
    stubFetch({
      "GET /api/setup": {
        ...required,
        status: "in_progress",
        stage: "finish",
        model_deferred: true,
        privacy_mode: "balanced",
      },
      "GET /api/models": { profiles: [], chat_profiles: [] },
    });
    render(ModelSetupView);

    expect(await screen.findByRole("heading", { name: /^Setup is saved\./ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /You're set/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Choose a model" })).toHaveAttribute("href", "#/models?tab=add");
    // Exploration is still permitted: the composer and starters stay usable.
    expect(screen.getByLabelText("What should we do first?")).toBeEnabled();
  });

  it("never calls a deferred backup protected", async () => {
    stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "finish" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
    });
    render(ModelSetupView);

    await fireEvent.click(await screen.findByRole("button", { name: "Set up backup" }));
    expect(screen.getByLabelText(/Backup folder/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Create and verify backup" }),
    ).toBeInTheDocument();
  });
});

const check = (id: string, state: string, extra: Record<string, unknown> = {}) => ({
  id,
  label: id,
  state,
  detail: `${id} detail`,
  remedy: "",
  mandatory: true,
  data: {},
  ...extra,
});

describe("DIST-05 — a desktop installation was checked while it installed", () => {
  const desktopUpdate = { installation: { distribution: "desktop", version: "1.0.0" } };

  it("asks only name, model, voice, posture and start, with no device or installation stage", async () => {
    const fetchMock = stubFetch({
      "GET /api/setup": { ...required, stage: "model" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "GET /api/host/update": desktopUpdate,
      "PUT /api/setup": { ...required, status: "in_progress", stage: "privacy", model_deferred: true },
    });
    render(ModelSetupView);

    expect(await screen.findByRole("heading", { name: "Where should I think?" })).toBeInTheDocument();
    const rail = screen.getByRole("list", { name: "Setup progress" });
    await waitFor(() => expect(within(rail).queryByText("This device")).toBeNull());
    expect(within(rail).queryByText("Check")).toBeNull();
    // Voice keeps This machine on the rail even when the installer checked the device.
    expect(within(rail).getAllByRole("listitem")).toHaveLength(4);

    await fireEvent.click(screen.getByRole("button", { name: /Decide later/ }));
    const put = fetchMock.mock.calls.find(([url, init]) => String(url).includes("/api/setup") && init?.method === "PUT");
    expect(JSON.parse(String(put?.[1]?.body)).stage).toBe("voice");
  });

  it("opens a stored device stage on the step after it rather than a check that already ran", async () => {
    stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "system" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "GET /api/host/update": desktopUpdate,
    });
    render(ModelSetupView);
    // Voice spec §6.1 — the stage after This device is now the optional voice step.
    expect(await screen.findByRole("heading", { name: /listen and answer aloud/ })).toBeInTheDocument();
  });
});

describe("DIST-05/06 — this device, permissions and the installation check", () => {
  it("says what this device can run, measured locally, without requiring a GPU", async () => {
    stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "system" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "GET /api/setup/system": {
        checks: [
          check("os", "pass", { label: "Operating system", detail: "Ubuntu 24.04" }),
          check("gpu", "info", { label: "Graphics acceleration", detail: "No dedicated GPU driver found", mandatory: false,
            remedy: "Optional. Hosted providers and small local models need no GPU." }),
        ],
        blocking: [],
        ready: true,
        recommended_local_model: { parameters: "3B–8B", download: "about 2–5 GB", note: "Small local models run." },
        locations: { data: "/home/o/.local/share/raiker", models: "/m", backups: "/b" },
      },
    });
    render(ModelSetupView);

    expect(await screen.findByRole("heading", { name: "What this computer can run" })).toBeInTheDocument();
    const checks = await screen.findByRole("list", { name: "Device checks" });
    expect(within(checks).getByText("Ubuntu 24.04")).toBeInTheDocument();
    // The state is said in words, not colour alone, and a missing GPU is a note.
    expect(within(checks).getByText("Note")).toBeInTheDocument();
    expect(within(checks).getByText(/need no GPU/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing is downloaded unless you choose a model/)).toBeInTheDocument();
    expect(screen.getByText("/home/o/.local/share/raiker")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("names a blocking requirement instead of hiding it", async () => {
    stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "system" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "GET /api/setup/system": {
        checks: [check("memory", "fail", { label: "Memory", detail: "2.0 GB", remedy: "Raiker needs at least 4 GB of memory." })],
        blocking: ["memory"],
        ready: false,
        recommended_local_model: { parameters: "1B–3B", download: "about 1–2 GB", note: "Limited." },
        locations: { data: "/d", models: "/m", backups: "/b" },
      },
    });
    render(ModelSetupView);

    expect(await screen.findByText("Raiker needs at least 4 GB of memory.")).toBeInTheDocument();
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/does not meet a requirement/);
  });

  it("opens a stored permissions stage on the stage after it (Quiet UI)", async () => {
    // Permissions was a read-only copy of the Permissions page; it is not a
    // setup stage any more, and nothing in setup writes a permission.
    const fetchMock = stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "permissions" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "POST /api/setup/verify": { checks: [], failed: [], ready: true },
    });
    render(ModelSetupView);

    // RU-09 — the Check now comes before Posture, so a row stored after
    // Posture opens on Start.
    expect(await screen.findByRole("heading", { name: /You're set|Setup is saved/ })).toBeInTheDocument();
    const writes = fetchMock.mock.calls.filter(([url, init]) =>
      String(url).includes("capabilit") && (init?.method ?? "GET").toUpperCase() !== "GET",
    );
    expect(writes).toHaveLength(0);
  });

  it("checks every mandatory part and makes one request to the chosen model", async () => {
    const fetchMock = stubFetch({
      "GET /api/setup": {
        ...required, status: "in_progress", stage: "verify",
        selected_profile_id: "ollama-local", selected_model: "llama3.2:3b",
      },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "POST /api/setup/verify": {
        checks: [check("database", "pass", { label: "Encrypted database", detail: "Opened and read" })],
        failed: [],
        ok: true,
      },
      "POST /api/model-readiness/check": {
        profile_id: "ollama-local", model: "llama3.2:3b", state: "ready", ready: true,
        summary: "The model answered.", remediation: "", reason_code: "", evidence: {},
        owner_principal_id: "o", endpoint_fingerprint: "f", checked_at: null, expires_at: null,
      },
    });
    render(ModelSetupView);

    expect(await screen.findByRole("heading", { name: "Checking your installation" })).toBeInTheDocument();
    expect(await screen.findByText("Opened and read")).toBeInTheDocument();
    expect(await screen.findByText("The model answered.")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/api/model-readiness/check"))).toBe(true);
    expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
  });

  it("says when a required part failed and still lets the owner continue", async () => {
    stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "verify", model_deferred: true },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "POST /api/setup/verify": {
        checks: [check("web", "fail", { label: "Application window content", detail: "The interface files are missing", remedy: "Reinstall Raiker." })],
        failed: ["web"],
        ok: false,
      },
    });
    render(ModelSetupView);

    expect(await screen.findByText("Reinstall Raiker.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Diagnostics" })).toHaveAttribute("href", "#/diagnostics");
    expect(screen.getByRole("button", { name: "Continue anyway" })).toBeEnabled();
  });
});

describe("BUG-331 — the model step does not wait on every provider", () => {
  it("shows the step from setup at once and the providers when they answer", async () => {
    let answerModels: (value: unknown) => void = () => {};
    const models = new Promise((resolve) => (answerModels = resolve));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        if (url.includes("/api/setup")) return { ok: true, status: 200, json: async () => required } as Response;
        if (url.includes("/api/models")) {
          await models;
          return {
            ok: true,
            status: 200,
            json: async () => ({ profiles: REGISTRY, current_profile_id: null, current_model: null }),
          } as Response;
        }
        return { ok: true, status: 200, json: async () => ({}) } as Response;
      }),
    );
    render(ModelSetupView);
    expect(await screen.findByRole("heading", { name: "Where should I think?" })).toBeInTheDocument();
    expect(screen.getByText(/Looking for the providers and runtimes/)).toBeInTheDocument();
    expect(screen.queryByText("Preparing your setup…")).toBeNull();
    answerModels(null);
    await waitFor(() => expect(screen.queryByText(/Looking for the providers and runtimes/)).toBeNull());
  });
});


// 2026-11-15 — owner report: with OpenAI, Anthropic and OpenRouter connected
// and their models listed, the only action at the foot of the Model step was
// "Decide later", so nothing said a default still had to be chosen. Provider
// answers are mocked: no key, no network, no charge.
describe("the Model step with connected providers", () => {
  const hosted = (profile_id: string, provider: string) =>
    profile({
      profile_id, provider, local_only: false, requires_network: true,
      endpoint_kind: "remote_hosted", off_machine: true, connection_configured: true, configured: true,
    });
  const CONNECTED = [
    hosted("openai-hosted", "openai"),
    hosted("anthropic-hosted", "anthropic"),
    hosted("openrouter-policy-gated", "openrouter"),
  ];
  const listed = (profile_id: string, provider: string, models: string[]) => ({
    profile_id, provider, status: "available", reason_code: null, models,
  });

  /** The setup route echoes what was saved, as the server does. */
  function stubSetup(extra: Record<string, unknown> = {}, initial: Record<string, unknown> = required) {
    const routed = stubFetch({
      "GET /api/setup": initial,
      "GET /api/models": { profiles: CONNECTED, chat_profiles: [], current_profile_id: null, current_model: null },
      "GET /api/model-library": { roots: [], models: [] },
      "GET /api/models/openai-hosted/provider-models": listed("openai-hosted", "openai", ["gpt-4o-mini", "gpt-4.1"]),
      "GET /api/models/anthropic-hosted/provider-models": listed("anthropic-hosted", "anthropic", ["claude-haiku-4-5-20251001"]),
      "GET /api/models/openrouter-policy-gated/provider-models": listed("openrouter-policy-gated", "openrouter", ["openai/gpt-4o-mini"]),
      "PUT /api/model-selection": { ok: true },
      "POST /api/model-readiness/check": { state: "ready", ready: true },
      ...extra,
    });
    const saved: Record<string, unknown>[] = [];
    const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.split("?")[0].endsWith("/api/setup") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body));
        saved.push(body);
        return { ok: true, status: 200, json: async () => ({ ...required, ...body }) } as Response;
      }
      return (routed as unknown as typeof fetch)(input, init);
    });
    vi.stubGlobal("fetch", mock);
    return saved;
  }

  it("says a default must be chosen, holds Continue, then saves it and moves to Privacy", async () => {
    const saved = stubSetup();
    render(ModelSetupView);
    await openProviders();
    for (const name of ["OpenAI", "Anthropic", "OpenRouter"]) {
      await within(await screen.findByRole("group", { name })).findByRole("button", { name: "Choose a model" });
    }

    // Before a choice: the way forward is named, Continue is there and waits.
    expect(await screen.findByText("Choose a default model to continue")).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Continue" });
    expect(next).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Decide later" })).not.toBeInTheDocument();

    // Choose Haiku 4.5 from Anthropic's own list.
    const anthropic = screen.getByRole("group", { name: "Anthropic" });
    await fireEvent.click(within(anthropic).getByRole("button", { name: "Choose a model" }));
    const dialog = await screen.findByRole("dialog", { name: "Anthropic models" });
    await fireEvent.click(within(dialog).getAllByRole("button", { name: /^Use / })[0]);
    expect(await screen.findByText(/Haiku 4.5 is selected/)).toBeInTheDocument();

    // After a choice: Continue is enabled, the hint has gone, and pressing it
    // saves the default and opens This machine (RU-09).
    await waitFor(() => expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled());
    expect(screen.queryByText("Choose a default model to continue")).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(saved.at(-1)).toMatchObject({
      stage: "system",
      selected_profile_id: "anthropic-hosted",
      selected_model: "claude-haiku-4-5-20251001",
      model_deferred: false,
    }));
    // This machine is the step on screen now; it replaces the providers.
    expect(await screen.findByRole("heading", { name: "What this computer can run" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Anthropic" })).not.toBeInTheDocument();
  });

  it("enables Continue at once when a default is already selected", async () => {
    const saved = stubSetup({}, {
      ...required,
      status: "in_progress",
      selected_profile_id: "openai-hosted",
      selected_model: "gpt-4o-mini",
    });
    render(ModelSetupView);
    expect(await screen.findByText(/is selected/)).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Continue" });
    expect(next).toBeEnabled();
    expect(screen.queryByText("Choose a default model to continue")).not.toBeInTheDocument();
    await fireEvent.click(next);
    await waitFor(() => expect(saved.at(-1)).toMatchObject({
      stage: "system", selected_profile_id: "openai-hosted", selected_model: "gpt-4o-mini", model_deferred: false,
    }));
  });

  it("keeps Decide later when no connected provider has a model to choose", async () => {
    const unavailable = (profile_id: string, provider: string) => ({
      profile_id, provider, status: "unavailable", reason_code: "provider_unreachable", models: [],
    });
    stubSetup({
      "GET /api/models/openai-hosted/provider-models": unavailable("openai-hosted", "openai"),
      "GET /api/models/anthropic-hosted/provider-models": unavailable("anthropic-hosted", "anthropic"),
      "GET /api/models/openrouter-policy-gated/provider-models": unavailable("openrouter-policy-gated", "openrouter"),
    });
    render(ModelSetupView);
    await openProviders();
    expect(await screen.findByRole("button", { name: "Decide later" })).toBeEnabled();
    expect(screen.queryByText("Choose a default model to continue")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue" })).not.toBeInTheDocument();
  });

  it("applies a posture chosen in first run through the mode routes (RU-09)", async () => {
    const calls = stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "privacy" },
      "PUT /api/setup": { ...required, status: "in_progress", stage: "permissions", privacy_mode: "balanced" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "PUT /api/settings/composer-approval-mode": { approval_mode: "manual" },
      "GET /api/capability-gates": [{ capability: "git_push_execution", decision_mode: "ask" }, { capability: "web_fetch", decision_mode: "ask" }],
      "POST /api/capability-modes/git_push_execution/deny": { capability: "git_push_execution", decision_mode: "deny" },
    });
    render(ModelSetupView);
    await fireEvent.click(await screen.findByRole("radio", { name: /Read-only/ }));
    await fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() =>
      expect(calls.mock.calls.some(([url]) => String(url).includes("/api/capability-modes/git_push_execution/deny"))).toBe(true),
    );
    expect(calls.mock.calls.some(([url]) => String(url).includes("/api/capability-modes/web_fetch"))).toBe(false);
  });

  it("selects the sandbox default only with measured enforcement", async () => {
    stubFetch({
      "GET /api/setup": { ...required, status: "in_progress", stage: "privacy" },
      "GET /api/models": { profiles: [], chat_profiles: [] },
      "GET /api/command-sandbox": { enforced: true, applies: false, native_ready: true },
      "GET /api/settings/composer-approval-mode": { approval_mode: "sandbox" },
    });
    render(ModelSetupView);
    await waitFor(() => expect(screen.getByRole("radio", { name: /Work in the sandbox/ })).toBeChecked());
    await fireEvent.click(screen.getByRole("radio", { name: /Ask first/ }));
    expect(screen.getByRole("radio", { name: /Ask first/ })).toBeChecked();
  });
});
