// Regression coverage for the streamed transcript: events and the final
// response must actually re-render (Svelte 5 signals track the $state-proxied
// turn, so mutations must go through it — this suite caught the raw-object
// mutation bug where the UI stayed on "Working…" after the stream finished).
import { fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentResponse, StreamEvent } from "../apiTypes";
import { stubFetch, openComposerAttach, chooseComposerTool } from "../test-helpers";
import { resetModels } from "../models.svelte";
import { resetModelSetup, setupDialog } from "../modelReadiness.svelte";
import { handOffToChat } from "../chatHandoff";
import { resetWorkProject, setWorkProject, workProject } from "../workProject.svelte";
import type { ProjectsList } from "../apiTypes";
import { ApiError } from "../api";
import * as desktopNotices from "../desktopNotice";

const streamPromptMock = vi.hoisted(() => vi.fn());
vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return { ...actual, streamPrompt: streamPromptMock };
});

import ChatView from "./ChatView.svelte";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  streamPromptMock.mockReset();
  resetModels();
  resetModelSetup();
  resetWorkProject();
});

const DEFAULT_READY_PROFILE = {
  profile_id: "test-ready", provider: "ollama", model: "test-model",
  selected: true, configured: true, ready: true, readiness_state: "ready",
};

const MODELS_ROUTE = {
  "GET /api/models": {
    profiles: [DEFAULT_READY_PROFILE],
    chat_profiles: [DEFAULT_READY_PROFILE],
    current_profile_id: null,
    current_model: null,
    advisor_profile_id: null,
    advisor_model_gate_state: "enabled_runtime",
    hosted_model_gate_state: "enabled_runtime",
    private_network_model_gate_state: "enabled_runtime",
    remote_profile_count: 0,
    fallback_sequence: [],
    no_silent_hosted_fallback: true,
  },
};

function finalResponse(message: string): AgentResponse {
  return {
    request_id: "req_1",
    session_id: "sess_1",
    turn_id: "turn_1",
    status: "completed",
    message,
    events_path: null,
    checkpoint_path: null,
    client: { type: "web_ui", name: "raiker-web", version: "0" },
    approval: null,
    last_event_id: "evt_1",
    schema_version: "1.0",
  } as unknown as AgentResponse;
}

describe("ChatView streaming transcript", () => {
  it("does not adopt or read a session named only by a refused preflight response", async () => {
    const announce = vi.spyOn(desktopNotices, "announceResponseReady");
    const fetchMock = stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      onEvent({
        kind: "final", text: "", event_type: "", payload: {}, session_id: null,
        response: { ...finalResponse("Invalid prompt: the attachment is missing."), session_id: "sess_invalid", status: "failed" },
      } as StreamEvent);
    });
    render(ChatView);
    await fireEvent.input(screen.getByRole("textbox", { name: /prompt/i }), { target: { value: "Read it" } });
    await fireEvent.click(screen.getByRole("button", { name: /^send$/i }));
    await screen.findByText(/Invalid prompt: the attachment is missing/);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/sessions/sess_invalid"))).toHaveLength(0);
    expect(announce).not.toHaveBeenCalled();
  });

  it("preserves the prompt and opens model setup from Send when the selected model is unready", async () => {
    stubFetch({
      "GET /api/models": { ...(MODELS_ROUTE["GET /api/models"] as Record<string, unknown>), profiles: [{ profile_id: "ollama", provider: "ollama", model: "qwen", selected: true, configured: true, ready: false, readiness_state: "runtime_stopped", readiness_summary: "Ollama is not reachable.", readiness_reason_code: "local_runtime_unreachable", readiness_remediation: "Start Ollama, then check again." }], chat_profiles: [{ profile_id: "ollama", provider: "ollama", model: "qwen", selected: true, configured: true, ready: false, readiness_state: "runtime_stopped", readiness_summary: "Ollama is not reachable.", readiness_reason_code: "local_runtime_unreachable", readiness_remediation: "Start Ollama, then check again." }] },
    });
    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "keep this prompt" } });
    await waitFor(() => expect(screen.getByText("Ollama is not reachable.")).toBeInTheDocument());
    // QUI-Q04 — Send is never a dead button: it opens the dialog that fixes
    // the model, and nothing is sent.
    await fireEvent.click(screen.getByRole("button", { name: /^send$/i }));
    expect(setupDialog.open).toBe(true);
    expect(box).toHaveValue("keep this prompt");
    expect(streamPromptMock).not.toHaveBeenCalled();
  });
  // Chat and Build used to share one global default, so choosing a small local
  // model for conversation also moved coding work onto it. Each surface now
  // starts on the model it was last set to.
  it("starts on the model Chat was last set to, not the global default", async () => {
    const second = {
      profile_id: "anthropic-hosted", provider: "anthropic", model: "claude-haiku-4-5",
      selected: false, configured: true, ready: true, readiness_state: "ready",
    };
    stubFetch({
      "GET /api/models": {
        ...(MODELS_ROUTE["GET /api/models"] as Record<string, unknown>),
        profiles: [DEFAULT_READY_PROFILE, second],
        chat_profiles: [DEFAULT_READY_PROFILE, second],
      },
      "GET /api/surface-models": {
        surfaces: { chat: { profile_id: "anthropic-hosted", model: "claude-haiku-4-5" } },
      },
    });

    render(ChatView);

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Model for this turn:/ }),
      ).toHaveTextContent("Haiku 4.5"),
    );
  });

  it("remembers the model picked in Chat as the Chat default", async () => {
    const second = {
      profile_id: "anthropic-hosted", provider: "anthropic", model: "claude-haiku-4-5",
      selected: false, configured: true, ready: true, readiness_state: "ready",
    };
    const mock = stubFetch({
      "GET /api/models": {
        ...(MODELS_ROUTE["GET /api/models"] as Record<string, unknown>),
        profiles: [DEFAULT_READY_PROFILE, second],
        chat_profiles: [DEFAULT_READY_PROFILE, second],
      },
      "GET /api/surface-models": { surfaces: {} },
      "PUT /api/surface-models": { ok: true },
    });
    render(ChatView);

    await fireEvent.click(
      await screen.findByRole("button", { name: /Model for this turn:/ }),
    );
    await fireEvent.click(await screen.findByRole("menuitemradio", { name: /Haiku 4.5/ }));

    await waitFor(() => {
      const put = mock.mock.calls.find(
        ([, init]) => (init?.method ?? "GET").toUpperCase() === "PUT",
      );
      expect(put).toBeTruthy();
      expect(JSON.parse(String(put?.[1]?.body))).toEqual({
        surface: "chat",
        profile_id: "anthropic-hosted",
        model: "claude-haiku-4-5",
      });
    });
  });

  it("greets without a name until the account says what to call the owner", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/settings": { status: { display_name: "Asha", username: "asha" }, settings: {} },
    });
    render(ChatView);
    // Never a placeholder name in the moment before the account read lands.
    expect(screen.queryByText(/work on, there\?/)).not.toBeInTheDocument();
    expect(await screen.findByText("What would you like to work on, Asha?")).toBeInTheDocument();
  });

  it("asks without a name when the account read fails", async () => {
    stubFetch(MODELS_ROUTE);
    render(ChatView);
    expect(await screen.findByText("What would you like to work on?")).toBeInTheDocument();
  });

  it("copies a response without offering transcript exports", async () => {
    stubFetch(MODELS_ROUTE);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("**Done**") } as StreamEvent);
      },
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "Make it so" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await fireEvent.click(await screen.findByRole("button", { name: "Copy response" }));
    expect(writeText).toHaveBeenCalledWith("**Done**");
    expect(await screen.findByText("Response copied.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Export as Markdown" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Print / Save as PDF" })).not.toBeInTheDocument();
  });

  it("opens a file generated by the completed turn in the right-hand inspector", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/sessions/sess_1/attachments": {
        session_id: "sess_1",
        files: [{
          attachment_id: "att_generated",
          turn_id: "turn_1",
          kind: "document",
          filename: "draft.md",
          media_type: "text/markdown",
          byte_size: 17,
          previewable: true,
        }],
      },
      "GET /api/sessions/sess_1/attachments/att_generated/preview": {
        attachment_id: "att_generated",
        session_id: "sess_1",
        filename: "draft.md",
        media_type: "text/markdown",
        kind: "markdown",
        byte_size: 17,
        text: "# Generated draft",
        rows: [],
        truncated: false,
        pdf_url: null,
        image_url: null,
        unavailable_reason: null,
      },
    });
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Created it.") } as StreamEvent);
      },
    );

    render(ChatView);
    await fireEvent.input(screen.getByRole("textbox", { name: /prompt/i }), { target: { value: "Create a draft" } });
    await fireEvent.keyDown(screen.getByRole("textbox", { name: /prompt/i }), { key: "Enter" });

    await fireEvent.click(await screen.findByRole("button", { name: /draft\.md/i }));
    expect(await screen.findByRole("complementary", { name: /file preview/i })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Generated draft" })).toBeInTheDocument();
  });

  // A copy button that silently does nothing is worse than none: an insecure
  // origin or a denied permission has to be said out loud.
  it("says so when the browser blocks the clipboard", async () => {
    stubFetch(MODELS_ROUTE);
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Answer") } as StreamEvent);
      },
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "Make it so" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await fireEvent.click(await screen.findByRole("button", { name: "Copy response" }));
    expect(await screen.findByText(/browser blocked clipboard access/i)).toBeInTheDocument();
  });

  it("renders streamed lifecycle events and settles on the final response", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "lifecycle",
          text: "",
          event_type: "intent_classified",
          payload: { intent: "chat" },
          response: null,
        } as StreamEvent);
        onEvent({
          kind: "text_delta",
          text: "READY",
          event_type: "",
          payload: {},
          response: null,
        } as StreamEvent);
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse("READY"),
        } as StreamEvent);
      },
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "hi" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    // The final message must render and the working indicator must clear —
    // the stream resolved, so nothing may stay stuck on "Working".
    await waitFor(() => {
      expect(screen.getByText("READY")).toBeInTheDocument();
    });
    expect(screen.queryByText(/working/i)).not.toBeInTheDocument();
    expect(streamPromptMock).toHaveBeenCalledOnce();
  });

  it("keeps model runtime metadata out of the conversation", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "lifecycle",
          text: "",
          event_type: "model_request_completed",
          payload: { provider: "anthropic", usage: { cache_read_tokens: 128, cache_hit: 1 } },
          response: null,
        } as StreamEvent);
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse("DONE"),
        } as StreamEvent);
      },
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "hi" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => expect(screen.getByText("DONE")).toBeInTheDocument());
    expect(screen.queryByText(/cache hit|128 tok|completed/i)).not.toBeInTheDocument();
  });

  it("lists only configured models and sends the selected profile without a model override", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/models": {
        ...(MODELS_ROUTE["GET /api/models"] as Record<string, unknown>),
        profiles: [
          {
            profile_id: "ollama-local-openai-compatible",
            provider: "ollama",
            model: "qwen2.5",
            default_state: "disabled",
            local_only: true,
            requires_network: false,
            endpoint_kind: "local",
            requires_egress_policy: false,
            requires_budget_policy: false,
            runtime_gate: null,
            off_machine: false,
            selected: false,
            prompt_cache_ttl: null,
            context_window_tokens: 131072,
            configured: true,
            ready: true,
            readiness_state: "ready",
          },
        ],
        chat_profiles: [
          {
            profile_id: "ollama-local-openai-compatible",
            provider: "ollama",
            model: "qwen2.5",
            default_state: "disabled",
            local_only: true,
            requires_network: false,
            endpoint_kind: "local",
            requires_egress_policy: false,
            requires_budget_policy: false,
            runtime_gate: null,
            off_machine: false,
            selected: false,
            prompt_cache_ttl: null,
            context_window_tokens: 131072,
            configured: true,
            ready: true,
            readiness_state: "ready",
          },
        ],
      },
    });
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse("OK"),
        } as StreamEvent);
      },
    );

    render(ChatView);
    // Wait for the model picker to load, then select the Ollama profile
    // through the picker menu (the hidden select mirror is gone).
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Model for this turn/ })).toBeInTheDocument(),
    );
    await fireEvent.click(screen.getByRole("button", { name: /Model for this turn/ }));
    const modelChoice = await screen.findByRole("menuitemradio", { name: /qwen/i });
    await fireEvent.click(modelChoice);

    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "hi" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledOnce());
    const body = streamPromptMock.mock.calls[0][0] as Record<string, unknown>;
    expect(body.model_profile).toBe("ollama-local-openai-compatible");
    expect(body.model).toBe("qwen2.5");
  });

  it("names the persisted selection in the configured model dropdown", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/models": {
        ...(MODELS_ROUTE["GET /api/models"] as Record<string, unknown>),
        profiles: [
          {
            profile_id: "ollama-local-openai-compatible",
            provider: "ollama",
            model: "gemma4:31b-cloud",
            default_state: "disabled",
            local_only: true,
            requires_network: false,
            endpoint_kind: "local",
            requires_egress_policy: false,
            requires_budget_policy: false,
            runtime_gate: null,
            off_machine: false,
            selected: true,
            prompt_cache_ttl: null,
            context_window_tokens: 131072,
            configured: true,
            ready: true,
            readiness_state: "ready",
          },
        ],
        chat_profiles: [
          {
            profile_id: "ollama-local-openai-compatible",
            provider: "ollama",
            model: "gemma4:31b-cloud",
            default_state: "disabled",
            local_only: true,
            requires_network: false,
            endpoint_kind: "local",
            requires_egress_policy: false,
            requires_budget_policy: false,
            runtime_gate: null,
            off_machine: false,
            selected: true,
            prompt_cache_ttl: null,
            context_window_tokens: 131072,
            configured: true,
            ready: true,
            readiness_state: "ready",
          },
        ],
      },
    });

    render(ChatView);
    const picker = await screen.findByRole("button", { name: "Model for this turn: Gemma 4:31B Cloud" });
    // The default option must name the actual persisted selection, not just
    // say "Selected model" — the user has to see what will serve the turn.
    expect(picker).toHaveTextContent("Gemma 4:31B Cloud");
    expect(picker).not.toHaveTextContent("Ollama");
    await fireEvent.click(picker);
    // Trigger, provider header, and model row all identify Ollama.
    expect(screen.getAllByRole("img", { name: "Ollama logo" })).toHaveLength(3);
  });

  it("attaches workspace paths and sends them with the prompt", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse("OK"),
        } as StreamEvent);
      },
    );

    render(ChatView);
    // The "+" button reveals the attachment path input.
    await openComposerAttach();
    const attach = screen.getByLabelText("Attachment path") as HTMLInputElement;
    await fireEvent.input(attach, { target: { value: "docs/architecture/HANDOFF.md" } });
    await fireEvent.click(screen.getByText("Attach"));
    // The card names the file and, underneath, where in the workspace it is —
    // both on one line each, ellipsised, so adding files never rewraps the
    // composer under the text being typed.
    expect(screen.getByText("HANDOFF.md")).toBeInTheDocument();
    expect(screen.getByText("docs/architecture/HANDOFF.md")).toBeInTheDocument();

    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "summarize the attachment" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledOnce());
    const body = streamPromptMock.mock.calls[0][0] as Record<string, unknown>;
    expect(body.attachments).toEqual([{ type: "path", path: "docs/architecture/HANDOFF.md" }]);
    // The sent turn shows the attachment chip; the composer input is cleared.
    expect((screen.getByLabelText("Attachment path") as HTMLInputElement).value).toBe("");
    expect(screen.getByText("HANDOFF.md").closest(".message-bubble-user")).toBeNull();
  });

  it("uploads an image and sends it as an image attachment reference", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "POST /api/attachments": {
        ok: true,
        attachment_id: "att_1",
        kind: "image",
        filename: "shot.png",
        media_type: "image/png",
        byte_size: 68,
        sha256: "abc",
      },
    });
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse("OK"),
        } as StreamEvent);
      },
    );

    render(ChatView);
    await openComposerAttach();
    const fileInput = screen.getByLabelText("Upload image") as HTMLInputElement;
    const file = new File([new Uint8Array([137, 80, 78, 71])], "shot.png", {
      type: "image/png",
    });
    await fireEvent.change(fileInput, { target: { files: [file] } });

    // The upload resolves and the chip shows the file name.
    // The finished chip, not the uploading one: it carries a remove control.
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove attachment shot.png" })).toBeInTheDocument());

    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "what is in this image?" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledOnce());
    const body = streamPromptMock.mock.calls[0][0] as Record<string, unknown>;
    expect(body.attachments).toEqual([{ type: "image", attachment_id: "att_1" }]);
  });

  it("rejects a non-image file client-side with an honest error", async () => {
    stubFetch(MODELS_ROUTE);
    render(ChatView);
    await openComposerAttach();
    const fileInput = screen.getByLabelText("Upload image") as HTMLInputElement;
    const file = new File(["#!/bin/sh"], "evil.sh", { type: "text/x-shellscript" });
    await fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() =>
      expect(screen.getByText(/only png, jpeg, webp, or gif/i)).toBeInTheDocument(),
    );
    expect(screen.queryByText("evil.sh")).not.toBeInTheDocument();
  });

  it("uploads a document and sends it as a document attachment reference", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "POST /api/attachments": {
        ok: true,
        attachment_id: "att_doc",
        kind: "document",
        filename: "notes.txt",
        media_type: "text/plain",
        byte_size: 42,
        sha256: "abc",
      },
    });
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse("OK"),
        } as StreamEvent);
      },
    );

    render(ChatView);
    await openComposerAttach();
    const fileInput = screen.getByLabelText("Upload document") as HTMLInputElement;
    const file = new File(["hello raiker"], "notes.txt", { type: "text/plain" });
    await fireEvent.change(fileInput, { target: { files: [file] } });

    // The finished chip, not the uploading one: it carries a remove control.
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove attachment notes.txt" })).toBeInTheDocument());

    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "summarize this document" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledOnce());
    const body = streamPromptMock.mock.calls[0][0] as Record<string, unknown>;
    expect(body.attachments).toEqual([{ type: "document", attachment_id: "att_doc" }]);
  });

  it("rejects an unsupported document type client-side with an honest error", async () => {
    stubFetch(MODELS_ROUTE);
    render(ChatView);
    await openComposerAttach();
    const fileInput = screen.getByLabelText("Upload document") as HTMLInputElement;
    const file = new File(["binary"], "archive.zip", { type: "application/zip" });
    await fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() =>
      expect(
        screen.getByText(/only plain-text, markdown, csv, json, pdf, word .* or excel/i),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText("archive.zip")).not.toBeInTheDocument();
  });

  // BUG-285 — honest means "says what is known". A dropped connection is a
  // dropped connection; it is not evidence that the local runtime is
  // unreachable, and saying so sent owners to check a service that was running.
  it("says the connection ended, rather than blaming the local runtime", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockRejectedValue(new Error("connection refused"));

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "hi" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByText(/connection to Raiker ended/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/could not reach the local runtime/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/working/i)).not.toBeInTheDocument();
  });

  it("reports the refusal the runtime named rather than its status number", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockRejectedValue(
      new ApiError(422, "build_requires_project", "Stream failed: 422"),
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "hi" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByText(/build_requires_project/)).toBeInTheDocument();
    });
    expect(screen.getByText(/Build works inside a project/)).toBeInTheDocument();
  });

  /**
   * BUG-306 — Retry re-sends the prompt, so a turn that already wrote a file or
   * ran a command will do it again. Raiker cannot know whether that is safe.
   */
  it("asks before repeating a turn that already had an effect", async () => {
    const asked: string[] = [];
    vi.stubGlobal("confirm", (question: string) => {
      asked.push(question);
      return false;
    });
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/sessions/sess_effect": {
        session: {
          session_id: "sess_effect",
          title: "Prior chat",
          status: "open",
          created_at: "2026-09-20T10:00:00Z",
          updated_at: "2026-09-20T10:00:10Z",
          turn_count: 1,
        },
        turns: [
          {
            turn_id: "turn_1",
            session_id: "sess_effect",
            turn_type: "prompt",
            status: "completed",
            prompt_text: "tidy the notes",
            created_at: "2026-09-20T10:00:00Z",
            completed_at: "2026-09-20T10:00:10Z",
            summary: "Done.",
            tool_rows: [
              {
                action_id: "act_1",
                tool_name: "write_file",
                family: "file-write",
                label: "Write file",
                action: "notes.md",
                status: "success",
              },
            ],
          },
        ],
      },
    });

    render(ChatView, { props: { sessionId: "sess_effect" } });
    await waitFor(() => expect(screen.getByText("Done.")).toBeInTheDocument());
    await fireEvent.click(screen.getByRole("button", { name: "Send this message again" }));

    expect(asked[0]).toContain("Write file — notes.md");
    // Declined, so nothing was re-sent.
    expect(streamPromptMock).not.toHaveBeenCalled();
  });

  // DEC-22 step 3 — a Retry names the turn it asks again, and a reopened
  // conversation says which turn a retry was of.
  it("sends a retry linked to its source turn and shows the link on reload", async () => {
    vi.stubGlobal("confirm", () => true);
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/sessions/sess_retry": {
        session: {
          session_id: "sess_retry",
          title: "Prior chat",
          status: "open",
          created_at: "2026-10-11T10:00:00Z",
          updated_at: "2026-10-11T10:00:10Z",
          turn_count: 2,
        },
        turns: [
          {
            turn_id: "turn_1",
            session_id: "sess_retry",
            turn_type: "prompt",
            status: "completed",
            prompt_text: "summarise the log",
            created_at: "2026-10-11T10:00:00Z",
            completed_at: "2026-10-11T10:00:10Z",
            summary: "First answer.",
            retry_of_turn_id: null,
          },
          {
            turn_id: "turn_2",
            session_id: "sess_retry",
            turn_type: "prompt",
            status: "completed",
            prompt_text: "summarise the log",
            created_at: "2026-10-11T10:01:00Z",
            completed_at: "2026-10-11T10:01:10Z",
            summary: "Second answer.",
            retry_of_turn_id: "turn_1",
          },
        ],
      },
    });

    render(ChatView, { props: { sessionId: "sess_retry" } });
    await waitFor(() => expect(screen.getByText("Second answer.")).toBeInTheDocument());
    expect(screen.getAllByText(/that turn is kept as it was/)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "an earlier turn" })).toBeInTheDocument();

    await fireEvent.click(screen.getAllByRole("button", { name: "Send this message again" })[0]);
    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({
      text: "summarise the log",
      session_id: "sess_retry",
      retry_of_turn_id: "turn_1",
    });
  });

  // QUI-C08 — scrolling up to read stops the transcript following the answer,
  // and Jump to latest brings it back.
  it("offers Jump to latest once the owner scrolls away from the bottom", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (event: StreamEvent) => void) => {
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Answered.") });
    });
    const { container } = render(ChatView);
    const box = await screen.findByRole("textbox", { name: /prompt/i });
    await waitFor(() => expect(screen.getByRole("button", { name: /Model for this turn/ })).toBeInTheDocument());
    await fireEvent.input(box, { target: { value: "hi" } });
    await fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("Answered.");
    expect(screen.queryByRole("button", { name: "Jump to latest" })).toBeNull();

    const thread = container.querySelector(".thread") as HTMLElement;
    Object.defineProperty(thread, "scrollHeight", { configurable: true, value: 2000 });
    Object.defineProperty(thread, "clientHeight", { configurable: true, value: 400 });
    thread.scrollTop = 200;
    await fireEvent.scroll(thread);
    const jump = await screen.findByRole("button", { name: "Jump to latest" });

    thread.scrollTop = 1600;
    await fireEvent.click(jump);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Jump to latest" })).toBeNull());
  });

  // QUI-C01 — the conversation's title is in the header and renames in place.
  it("shows the conversation title and renames it", async () => {
    const fetchMock = stubFetch({
      ...MODELS_ROUTE,
      "GET /api/sessions/sess_title": {
        session: { session_id: "sess_title", title: "Trip plan" },
        turns: [
          { turn_id: "turn_1", status: "completed", prompt_text: "Plan a trip", created_at: "2026-10-11T10:00:00Z", completed_at: "2026-10-11T10:00:10Z", summary: "Here is a plan." },
        ],
        parked_approvals: [],
      },
      "PUT /api/sessions/sess_title/rename": { ok: true, session_id: "sess_title", title: "Lisbon trip" },
    });
    render(ChatView, { props: { sessionId: "sess_title" } });

    expect(await screen.findByRole("heading", { name: "Trip plan" })).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Rename conversation" }));
    const input = screen.getByRole("textbox", { name: "Conversation title" });
    await fireEvent.input(input, { target: { value: "Lisbon trip" } });
    await fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByRole("heading", { name: "Lisbon trip" })).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/api/sessions/sess_title/rename"));
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ title: "Lisbon trip" });
  });

  // QUI-C03 — a turn that used tools says how it ended, in one line.
  it("says how a turn that used tools ended", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (event: StreamEvent) => void) => {
      const tool = (status: string, action: string) => ({
        kind: "tool", text: "", event_type: "", response: null,
        payload: { tool_name: "read_file", action_id: action, label: "Read file", action, status },
      }) as unknown as StreamEvent;
      onEvent(tool("success", "notes.txt"));
      onEvent(tool("refused", "secrets.txt"));
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Read what I could.") });
    });
    render(ChatView);
    const box = await screen.findByRole("textbox", { name: /prompt/i });
    await waitFor(() => expect(screen.getByRole("button", { name: /Model for this turn/ })).toBeInTheDocument());
    await fireEvent.input(box, { target: { value: "Read my notes" } });
    await fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("Read what I could.");
    expect(screen.getByText("Partially completed")).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 steps did not go through/)).toBeInTheDocument();
  });

  // QUI-C10 — an empty conversation offers four starters; a question fills the
  // composer and never sends on its own.
  it("offers four starters on an empty conversation", async () => {
    stubFetch(MODELS_ROUTE);
    render(ChatView);
    const starters = await screen.findByRole("list", { name: "Ways to start" });
    expect(within(starters).getAllByRole("listitem")).toHaveLength(4);
    expect(within(starters).getByRole("link", { name: "Fix a bug in a repository" })).toHaveAttribute("href", "#/build");
    await fireEvent.click(within(starters).getByRole("button", { name: "Summarise a document" }));
    expect(screen.getByRole("textbox", { name: /prompt/i })).toHaveValue(
      "Summarise the document I attach in five bullet points.",
    );
    expect(streamPromptMock).not.toHaveBeenCalled();
  });

  // QUI-H01 — Home's composer hands its message to Chat. A Chat that mounts
  // after the hand-off sends it once; a mounted one sends it as a new chat.
  it("sends a message handed over from Home, once, in a new conversation", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (event: StreamEvent) => void) => {
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Planned.") });
    });
    handOffToChat("Plan my week");
    render(ChatView);
    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledTimes(1));
    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({ text: "Plan my week" });
    expect(await screen.findByText("Planned.")).toBeInTheDocument();

    // Mounted now: the next hand-off starts a fresh conversation rather than
    // continuing the one on screen.
    handOffToChat("Draft a reply to Anna");
    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledTimes(2));
    const second = streamPromptMock.mock.calls[1][0] as Record<string, unknown>;
    expect(second).toMatchObject({ text: "Draft a reply to Anna" });
    expect(second.session_id ?? null).toBeNull();
    expect(screen.queryByText("Plan my week")).toBeNull();
  });

  it("sends the files attached on Home with the handed-over message", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (event: StreamEvent) => void) => {
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Read it.") });
    });
    handOffToChat("Summarise this", [{ kind: "path", label: "plan.md", detail: "notes/plan.md", path: "notes/plan.md" }]);
    render(ChatView);
    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledTimes(1));
    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({
      text: "Summarise this",
      attachments: [{ type: "path", path: "notes/plan.md" }],
    });
  });

  // Found live in RT-QUI-03: a hand-off judged before Chat read the model it
  // was last set to opened "Set up a model" for a model that was ready.
  it("sends a handed-over message on the model Chat was last set to, without a setup dialog", async () => {
    const remembered = {
      profile_id: "anthropic-hosted", provider: "anthropic", model: "claude-haiku-4-5",
      selected: false, configured: true, ready: true, readiness_state: "ready",
    };
    stubFetch({
      "GET /api/models": {
        ...(MODELS_ROUTE["GET /api/models"] as Record<string, unknown>),
        profiles: [{ ...DEFAULT_READY_PROFILE, selected: false, ready: false, readiness_state: "not_configured", model: "<model>" }, remembered],
        chat_profiles: [remembered],
      },
      "GET /api/surface-models": { surfaces: { chat: { profile_id: "anthropic-hosted", model: "claude-haiku-4-5" } } },
    });
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (event: StreamEvent) => void) => {
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Done.") });
    });
    handOffToChat("Say done");
    render(ChatView);
    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledTimes(1));
    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({ text: "Say done", model_profile: "anthropic-hosted" });
    expect(setupDialog.open).toBe(false);
  });

  it("shows a route-level loading state while persisted history is fetched", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<never>(() => {})));
    render(ChatView, { props: { sessionId: "sess_hist" } });
    const statuses = await screen.findAllByRole("status");
    expect(statuses.some((el) => /loading conversation/i.test(el.textContent ?? ""))).toBe(true);
  });

  it("hydrates persisted turns and keeps their session when the route id clears", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/sessions/sess_hist": {
        session: {
          session_id: "sess_hist",
          title: "Prior chat",
          status: "open",
          created_at: "2026-07-10T00:00:00Z",
          updated_at: "2026-07-10T00:01:00Z",
          turn_count: 2,
        },
        turns: [
          {
            turn_id: "turn_1",
            session_id: "sess_hist",
            turn_type: "prompt",
            status: "completed",
            prompt_text: "what is 2+2",
            created_at: "2026-07-10T00:00:00Z",
            completed_at: "2026-07-10T00:00:10Z",
            summary: "It is 4.",
          },
          {
            turn_id: "turn_2",
            session_id: "sess_hist",
            turn_type: "prompt",
            status: "completed",
            prompt_text: "thanks",
            created_at: "2026-07-10T00:00:20Z",
            completed_at: "2026-07-10T00:00:30Z",
            summary: "You're welcome.",
          },
        ],
      },
    });
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: { ...finalResponse("Sure."), session_id: "sess_hist" },
        } as StreamEvent);
      },
    );

    const { rerender } = render(ChatView, { props: { sessionId: "sess_hist" } });

    // Both the prior prompt and the restored agent answer must render — the
    // transcript is hydrated, not a blank composer.
    await waitFor(() => expect(screen.getByText("what is 2+2")).toBeInTheDocument());
    expect(screen.getByText("It is 4.")).toBeInTheDocument();
    expect(screen.getByText("thanks")).toBeInTheDocument();
    expect(screen.getByText("You're welcome.")).toBeInTheDocument();

    await rerender({ sessionId: null });

    // Continuing the conversation must reuse the same session id — a new
    // session must not be created merely to view history.
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "again" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalledOnce());
    const body = streamPromptMock.mock.calls[0][0] as Record<string, unknown>;
    expect(body.session_id).toBe("sess_hist");
  });

  // A Chat that had already shown a turn, then loaded the conversation's
  // history (the route gained the session id), numbered the next sent turn
  // with an id a restored turn held: a duplicate key that stopped the
  // transcript drawing and left Send dead until a reload.
  it("keeps sending after history loads into a Chat that already showed turns", async () => {
    const restored = (id: string, prompt: string, summary: string) => ({
      turn_id: id,
      session_id: "sess_dup",
      turn_type: "prompt",
      status: "completed",
      prompt_text: prompt,
      created_at: "2026-07-10T00:00:00Z",
      completed_at: "2026-07-10T00:00:10Z",
      summary,
    });
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/sessions/sess_dup": {
        session: { session_id: "sess_dup", title: "Weather", status: "open", turn_count: 2 },
        turns: [restored("turn_1", "first", "One."), restored("turn_2", "second", "Two.")],
      },
    });
    let answer = 0;
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        answer += 1;
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: { ...finalResponse(`Answer ${answer}.`), session_id: "sess_dup" },
        } as StreamEvent);
      },
    );
    const { rerender } = render(ChatView, { props: { sessionId: null } });
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "first" } });
    await fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("Answer 1.");

    await rerender({ sessionId: "sess_dup" });
    await screen.findByText("Two.");

    await fireEvent.input(box, { target: { value: "third" } });
    await fireEvent.keyDown(box, { key: "Enter" });
    expect(await screen.findByText("Answer 2.")).toBeInTheDocument();
    expect(screen.getByText("third")).toBeInTheDocument();
  });

  // Backlog #25 — a reopened transcript showed the answer and nothing about how
  // it was reached: the tool rows only ever existed on the stream the turn was
  // watched on. The server now rebuilds them from the durable record, in the
  // same payload shape a live event carries.
  it("rebuilds the turn's tool rows when the transcript is reopened", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/sessions/sess_tools": {
        session: {
          session_id: "sess_tools",
          title: "Prior chat",
          status: "open",
          created_at: "2026-07-10T00:00:00Z",
          updated_at: "2026-07-10T00:01:00Z",
          turn_count: 1,
        },
        turns: [
          {
            turn_id: "turn_1",
            session_id: "sess_tools",
            turn_type: "prompt",
            status: "completed",
            prompt_text: "what changed in the readme",
            created_at: "2026-07-10T00:00:00Z",
            completed_at: "2026-07-10T00:00:10Z",
            summary: "Two lines changed.",
            tool_rows: [
              {
                action_id: "act_1",
                tool_name: "read_file",
                family: "file",
                label: "Read file",
                action: "README.md",
                status: "success",
              },
            ],
          },
        ],
      },
    });

    render(ChatView, { props: { sessionId: "sess_tools" } });

    await waitFor(() => expect(screen.getByText("Two lines changed.")).toBeInTheDocument());
    // Scoped to the transcript's own list: REM-CHAT-01 added a collapsed
    // evidence inspector under the turn that pairs each call with its action
    // id, so the label is deliberately in two places — the reading order, and
    // the record behind it.
    const activity = within(screen.getByRole("list", { name: "What Raiker did in this turn" }));
    expect(activity.getByText("Read file")).toBeInTheDocument();
    expect(activity.getByText("README.md")).toBeInTheDocument();
  });

  it("shows an honest error when persisted history cannot be loaded", async () => {
    stubFetch(MODELS_ROUTE);
    render(ChatView, { props: { sessionId: "sess_missing" } });

    await waitFor(() =>
      expect(screen.getByText(/this conversation did not load/i)).toBeInTheDocument(),
    );
  });

  it("opens context details without changing or compacting the chat", async () => {
    stubFetch({
      ...MODELS_ROUTE,
      "GET /api/models": {
        ...(MODELS_ROUTE["GET /api/models"] as Record<string, unknown>),
        chat_profiles: [
          {
            profile_id: "configured-model",
            provider: "anthropic",
            model: "claude",
            default_state: "enabled",
            local_only: false,
            requires_network: true,
            endpoint_kind: "remote_hosted",
            requires_egress_policy: true,
            requires_budget_policy: false,
            runtime_gate: "hosted_model_runtime",
            off_machine: true,
            selected: true,
            prompt_cache_ttl: null,
            context_window_tokens: 1_000_000,
            configured: true,
            ready: true,
            readiness_state: "ready",
          },
        ],
      },
    });
    render(ChatView);
    await fireEvent.click(await screen.findByRole("button", { name: /^Context for this turn/ }));
    expect(screen.getByText("0 tokens in context")).toBeInTheDocument();
    expect(screen.getByText(/of [\d,]+ available/)).toBeInTheDocument();
    expect(screen.getByText(/[\d,]+ tokens remaining/)).toBeInTheDocument();
    expect(screen.queryByText(/context compacted/i)).not.toBeInTheDocument();
  });

  // BUG-207 slice A. The disclosure this used to open was labelled "See what
  // Raiker is thinking" and held three fixed sentences keyed off lifecycle event
  // type — not the model's reasoning, which is requested from the provider and
  // then dropped by the stream parser. What the test was really protecting is
  // the half that still matters and is asserted below: a lifecycle event's raw
  // text never reaches the transcript.
  it("shows one indicator before the first token, and never the raw lifecycle text", async () => {
    stubFetch(MODELS_ROUTE);
    let finishStream: (() => void) | undefined;
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "lifecycle",
          text: "internal intent payload",
          event_type: "intent_classified",
          payload: {},
          response: null,
        } as StreamEvent);
        await new Promise<void>((resolve) => {
          finishStream = resolve;
        });
      },
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "help me plan this" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    expect(await screen.findByText("Thinking…")).toBeInTheDocument();
    expect(screen.queryByText("internal intent payload")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Raiker's thinking")).not.toBeInTheDocument();
    expect(screen.queryByText("See what Raiker is thinking")).not.toBeInTheDocument();
    expect(screen.queryByText("Understanding what you need.")).not.toBeInTheDocument();

    finishStream?.();
  });

  it("uses conversation bubbles, with no status line once text is streaming", async () => {
    stubFetch(MODELS_ROUTE);
    let finishStream: (() => void) | undefined;
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "text_delta",
          text: "You're welcome — happy to help!",
          event_type: "",
          payload: {},
          response: null,
        } as StreamEvent);
        await new Promise<void>((resolve) => {
          finishStream = resolve;
        });
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse("You're welcome — happy to help!"),
        } as StreamEvent);
      },
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "thanks" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    // Streaming text is its own progress: the indicator ends at the first token
    // rather than narrating that words visibly appearing are being written.
    expect(await screen.findByText(/You're welcome/)).toBeInTheDocument();
    expect(screen.queryByText("Thinking…")).not.toBeInTheDocument();
    finishStream?.();

    // BUG-208 slice F — the emoji this asserted was appended to the *owner's*
    // message and computed from the prompt, so it could not be a reaction to
    // anything Raiker did. What remains is the pair of bubbles.
    expect(document.querySelector(".reaction")).toBeNull();
    expect(document.querySelector(".message-group-user .message-bubble-user")).not.toBeNull();
    expect(document.querySelector(".message-group-raiker .message-bubble-raiker")).not.toBeNull();
    expect(screen.queryByText(/governing this turn|cache hit|completed/i)).not.toBeInTheDocument();
  });

  // BUG-03 regression. The DOM audit taken against the running app recorded
  // `h1: 0, table: 0, pre: 0, code: 0, ul: 0` for a reply that was entirely
  // markdown; every heading, table and code block reached the user as literal
  // syntax. This asserts the same audit now comes back non-zero.
  it("renders a markdown answer as real elements, not literal syntax", async () => {
    stubFetch(MODELS_ROUTE);
    const markdown = [
      "# Quarterly Report",
      "",
      "- bullet one",
      "- bullet two",
      "",
      "| Metric | Value |",
      "| --- | --- |",
      "| Revenue | 42 |",
      "",
      "```python",
      "print('hi')",
      "```",
    ].join("\n");
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse(markdown),
        } as StreamEvent);
      },
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "write me a report" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    const transcript = await waitFor(() => {
      const el = document.querySelector(".message-bubble-raiker .markdown");
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });

    expect(transcript.querySelectorAll("h1")).toHaveLength(1);
    expect(transcript.querySelectorAll("table")).toHaveLength(1);
    expect(transcript.querySelectorAll("pre")).toHaveLength(1);
    expect(transcript.querySelectorAll("code")).toHaveLength(1);
    expect(transcript.querySelectorAll("ul")).toHaveLength(1);
    expect(transcript.querySelectorAll("li")).toHaveLength(2);
    expect(transcript.textContent).not.toContain("# Quarterly Report");
    expect(transcript.textContent).not.toContain("| Metric |");
    expect(screen.getByRole("heading", { name: "Quarterly Report" })).toBeInTheDocument();
  });

  it("never executes markup a model puts in its answer", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse('<img src=x onerror="window.__pwned = true"> and <script>window.__pwned = true</script>'),
        } as StreamEvent);
      },
    );

    render(ChatView);
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "hi" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    const transcript = await waitFor(() => {
      const el = document.querySelector(".message-bubble-raiker .markdown");
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(transcript.querySelector("img")).toBeNull();
    expect(transcript.querySelector("script")).toBeNull();
    expect(transcript.textContent).toContain("<script>");
    expect((window as unknown as Record<string, unknown>).__pwned).toBeUndefined();
  });
});

// ── BUG-07: attachment chips open a view-only file inspector ───────────────
// A chip used to be dead text. It is now a button, and clicking it opens a
// session-authorized preview beside the transcript. Nothing is fetched until
// the click, and the pane carries no upload, edit, or download control.

const SESSION_ROUTES = {
  ...MODELS_ROUTE,
  "GET /api/sessions/sess_1": {
    session: {
      session_id: "sess_1",
      title: "Manual test",
      status: "active",
      created_at: "2026-07-27T00:00:00Z",
      updated_at: "2026-07-27T00:00:00Z",
      turn_count: 1,
      pinned: false,
      tags: [],
      project_id: null,
      archived: false,
      archived_at: null,
    },
    turns: [
      {
        turn_id: "turn_1",
        session_id: "sess_1",
        turn_type: "chat",
        status: "completed",
        prompt_text: "what is in this file?",
        created_at: "2026-07-27T00:00:00Z",
        completed_at: "2026-07-27T00:00:01Z",
        summary: "It is a sample.",
      },
    ],
  },
  "GET /api/sessions/sess_1/attachments": {
    session_id: "sess_1",
    files: [
      {
        attachment_id: "att_1",
        turn_id: "turn_1",
        kind: "document",
        filename: "report.xlsx",
        media_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        byte_size: 4096,
        previewable: true,
      },
    ],
  },
};

const XLSX_PREVIEW = {
  attachment_id: "att_1",
  session_id: "sess_1",
  filename: "report.xlsx",
  media_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  kind: "table",
  byte_size: 4096,
  text: "",
  rows: [
    ["Quarterly report", "Owner"],
    ["Revenue", "42"],
  ],
  truncated: false,
  pdf_url: null,
  image_url: null,
  unavailable_reason: null,
};

const PREVIEW_ROUTE = "GET /api/sessions/sess_1/attachments/att_1/preview";

describe("ChatView file inspector", () => {
  it("restores attachment chips as buttons and opens the inspector on click", async () => {
    const fetchMock = stubFetch({ ...SESSION_ROUTES, [PREVIEW_ROUTE]: XLSX_PREVIEW });
    render(ChatView, { props: { sessionId: "sess_1" } });

    const chip = await screen.findByRole("button", { name: /report\.xlsx/i });
    // Metadata only so far: the file's contents are not fetched until asked for.
    expect(
      fetchMock.mock.calls.some((call) => String(call[0]).includes("/preview")),
    ).toBe(false);

    await fireEvent.click(chip);

    const pane = await screen.findByRole("complementary", { name: /file preview/i });
    expect(pane).toBeInTheDocument();
    expect(await screen.findByText("Quarterly report")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /close file preview/i })).toBeInTheDocument();
  });

  it("closes the inspector again", async () => {
    stubFetch({ ...SESSION_ROUTES, [PREVIEW_ROUTE]: XLSX_PREVIEW });
    render(ChatView, { props: { sessionId: "sess_1" } });
    await fireEvent.click(await screen.findByRole("button", { name: /report\.xlsx/i }));
    await screen.findByRole("complementary", { name: /file preview/i });
    await fireEvent.click(screen.getByRole("button", { name: /close file preview/i }));
    await waitFor(() =>
      expect(screen.queryByRole("complementary", { name: /file preview/i })).not.toBeInTheDocument(),
    );
  });

  it("says so when a file is no longer available in this conversation", async () => {
    // The preview route is unrouted, so the stub answers 404 — exactly what the
    // server returns for a file this session never carried.
    stubFetch(SESSION_ROUTES);
    render(ChatView, { props: { sessionId: "sess_1" } });
    await fireEvent.click(await screen.findByRole("button", { name: /report\.xlsx/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/no longer available/i);
  });

  it("fetches PDF bytes with the session token and hands the viewer a blob URL", async () => {
    const createObjectURL = vi.fn(() => "blob:preview");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    stubFetch({
      ...SESSION_ROUTES,
      "GET /api/sessions/sess_1/attachments": {
        session_id: "sess_1",
        files: [
          {
            attachment_id: "att_1",
            turn_id: "turn_1",
            kind: "document",
            filename: "doc.pdf",
            media_type: "application/pdf",
            byte_size: 2048,
            previewable: true,
          },
        ],
      },
      [PREVIEW_ROUTE]: {
        ...XLSX_PREVIEW,
        filename: "doc.pdf",
        media_type: "application/pdf",
        kind: "pdf",
        rows: [],
        pdf_url: "/api/sessions/sess_1/attachments/att_1/preview/pdf",
      },
      "GET /api/sessions/sess_1/attachments/att_1/preview/pdf": {},
    });

    render(ChatView, { props: { sessionId: "sess_1" } });
    await fireEvent.click(await screen.findByRole("button", { name: /doc\.pdf/i }));
    await screen.findByRole("complementary", { name: /file preview/i });
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(document.querySelector("object")?.getAttribute("data")).toBe("blob:preview"),
    );
    // Closing releases the blob rather than leaving the document in memory.
    await fireEvent.click(screen.getByRole("button", { name: /close file preview/i }));
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  });

  it("shows an attached image in the pane", async () => {
    const createObjectURL = vi.fn(() => "blob:shot");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    stubFetch({
      ...SESSION_ROUTES,
      "GET /api/sessions/sess_1/attachments": {
        session_id: "sess_1",
        files: [
          {
            attachment_id: "att_1",
            turn_id: "turn_1",
            kind: "image",
            filename: "shot.png",
            media_type: "image/png",
            byte_size: 1024,
            previewable: true,
          },
        ],
      },
      [PREVIEW_ROUTE]: {
        ...XLSX_PREVIEW,
        filename: "shot.png",
        media_type: "image/png",
        kind: "image",
        rows: [],
        image_url: "/api/sessions/sess_1/attachments/att_1/preview/image",
      },
      "GET /api/sessions/sess_1/attachments/att_1/preview/image": {},
    });

    render(ChatView, { props: { sessionId: "sess_1" } });
    await fireEvent.click(await screen.findByRole("button", { name: /shot\.png/i }));
    await screen.findByRole("complementary", { name: /file preview/i });
    const image = await screen.findByRole("img", { name: "shot.png" });
    await waitFor(() => expect(image).toHaveAttribute("src", "blob:shot"));
    // Every image on screen — the transcript thumbnail and the inspector's own
    // copy — rides an authorized fetch turned into a blob. Nothing ever points
    // a bare src at the API path, which could not carry the bearer token.
    expect(createObjectURL).toHaveBeenCalled();
    for (const rendered of document.querySelectorAll("img")) {
      expect(rendered.getAttribute("src")).not.toMatch(/^\/api\//);
    }
    await fireEvent.click(screen.getByRole("button", { name: /close file preview/i }));
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:shot");
  });

  it("leaves a workspace-path chip inert — there are no stored bytes to show", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: finalResponse("OK"),
        } as StreamEvent);
      },
    );
    render(ChatView);
    await openComposerAttach();
    const pathInput = screen.getByLabelText("Attachment path");
    await fireEvent.input(pathInput, { target: { value: "docs/notes.md" } });
    await fireEvent.click(screen.getByRole("button", { name: "Attach" }));
    const box = screen.getByRole("textbox", { name: /prompt/i });
    await fireEvent.input(box, { target: { value: "read it" } });
    await fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => expect(screen.getByText("OK")).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /notes\.md/i })).not.toBeInTheDocument();
    expect(screen.getByTitle("docs/notes.md")).toBeInTheDocument();
  });
});

describe("ChatView top strip (QUI-C01)", () => {
  const PROJECTS = {
    projects: [{ project_id: "proj_1", name: "Landing page", root_subpath: ".raiker/projects/landing-page", created_at: "2026-07-01T00:00:00Z", session_count: 0, selected: false }],
    active_project_id: null,
  } as ProjectsList;

  it("shows the project a chat is filed in as a chip that opens it, and nothing when unfiled", async () => {
    stubFetch(MODELS_ROUTE);
    setWorkProject("proj_1");
    const filed = render(ChatView, { props: { projects: PROJECTS } });
    const chip = await screen.findByRole("link", { name: "Landing page" });
    expect(chip).toHaveAttribute("href", "#/projects?project=proj_1");
    filed.unmount();
    resetWorkProject();
    render(ChatView, { props: { projects: PROJECTS } });
    expect(screen.queryByRole("link", { name: "Landing page" })).toBeNull();
  });

  // A project id this instance does not have — kept by the browser from another
  // workspace on the same address, or a project since deleted — failed the
  // move under every new chat ("This chat was not moved (HTTP 403,
  // unknown_project…)"). It is re-resolved first and dropped quietly.
  it("files a new chat nowhere when the shared project is not one of the owner's", async () => {
    const fetchMock = stubFetch({
      ...MODELS_ROUTE,
      "PUT /api/sessions/sess_1/project": { __status: 403, detail: { reason_code: "unknown_project:proj_gone" } },
    });
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (event: StreamEvent) => void) => {
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Done.") });
    });
    setWorkProject("proj_gone");
    render(ChatView, { props: { projects: PROJECTS } });
    const box = await screen.findByPlaceholderText("What would you like Raiker to do?");
    await fireEvent.input(box, { target: { value: "Say done" } });
    await fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("Done.");

    await waitFor(() => expect(workProject()).toBe(""));
    const moves = fetchMock.mock.calls.filter(([url, init]) =>
      String(url).includes("/project") && (init as RequestInit | undefined)?.method === "PUT");
    expect(moves).toEqual([]);
    expect(screen.queryByText(/This chat was not moved/)).toBeNull();
  });

  it("finds words in this conversation and steps through the matches", async () => {
    stubFetch(MODELS_ROUTE);
    const replies = ["Monday: call Anna.", "It covers Q3.", "Anna said yes."];
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (event: StreamEvent) => void) => {
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse(replies.shift() ?? "") });
    });
    render(ChatView);
    const box = await screen.findByPlaceholderText("What would you like Raiker to do?");
    expect(screen.queryByRole("button", { name: "Search in conversation" })).toBeNull();
    for (const [n, prompt] of ["Plan my week", "Summarise the report", "What did Anna say?"].entries()) {
      await fireEvent.input(box, { target: { value: prompt } });
      await fireEvent.keyDown(box, { key: "Enter" });
      await waitFor(() => expect(streamPromptMock).toHaveBeenCalledTimes(n + 1));
      await waitFor(() => expect(screen.queryByTestId("turn-control")).toBeNull());
    }
    await screen.findByText("Anna said yes.");

    await fireEvent.click(screen.getByRole("button", { name: "Search in conversation" }));
    const search = screen.getByRole("searchbox", { name: "Search in conversation" });
    await fireEvent.input(search, { target: { value: "anna" } });
    expect(await screen.findByText("1 of 2")).toBeInTheDocument();
    const hits = () => Array.from(document.querySelectorAll(".turn.search-hit")).map((el) => el.getAttribute("data-turn-index"));
    expect(hits()).toEqual(["0"]);
    await fireEvent.keyDown(search, { key: "Enter" });
    expect(screen.getByText("2 of 2")).toBeInTheDocument();
    expect(hits()).toEqual(["2"]);
    await fireEvent.input(search, { target: { value: "budget" } });
    expect(screen.getByText("No matches")).toBeInTheDocument();
    await fireEvent.keyDown(search, { key: "Escape" });
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("opens a context panel from the header once there is a conversation", async () => {
    stubFetch(MODELS_ROUTE);
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (event: StreamEvent) => void) => {
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Done.") });
    });
    render(ChatView);
    const box = await screen.findByPlaceholderText("What would you like Raiker to do?");
    expect(screen.queryByRole("button", { name: "Context" })).toBeNull();
    await fireEvent.input(box, { target: { value: "Say done" } });
    await fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("Done.");
    const toggle = screen.getByRole("button", { name: "Context" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await fireEvent.click(toggle);
    expect(screen.getByRole("complementary", { name: "Conversation context" })).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Close context" }));
    expect(screen.queryByRole("complementary", { name: "Conversation context" })).toBeNull();
  });
});

describe("ChatView Run in background (QUI-C11)", () => {
  it("files the draft as a task that starts now and keeps the chat free", async () => {
    const fetchMock = stubFetch({
      ...MODELS_ROUTE,
      "POST /api/tasks": { task_id: "task_bg", title: "Compare three laptops", status: "queued" },
    });
    render(ChatView);
    const box = await screen.findByPlaceholderText("What would you like Raiker to do?");
    await fireEvent.input(box, { target: { value: "Compare three laptops\nunder 1,500" } });
    await chooseComposerTool("Run in background");
    expect(await screen.findByText("Running in the background.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the task" })).toHaveAttribute("href", "#/tasks?task=task_bg");
    expect(box).toHaveValue("");
    expect(streamPromptMock).not.toHaveBeenCalled();
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith("/api/tasks") && (init as RequestInit)?.method === "POST");
    expect(JSON.parse(String((call?.[1] as RequestInit).body))).toMatchObject({
      title: "Compare three laptops",
      description: "Compare three laptops\nunder 1,500",
      surface: "chat",
    });
  });

  it("keeps the draft and says so when the task cannot be started", async () => {
    stubFetch({ ...MODELS_ROUTE, "POST /api/tasks": { __status: 500, detail: "boom" } });
    render(ChatView);
    const box = await screen.findByPlaceholderText("What would you like Raiker to do?");
    await fireEvent.input(box, { target: { value: "Watch the build" } });
    await chooseComposerTool("Run in background");
    expect(await screen.findByText(/Could not start it in the background/)).toBeInTheDocument();
    expect(box).toHaveValue("Watch the build");
  });
});

describe("ChatView long transcripts (QUI-G04)", () => {
  function longHistory(count: number) {
    return {
      session: {
        session_id: "sess_long", title: "Long chat", status: "open",
        created_at: "2026-07-10T00:00:00Z", updated_at: "2026-07-10T00:01:00Z", turn_count: count,
      },
      turns: Array.from({ length: count }, (_, n) => ({
        turn_id: `turn_${n}`, session_id: "sess_long", turn_type: "prompt", status: "completed",
        prompt_text: n === 3 ? "the needle question" : `question ${n}`,
        created_at: "2026-07-10T00:00:00Z", completed_at: "2026-07-10T00:00:10Z", summary: `answer ${n}`,
      })),
    };
  }

  it("draws the latest hundred of a thousand turns and offers the earlier ones", async () => {
    stubFetch({ ...MODELS_ROUTE, "GET /api/sessions/sess_long": longHistory(1000) });
    render(ChatView, { props: { sessionId: "sess_long" } });
    expect(await screen.findByText("answer 999")).toBeInTheDocument();
    expect(document.querySelectorAll(".turn")).toHaveLength(100);
    expect(screen.queryByText("answer 899")).toBeNull();
    await fireEvent.click(screen.getByRole("button", { name: "Show 100 earlier messages" }));
    expect(document.querySelectorAll(".turn")).toHaveLength(200);
    expect(screen.getByText("answer 899")).toBeInTheDocument();
    // Rendering two hundred turns takes about four seconds in jsdom, close to
    // the default five; under a loaded machine it tipped over (found 2026-10-24).
  }, 20_000);

  it("widens the window when search finds an earlier turn", async () => {
    stubFetch({ ...MODELS_ROUTE, "GET /api/sessions/sess_long": longHistory(250) });
    render(ChatView, { props: { sessionId: "sess_long" } });
    await screen.findByText("answer 249");
    await fireEvent.click(screen.getByRole("button", { name: "Search in conversation" }));
    await fireEvent.input(screen.getByRole("searchbox", { name: "Search in conversation" }), { target: { value: "needle" } });
    expect(await screen.findByText("the needle question")).toBeInTheDocument();
    expect(document.querySelector(".turn.search-hit")?.getAttribute("data-turn-index")).toBe("3");
  }, 20_000);
});

describe("ChatView voice conversation (voice spec V2)", () => {
  const voiceStatus = (listening: string, speaking: string) => ({
    settings: { profile: "balanced", conversation: { labs_hands_free: false, barge_in: true, end_silence_ms: 500 } },
    listening: { state: listening, engine: "server", components: [{ role: "whisper_model", name: "Whisper small (q5_1)" }] },
    speaking: { state: speaking, components: [{ role: "kokoro_model", name: "Kokoro-82M (int8)" }] },
  });

  it("offers Talk only when listening and speaking are installed", async () => {
    stubFetch({ ...MODELS_ROUTE, "GET /api/voice/status": voiceStatus("installed", "ready") });
    render(ChatView);
    expect(await screen.findByRole("button", { name: "Talk to Raiker (Preview)" })).toBeInTheDocument();
  });

  it("does not offer Talk while speech recognition is not available", async () => {
    stubFetch({ ...MODELS_ROUTE, "GET /api/voice/status": voiceStatus("unavailable", "ready") });
    render(ChatView);
    await screen.findByRole("textbox", { name: /prompt/i });
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole("button", { name: "Talk to Raiker (Preview)" })).toBeNull();
  });
});
