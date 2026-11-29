// Behaviour coverage for the Build workspace. The claims worth guarding are the
// ones a user acts on: the composer mode must change what the runtime enforces
// for this conversation's turns — and, since BUG-70, must change *nothing*
// standing — a connected repository must actually ride the turn, a chat must
// reach the project it was filed under, and background work must be reachable
// and dismissible.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import { takeGoalDraft } from "../goalHandoff";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentResponse, CodeReposView, ProjectsList, StreamEvent } from "../apiTypes";
import { makeGate, stubFetch, openComposerAttach, openComposerProject, startComposerDictation, installLocalRecordingFake } from "../test-helpers";
import { resetModels } from "../models.svelte";
import { routeStateFromHash } from "../routeState";
import * as desktopNotices from "../desktopNotice";

const streamPromptMock = vi.hoisted(() => vi.fn());
const streamResumePausedMock = vi.hoisted(() => vi.fn());
vi.mock("../voice", async (importOriginal) => ({
  ...await importOriginal<typeof import("../voice")>(),
  isLocalVoicePage: () => true,
}));
vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return { ...actual, streamPrompt: streamPromptMock, streamResumePausedTurn: streamResumePausedMock };
});

import BuildView from "./BuildView.svelte";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  streamPromptMock.mockReset();
  streamResumePausedMock.mockReset();
  resetModels();
  // Build remembers its project across visits, which is the product behaviour —
  // so a test that selected one must not hand it to the next test.
  window.localStorage.removeItem("raiker.build.project");
  // REM-BUILD-01 — and the workbench remembers which view it was left on, for
  // the same reason. Same rule: what one test left open is not the next test's
  // starting state.
  window.localStorage.removeItem("raiker.build.workbenchOpen");
  window.localStorage.removeItem("raiker.build.workbenchTab");
});

const DEFAULT_READY_PROFILE = {
  profile_id: "test-ready", provider: "ollama", model: "test-model",
  selected: true, configured: true, ready: true, readiness_state: "ready",
};

const MODELS = {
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
};

const REASONING_PROFILE = {
  profile_id: "openrouter-reasoning",
  provider: "openrouter",
  model: "reasoning-model",
  selected: true,
  configured: true,
  ready: true,
  readiness_state: "ready",
  supports_reasoning: true,
  supports_reasoning_effort: true,
  reasoning_effort_values: ["medium", "high"],
};

const ALT_REASONING_PROFILE = {
  ...REASONING_PROFILE,
  model: "opus-build-model",
  selected: false,
};

const WRITE_CAPABILITIES = [
  "file_write_execution",
  "patch_apply_execution",
  "shell_execution",
  "process_execution",
];

function gates(decisionMode: string) {
  return WRITE_CAPABILITIES.map((capability) => makeGate({ capability, decision_mode: decisionMode }));
}

function reposView(partial: Partial<CodeReposView> = {}): CodeReposView {
  return {
    repos: [],
    selected_repo_id: null,
    github_gate_state: "enabled_runtime",
    github_decision_mode: "ask",
    github_token_configured: false,
    note: "References only.",
    ...partial,
  };
}

const LOCAL_REPO = {
  repo_id: "repo_local",
  kind: "local" as const,
  label: "my-app",
  selected: true,
  created_at: "2026-07-20T00:00:00Z",
  local_subpath: "projects/my-app",
  local_exists: true,
  github_owner: null,
  github_repo: null,
  branch: null,
};

const GITHUB_REPO = {
  repo_id: "repo_gh",
  kind: "github" as const,
  label: "octo/app",
  selected: true,
  created_at: "2026-07-20T00:00:00Z",
  local_subpath: null,
  local_exists: false,
  github_owner: "octo",
  github_repo: "app",
  branch: "main",
};

function baseRoutes(overrides: Record<string, unknown> = {}) {
  return {
    "GET /api/speech/runtime": { runtime: { effective: "local" } },
    "GET /api/models": MODELS,
    "GET /api/capability-gates": gates("ask"),
    "GET /api/code/repos": reposView(),
    "GET /api/tasks": [],
    ...overrides,
  };
}

function finalResponse(message: string): AgentResponse {
  return {
    request_id: "req_1",
    session_id: "sess_build",
    turn_id: "turn_1",
    status: "completed",
    message,
    events_path: null,
    checkpoint_path: null,
    approval: null,
    last_event_id: "evt_1",
  } as AgentResponse;
}

/** Resolve a stream immediately with one text delta and a final response. */
function respondWith(message: string) {
  streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
    onEvent({ kind: "text_delta", text: message, event_type: "", payload: {}, response: null } as StreamEvent);
    onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse(message) } as StreamEvent);
  });
}

// The mode is one chip and one menu now (it was three side-by-side buttons), so
// choosing it is: open the chip, click the option. The trigger names the current
// posture, which is also how these tests assert what was chosen.
async function pickMode(label: string) {
  await fireEvent.click(
    await screen.findByRole("button", { name: /^How much Raiker may do this turn:/ }),
  );
  await fireEvent.click(await screen.findByRole("menuitemradio", { name: new RegExp(`^${label}`) }));
}

function modeTrigger() {
  return screen.getByRole("button", { name: /^How much Raiker may do this turn:/ });
}

// COMPOSER-15 — Build's primary action names the act the press performs, so it
// reads "Run", "Plan" or "Propose" depending on the mode, never a generic
// "Send". Tests ask for it by what it does, the same way the owner reads it.
function sendButton() {
  return screen.getByRole("button", { name: /^(Run|Plan|Propose)$/ });
}

// Build cannot start a turn without a project, so every test that sends one has
// to choose one first. That is the product rule, not a test detail: the
// selection is the retrieval and execution boundary the turn runs inside.
const BUILD_PROJECTS: ProjectsList = {
  projects: [
    {
      project_id: "proj_1",
      name: "Landing page",
      root_subpath: ".raiker/projects/landing-page",
      created_at: "2026-07-01T00:00:00Z",
      session_count: 0,
      selected: false,
    },
  ],
  active_project_id: null,
} as ProjectsList;

/** Render Build with a project already selected, ready to send. */
async function renderBuildWithProject(props: Record<string, unknown> = {}) {
  const result = render(BuildView, { props: { projects: BUILD_PROJECTS, ...props } });
  await openComposerProject();
    await fireEvent.change(await screen.findByLabelText("Project for this build"), {
    target: { value: "proj_1" },
  });
  return result;
}

describe("Build's artifact zone", () => {
  it("opens the governed terminal beside the conversation, not under it", async () => {
    // The third zone. Expanded, the terminal used to stack between the
    // transcript and the composer and take the conversation's height in the
    // same column, so the two things the owner reads at once competed for one
    // column of room.
    stubFetch(baseRoutes());
    await renderBuildWithProject();

    await fireEvent.click(
      await screen.findByRole("button", { name: "Show the governed terminal" }),
    );

    const pane = (await screen.findByText("Governed terminal")).closest("section");
    expect(pane).not.toBeNull();
    // It lives in the artifact column, which is a sibling of the conversation
    // rather than a block inside it.
    expect(pane?.closest("#build-rail")).not.toBeNull();
    expect(pane?.closest(".main")).toBeNull();
  });

  it("closes the zone again, and the toggle says which state it is in", async () => {
    stubFetch(baseRoutes());
    await renderBuildWithProject();

    const open = await screen.findByRole("button", { name: "Show the governed terminal" });
    await fireEvent.click(open);
    expect(screen.getByText("Governed terminal")).toBeInTheDocument();

    await fireEvent.click(
      await screen.findByRole("button", { name: "Hide the governed terminal" }),
    );
    expect(screen.queryByText("Governed terminal")).toBeNull();
  });

  it("is one pane over four views, not two panels sharing a column", async () => {
    // The column used to mean "whatever you last switched on".
    stubFetch(baseRoutes());
    await renderBuildWithProject();

    await fireEvent.click(
      await screen.findByRole("button", { name: "Show the governed terminal" }),
    );

    const tabs = await screen.findByRole("tablist", { name: "Workbench views" });
    for (const label of ["Changes", "Preview", "Terminal", "Runs"]) {
      expect(within(tabs).getByRole("tab", { name: new RegExp(`^${label}`) })).toBeInTheDocument();
    }
    // The control that opened it named the terminal, so that is the view.
    expect(within(tabs).getByRole("tab", { name: "Terminal" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("opens on Runs when the control that opened it said background work", async () => {
    stubFetch(baseRoutes());
    await renderBuildWithProject();

    await fireEvent.click(await screen.findByRole("button", { name: /background work/i }));

    const tabs = await screen.findByRole("tablist", { name: "Workbench views" });
    expect(within(tabs).getByRole("tab", { name: "Runs" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("says a folder under no version control is not the same as no changes", async () => {
    // Two different answers, and the pane has to give the right one: "no
    // changes" about a folder git has never seen is a claim nothing measured.
    stubFetch(
      baseRoutes({
        "GET /api/code/repos": reposView({
          repos: [LOCAL_REPO],
          selected_repo_id: "repo_local",
        }),
        "GET /api/code/repos/repo_local/changes": {
          entries: [],
          diff: "",
          truncated: false,
          diff_truncated: false,
          root_missing: false,
          reason_code: "not_a_git_repository",
        },
      }),
    );
    await renderBuildWithProject();

    await fireEvent.click(await screen.findByRole("button", { name: /background work/i }));
    const tabs = await screen.findByRole("tablist", { name: "Workbench views" });
    await fireEvent.click(within(tabs).getByRole("tab", { name: /^Changes/ }));

    expect(await screen.findByText(/is not a git repository/)).toBeInTheDocument();
  });

  it("lists what a commit would record, and counts it once on the tab", async () => {
    stubFetch(
      baseRoutes({
        "GET /api/code/repos": reposView({
          repos: [LOCAL_REPO],
          selected_repo_id: "repo_local",
        }),
        "GET /api/code/repos/repo_local/changes": {
          entries: [
            { path: "src/main.ts", previous_path: "", state: "modified", unstaged: true },
            { path: "NEW.md", previous_path: "", state: "untracked", unstaged: true },
          ],
          diff: "--- a/src/main.ts\n+++ b/src/main.ts\n@@ -1 +1 @@\n-old\n+new\n",
          truncated: false,
          diff_truncated: false,
          root_missing: false,
          reason_code: null,
        },
      }),
    );
    await renderBuildWithProject();

    await fireEvent.click(await screen.findByRole("button", { name: /background work/i }));
    const tabs = await screen.findByRole("tablist", { name: "Workbench views" });
    await fireEvent.click(within(tabs).getByRole("tab", { name: /^Changes/ }));

    expect(await screen.findByText("2 files changed and not committed.")).toBeInTheDocument();
    // Scoped to the file list, because the diff below it names the same path —
    // and it is the *list* that has to be complete, not the diff.
    const listed = await screen.findByRole("list", { name: "Changed files" });
    expect(within(listed).getByText("src/main.ts")).toBeInTheDocument();
    expect(within(listed).getByText("NEW.md")).toBeInTheDocument();
    // One token, and only because it is not the ordinary state.
    expect(within(tabs).getByRole("tab", { name: /^Changes/ })).toHaveTextContent("2");
  });

  it("lists the sandbox copy's unapplied edits apart from the working tree", async () => {
    // The session's edits are in its copy until the owner applies them: Git
    // sees a clean tree, and the pane must not stop at "no changes".
    stubFetch(
      baseRoutes({
        "GET /api/code/repos": reposView({
          repos: [LOCAL_REPO],
          selected_repo_id: "repo_local",
        }),
        "GET /api/code/repos/repo_local/changes": {
          entries: [],
          diff: "",
          truncated: false,
          diff_truncated: false,
          root_missing: false,
          reason_code: null,
          task_copy: {
            entries: [{ path: "src/app.py", state: "modified" }],
            diff: "--- a/src/app.py\n+++ b/src/app.py\n@@ -1 +1 @@\n-old\n+new\n",
            diff_truncated: false,
          },
        },
      }),
    );
    await renderBuildWithProject();

    await fireEvent.click(await screen.findByRole("button", { name: /background work/i }));
    const tabs = await screen.findByRole("tablist", { name: "Workbench views" });
    await fireEvent.click(within(tabs).getByRole("tab", { name: /^Changes/ }));

    const listed = await screen.findByRole("list", { name: "Sandbox changes" });
    expect(within(listed).getByText("src/app.py")).toBeInTheDocument();
    expect(screen.getByText(/not yet applied to the project/)).toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: /^Changes/ })).toHaveTextContent("1");
  });

  it("lets each header control answer about its own view, not the column", async () => {
    // With two panels sharing a column, "open" was a property of the column and
    // both toggles read it — so opening the terminal made the other control say
    // "Hide background work" about a pane showing the terminal.
    stubFetch(baseRoutes());
    await renderBuildWithProject();

    await fireEvent.click(
      await screen.findByRole("button", { name: "Show the governed terminal" }),
    );
    expect(
      screen.getByRole("button", { name: "Show background work" }),
    ).toBeInTheDocument();

    // And it switches the view rather than closing a pane opened for something
    // else: the owner asked for background work, so they get it.
    await fireEvent.click(screen.getByRole("button", { name: "Show background work" }));
    const tabs = await screen.findByRole("tablist", { name: "Workbench views" });
    expect(within(tabs).getByRole("tab", { name: "Runs" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("button", { name: "Show the governed terminal" }),
    ).toBeInTheDocument();
  });

  // The narrow case — no third column, so the pane renders in place with its
  // own collapsed header — is a media-query branch (`compactRail`) that this
  // harness cannot set from props. It is covered by the width sweep.
});

describe("Build composer modes", () => {
  it("opens in Auto and sends no turn-scoped override for it", async () => {
    stubFetch(baseRoutes());
    respondWith("Done.");
    await renderBuildWithProject();

    expect(await screen.findByRole("button", {
      name: "How much Raiker may do this turn: Run within limits",
    })).toBeInTheDocument();

    await fireEvent.input(await screen.findByLabelText("Describe the change"), {
      target: { value: "Add a settings page" },
    });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    // Opening in Auto must widen nothing: no capability override and no planning
    // override, so the turn runs under exactly the owner's standing permissions.
    expect(streamPromptMock.mock.calls[0][0].capability_modes).toEqual({});
    expect(streamPromptMock.mock.calls[0][0].planning_mode).toBeUndefined();
  });

  it("is the Code-minimal composer: no Chat switch, no duplicate capacity chip", async () => {
    stubFetch(baseRoutes());
    await renderBuildWithProject();

    await screen.findByLabelText("Describe the change");
    expect(screen.queryByRole("group", { name: "Chat or Build" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Model context capacity")).not.toBeInTheDocument();
    // COMPOSER-12 — the active-state rule reduced two permanent governance surfaces to one
    // chip; this removes the chip from the resting state as well. At the
    // careful default the composer says nothing about policy, because nothing
    // about policy is what the owner is doing. The posture stays inspectable
    // through Permissions, which the Tools menu links to, and the chip returns
    // the moment the posture stops being the cautious one — which is exactly
    // when it is a fact about the next press.
    expect(screen.queryByRole("button", { name: /governance posture/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Execution environment")).not.toBeInTheDocument();
    // Still two ways in, and only two: what the bar carries at rest.
    expect(screen.getByRole("button", { name: "Add to this turn" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tools" })).toBeInTheDocument();
  });


  it("keeps dictated text editable and sends it only after explicit Send", async () => {
    const recording = installLocalRecordingFake();
    recording.transcript.text = "check the repository";
    stubFetch({ ...baseRoutes(), "POST /api/speech/transcribe": recording.transcript, "GET /api/settings": { settings: { "general.speech_language": "en" }, status: { username: "Owner" } } });
    streamPromptMock.mockResolvedValue(undefined);
    await renderBuildWithProject();

    await startComposerDictation();
    await waitFor(() => expect(recording.started).toBe(true));
    await fireEvent.click(await screen.findByRole("button", { name: "Done dictating" }));
    expect(streamPromptMock).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText("Describe the change")).toHaveValue("check the repository"));
    await fireEvent.click(sendButton());
    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({ input_mode: "dictated" });
  });

  it("does not retain dictated provenance after the owner cancels it", async () => {
    const recording = installLocalRecordingFake();
    stubFetch(baseRoutes());
    streamPromptMock.mockResolvedValue(undefined);
    await renderBuildWithProject();
    const prompt = await screen.findByLabelText("Describe the change");
    await fireEvent.input(prompt, { target: { value: "keep this" } });
    await startComposerDictation();
    await waitFor(() => expect(recording.started).toBe(true));
    await fireEvent.click(screen.getByRole("button", { name: "Cancel dictation" }));
    await fireEvent.click(sendButton());

    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({
      text: expect.stringContaining("keep this"),
      input_mode: "typed",
    });
  });

  it("offers manual read aloud beside Copy only after a Build answer completes", async () => {
    stubFetch(baseRoutes());
    respondWith("Build answer");
    await renderBuildWithProject();
    await fireEvent.input(await screen.findByLabelText("Describe the change"), { target: { value: "Plan it" } });
    await fireEvent.click(sendButton());

    expect(await screen.findByRole("button", { name: "Read aloud" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy response" })).toBeInTheDocument();
  });

  it("offers Make this a goal on a finished Build answer, bound to the project (BUG-355)", async () => {
    stubFetch(baseRoutes());
    respondWith("Build answer");
    await renderBuildWithProject();
    await fireEvent.input(await screen.findByLabelText("Describe the change"), { target: { value: "Ship the release notes" } });
    await fireEvent.click(sendButton());
    await fireEvent.click(await screen.findByRole("button", { name: "Make this a goal" }));
    const draft = takeGoalDraft();
    expect(draft?.title).toBe("Ship the release notes");
    expect(draft?.objective).toContain("Ship the release notes");
    expect(draft?.projectId).toBeTruthy();
    expect(draft?.fromTitle).toMatch(/^Build/);
    expect(window.location.hash).toBe("#/work?tab=goals");
  });

  it("preserves the change and disables Send when the exact model is unready", async () => {
    const stopped = { ...REASONING_PROFILE, ready: false, readiness_state: "runtime_stopped", readiness_summary: "The local runtime is stopped.", readiness_reason_code: "local_runtime_unreachable", readiness_remediation: "Start it, then check again." };
    stubFetch(baseRoutes({ "GET /api/models": { ...MODELS, profiles: [stopped], chat_profiles: [stopped] } }));
    await renderBuildWithProject();
    const box = screen.getByLabelText("Describe the change");
    await fireEvent.input(box, { target: { value: "keep this change" } });
    await waitFor(() => expect(sendButton()).toBeDisabled());
    expect(screen.getByText("The local runtime is stopped.")).toBeInTheDocument();
    expect(box).toHaveValue("keep this change");
  });
  it("changes no standing permission when a mode is picked", async () => {
    // BUG-70 — the whole defect. Pressing a chip used to POST four
    // `/api/capability-modes/<cap>/<mode>` changes: global, permanent, and
    // without the step-up the Permissions page demands for the same transition.
    // The mode is now this conversation's posture, so nothing standing is
    // written at all.
    const fetchMock = stubFetch(baseRoutes());
    await renderBuildWithProject();

    await pickMode("Plan");
    expect(modeTrigger()).toHaveAccessibleName("How much Raiker may do this turn: Plan");

    const written = fetchMock.mock.calls
      .map(([url]) => String(url))
      .filter((url) => url.includes("/api/capability-modes/"));
    expect(written).toEqual([]);
  });

  it("selects Auto without a dialog and without touching anything standing", async () => {
    // Auto was the sharpest case: it set four high-risk permissions to `auto`
    // with no confirmation. It now sends no override at all.
    const fetchMock = stubFetch(baseRoutes());
    await renderBuildWithProject();

    await pickMode("Run within limits");

    expect(modeTrigger()).toHaveAccessibleName("How much Raiker may do this turn: Run within limits");
    expect(
      fetchMock.mock.calls.map(([url]) => String(url)).filter((u) => u.includes("/api/capability-modes/")),
    ).toEqual([]);
  });

  it("tells the owner what Auto actually amounts to under their permissions", async () => {
    // With every write still at Ask, "low-risk changes run unprompted" would be
    // the same lie the old chip told — just in the other direction.
    stubFetch(baseRoutes({ "GET /api/capability-gates": gates("ask") }));
    await renderBuildWithProject();

    await pickMode("Run within limits");

    expect(await screen.findByText(/still be proposed/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /change in permissions/i })).toBeInTheDocument();
  });

  it("says it could not read the standing permissions rather than assuming them", async () => {
    stubFetch(baseRoutes({ "GET /api/capability-gates": undefined }));
    await renderBuildWithProject();

    await pickMode("Run within limits");

    expect(await screen.findByText(/could not read your standing permissions/i)).toBeInTheDocument();
  });

  it("states that the mode applies to this conversation only", async () => {
    stubFetch(baseRoutes());
    await renderBuildWithProject();

    await fireEvent.click(
      await screen.findByRole("button", { name: /^How much Raiker may do this turn:/ }),
    );

    const menu = screen.getByRole("menu", { name: "Mode" });
    expect(menu).toHaveTextContent(/applies to this conversation's turns only/i);
    expect(menu).toHaveTextContent(/raising a standing permission stays on the Permissions page/i);
  });

  it("sends the mode as a turn-scoped posture with the prompt", async () => {
    stubFetch(baseRoutes());
    respondWith("Here is the plan.");
    await renderBuildWithProject();

    await pickMode("Plan");
    await fireEvent.input(screen.getByLabelText("Describe the change"), {
      target: { value: "Add a settings page" },
    });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({
      capability_modes: {
        file_write_execution: "deny",
        patch_apply_execution: "deny",
        shell_execution: "deny",
        process_execution: "deny",
      },
    });
  });

  it("sends no posture at all in Auto", async () => {
    stubFetch(baseRoutes());
    respondWith("Done.");
    await renderBuildWithProject();

    await pickMode("Run within limits");
    await fireEvent.input(screen.getByLabelText("Describe the change"), {
      target: { value: "Add a settings page" },
    });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(streamPromptMock.mock.calls[0][0].capability_modes).toEqual({});
  });

  it("sends the turn with the planning option the mode carries", async () => {
    stubFetch(baseRoutes());
    respondWith("Here is the plan.");
    await renderBuildWithProject();

    await pickMode("Plan");
    await fireEvent.input(screen.getByLabelText("Describe the change"), {
      target: { value: "Add a settings page" },
    });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({ planning_mode: "always" });
  });
});

describe("Build model picker", () => {
  it("shows the selected model and sends only an advertised thinking effort", async () => {
    stubFetch(baseRoutes({
      "GET /api/models": {
        ...MODELS,
        profiles: [REASONING_PROFILE],
        chat_profiles: [REASONING_PROFILE, ALT_REASONING_PROFILE],
      },
    }));
    respondWith("Done.");
    await renderBuildWithProject();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Model for this turn: Reasoning Model" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Model for this turn: Reasoning Model" })).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Model for this turn: Reasoning Model" }));
    await fireEvent.click(screen.getByRole("menuitemradio", { name: /Opus Build Model/i }));
    // The thinking budget belongs to the model, so it is a section of the model
    // menu rather than a second dropdown beside it, and it offers only the
    // levels this exact model publishes.
    await fireEvent.click(screen.getByRole("button", { name: "Model for this turn: Opus Build Model" }));
    await fireEvent.click(screen.getByRole("button", { name: /^Effort/ }));
    const effortSection = screen.getByRole("group", { name: "Effort" });
    expect(
      within(effortSection)
        .getAllByRole("menuitemradio")
        .map((option) => option.textContent?.trim()),
    ).toEqual(["Medium", "High"]);
    await fireEvent.click(within(effortSection).getByRole("menuitemradio", { name: "High" }));
    expect(within(effortSection).getByRole("switch", { name: /Thinking/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await fireEvent.input(screen.getByLabelText("Describe the change"), { target: { value: "Use effort" } });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(streamPromptMock.mock.calls[0][0]).toMatchObject({
      model_profile: "openrouter-reasoning",
      model: "opus-build-model",
      reasoning_effort: "high",
    });
  });

  it("calls an unavailable choice Not selected", async () => {
    stubFetch(baseRoutes({ "GET /api/models": { ...MODELS, profiles: [], chat_profiles: [] } }));
    await renderBuildWithProject();

    expect(await screen.findByRole("button", { name: "Model for this turn: Not selected" })).toBeInTheDocument();
    // No model means no published effort levels, so the Effort section is absent
    // rather than present and empty.
    await fireEvent.click(screen.getByRole("button", { name: "Model for this turn: Not selected" }));
    expect(screen.queryByRole("group", { name: "Effort" })).not.toBeInTheDocument();
  });
});

describe("Build repository context", () => {
  it("attaches a local repository's path so the turn is bounded to it", async () => {
    stubFetch(baseRoutes({ "GET /api/code/repos": reposView({ repos: [LOCAL_REPO], selected_repo_id: "repo_local" }) }));
    respondWith("Done.");
    await renderBuildWithProject();

    // The repository is named twice now: by the header control that changes it
    // and by the composer's context line, which is the point — a turn that may
    // edit files says where without the owner looking up at the header.
    await screen.findAllByRole("button", { name: /my-app/ });
    await fireEvent.input(screen.getByLabelText("Describe the change"), { target: { value: "Rename the header" } });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(streamPromptMock.mock.calls[0][0].attachments).toEqual([
      { type: "path", path: "projects/my-app" },
    ]);
  });

  it("renders sent attachment cards outside the prompt bubble", async () => {
    stubFetch(baseRoutes());
    respondWith("Done.");
    await renderBuildWithProject();

    await openComposerAttach();
    await fireEvent.input(screen.getByLabelText("Attachment path"), {
      target: { value: "docs/architecture/HANDOFF.md" },
    });
    await fireEvent.click(screen.getByText("Attach"));
    await fireEvent.input(screen.getByLabelText("Describe the change"), {
      target: { value: "Read the handoff" },
    });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(screen.getByText("HANDOFF.md").closest(".from-you")).toBeNull();
  });

  it("states a GitHub coordinate in the prompt the user can see", async () => {
    // The preamble is prepended in the browser rather than injected server-side
    // precisely so the transcript shows what was actually sent.
    stubFetch(baseRoutes({ "GET /api/code/repos": reposView({ repos: [GITHUB_REPO], selected_repo_id: "repo_gh" }) }));
    respondWith("Done.");
    await renderBuildWithProject();

    await screen.findAllByRole("button", { name: /octo\/app/ });
    await fireEvent.input(screen.getByLabelText("Describe the change"), { target: { value: "Summarise the README" } });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(streamPromptMock.mock.calls[0][0].text).toBe(
      "Repository: octo/app (branch main).\n\nSummarise the README",
    );
    expect(streamPromptMock.mock.calls[0][0].attachments).toBeUndefined();
    expect(await screen.findByText(/Repository: octo\/app \(branch main\)/)).toBeInTheDocument();
  });

  it("warns when a connected local folder is no longer in the workspace", async () => {
    stubFetch(
      baseRoutes({
        "GET /api/code/repos": reposView({
          repos: [{ ...LOCAL_REPO, local_exists: false }],
          selected_repo_id: "repo_local",
        }),
      }),
    );
    await renderBuildWithProject();

    expect(await screen.findByText(/no longer in the workspace/i)).toBeInTheDocument();
  });

  it("says GitHub reads stay closed when the connector gate is off", async () => {
    stubFetch(
      baseRoutes({
        "GET /api/code/repos": reposView({
          repos: [GITHUB_REPO],
          selected_repo_id: "repo_gh",
          github_gate_state: "disabled",
        }),
      }),
    );
    await renderBuildWithProject();

    await fireEvent.click((await screen.findAllByRole("button", { name: /octo\/app/ }))[0]);
    const panel = await screen.findByRole("region", { name: "Repositories" });
    expect(within(panel).getByText(/reads are closed/i)).toBeInTheDocument();
  });
});

describe("Build project filing", () => {
  it("does not file a session named only by a refused preflight response", async () => {
    const announce = vi.spyOn(desktopNotices, "announceResponseReady");
    const fetchMock = stubFetch(baseRoutes());
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      onEvent({
        kind: "final", text: "", event_type: "", payload: {}, session_id: null,
        response: { ...finalResponse("Invalid prompt: the repository folder is missing."), session_id: "sess_invalid", status: "failed" },
      } as StreamEvent);
    });
    await renderBuildWithProject();
    await fireEvent.input(screen.getByLabelText("Describe the change"), { target: { value: "Start" } });
    await fireEvent.click(sendButton());
    await screen.findByText(/Invalid prompt: the repository folder is missing/);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/sessions/sess_invalid"))).toHaveLength(0);
    expect(announce).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.queryByText(/This chat was not moved/)).not.toBeInTheDocument();
  });

  it("files the chat as soon as the first turn creates a session", async () => {
    // Choosing a project before the chat exists must not silently do nothing.
    const fetchMock = stubFetch({
      ...baseRoutes(),
      "PUT /api/sessions/sess_build/project": { ok: true, session_id: "sess_build", project_id: "proj_1" },
      "GET /api/approvals": [],
    });
    respondWith("Done.");
    render(BuildView, { props: { projects: BUILD_PROJECTS } });

    await openComposerProject();
    await fireEvent.change(await screen.findByLabelText("Project for this build"), {
      target: { value: "proj_1" },
    });
    expect(await screen.findByText(/filed there as soon as it starts/i)).toBeInTheDocument();

    await fireEvent.input(screen.getByLabelText("Describe the change"), { target: { value: "Start" } });
    await fireEvent.click(sendButton());

    await waitFor(() => {
      const moved = fetchMock.mock.calls.some(([url]) =>
        String(url).includes("/api/sessions/sess_build/project"),
      );
      expect(moved).toBe(true);
    });
  });
});

describe("Build project requirement", () => {
  it("requires a project before Build can send", async () => {
    stubFetch(baseRoutes());
    render(BuildView, { props: { projects: BUILD_PROJECTS } });

    await fireEvent.input(await screen.findByLabelText("Describe the change"), {
      target: { value: "Add a settings page" },
    });

    expect(sendButton()).toBeDisabled();
    expect(screen.queryByText(/select a project to start/i)).not.toBeInTheDocument();
    await openComposerProject();
    expect(await screen.findByLabelText("Project for this build")).toBeVisible();
  });

  it("names the boundary once a project is selected", async () => {
    stubFetch(baseRoutes());
    await renderBuildWithProject();

    expect(await screen.findByText(/Project: Landing page/)).toBeVisible();
    expect(screen.getByText(/Folder details unavailable/)).toBeVisible();
    expect(sendButton()).toBeDisabled();
  });

  it("sends the selected project as the turn's boundary", async () => {
    stubFetch(baseRoutes());
    respondWith("Done.");
    await renderBuildWithProject();

    await fireEvent.input(screen.getByLabelText("Describe the change"), {
      target: { value: "Add a settings page" },
    });
    await fireEvent.click(sendButton());

    await waitFor(() => expect(streamPromptMock).toHaveBeenCalled());
    expect(streamPromptMock.mock.calls[0][0].surface).toBe("build");
    expect(streamPromptMock.mock.calls[0][0].project_id).toBe("proj_1");
  });

  it("locks the selector while a turn is streaming", async () => {
    stubFetch(baseRoutes());
    streamPromptMock.mockImplementation(() => new Promise(() => {}));
    await renderBuildWithProject();

    await fireEvent.input(screen.getByLabelText("Describe the change"), {
      target: { value: "Add a settings page" },
    });
    await fireEvent.click(sendButton());

    // COMPOSER-03 — the select is behind `+` now. What must not change is that
    // a running turn cannot have its boundary moved out from under it.
    await openComposerProject();
    await waitFor(() =>
      expect(screen.getByLabelText("Project for this build")).toBeDisabled(),
    );
  });
});

describe("Build background work rail", () => {
  it("uses a modal right drawer on compact screens", async () => {
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    stubFetch(baseRoutes());
    await renderBuildWithProject();
    const trigger = await screen.findByRole("button", { name: /background work/i });
    await fireEvent.click(trigger);
    const drawer = await screen.findByRole("dialog", { name: "Background work" });
    expect(drawer).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("button", { name: "Close background work" })).toBeInTheDocument();
    await fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Background work" })).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it("shows running background work and hides on the toggle", async () => {
    stubFetch(
      baseRoutes({
        "GET /api/tasks": [
          {
            task_id: "task_1",
            session_id: "sess_inbox",
            status: "running",
            title: "Keep improving the site",
            objective: "One improvement per cycle",
            current_step: "Reviewing contrast",
            progress_percent: 40,
            created_at: "2026-07-20T00:00:00Z",
            updated_at: "2026-07-20T00:05:00Z",
            completed_at: null,
            summary: null,
            recurrence: "continuous",
            project_id: null,
          },
        ],
      }),
    );
    await renderBuildWithProject();

    // The rail is collapsed by default; open it to view running work.
    await fireEvent.click(await screen.findByRole("button", { name: /background work/i }));
    const rail = await screen.findByRole("complementary", { name: "Background work" });
    expect(await within(rail).findByText("Keep improving the site")).toBeInTheDocument();
    expect(within(rail).getByText(/Keeps going until stopped/)).toBeInTheDocument();

    await fireEvent.click(within(rail).getByRole("button", { name: "Hide background work" }));
    await waitFor(() => {
      expect(screen.queryByRole("complementary", { name: "Background work" })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /background work/i })).toHaveAttribute("aria-expanded", "false");
  });

  it("schedules a standing agent through the governed task surface", async () => {
    const fetchMock = stubFetch({
      ...baseRoutes(),
      "POST /api/tasks": { task_id: "task_new" },
    });
    await renderBuildWithProject();

    // The rail is collapsed by default; open it to reach the agent form.
    await fireEvent.click(await screen.findByRole("button", { name: /background work/i }));
    const rail = await screen.findByRole("complementary", { name: "Background work" });
    await fireEvent.click(within(rail).getByRole("tab", { name: "Agents" }));
    await fireEvent.click(within(rail).getByRole("button", { name: /surprise me by building a small app/i }));
    const schedule = within(rail).getByRole("button", { name: "Schedule agent" });
    await waitFor(() => expect(schedule).not.toBeDisabled());
    await fireEvent.click(schedule);

    await waitFor(() => {
      const created = fetchMock.mock.calls.find(
        ([url, init]) => String(url).endsWith("/api/tasks") && init?.method === "POST",
      );
      expect(created).toBeDefined();
      expect(JSON.parse(String(created?.[1]?.body))).toMatchObject({
        title: "Surprise me",
        recurrence: "continuous",
      });
    });
  });
});

describe("Build transcript rendering", () => {
  // Build shows the same model prose as Chat, so the BUG-03 fix has to reach
  // it too — a plan full of code fences is exactly what this view produces.
  it("renders a markdown answer as real elements", async () => {
    stubFetch(baseRoutes());
    respondWith("## Plan\n\n1. Read the file\n2. Patch it\n\n```ts\nconst x = 1;\n```");
    await renderBuildWithProject();

    await fireEvent.input(await screen.findByLabelText("Describe the change"), {
      target: { value: "Plan the change" },
    });
    await fireEvent.click(sendButton());

    const answer = await waitFor(() => {
      const el = document.querySelector(".from-raiker .markdown");
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(answer.querySelectorAll("h2")).toHaveLength(1);
    expect(answer.querySelectorAll("ol > li")).toHaveLength(2);
    expect(answer.querySelector("pre code")?.textContent).toBe("const x = 1;");
    expect(answer.textContent).not.toContain("## Plan");
  });
});

// BUG-242 — Build used to mount an empty conversation after a reload. The turn
// was never lost, but the page the owner was working on a second ago did not
// come back, and nothing on screen said where the work went. Build is where the
// approvals for a change live, which is why this cost more there than in Chat.
describe("Build conversation restore", () => {
  const PRIOR_SESSION = {
    session: {
      session_id: "sess_prior",
      title: "Add a settings page",
      status: "active",
      created_at: "2026-08-29T09:00:00Z",
      turn_count: 1,
    },
    turns: [
      {
        turn_id: "turn_prior",
        session_id: "sess_prior",
        turn_type: "prompt",
        status: "completed",
        prompt_text: "Write the settings page",
        created_at: "2026-08-29T09:00:00Z",
        completed_at: "2026-08-29T09:01:00Z",
        summary: "Wrote web/src/lib/views/SettingsView.svelte.",
        reasoning: null,
        reasoning_chars: 0,
        tool_rows: [],
      },
    ],
    parked_approvals: [],
  };

  function restoreRoutes() {
    return baseRoutes({
      "GET /api/sessions/sess_prior": PRIOR_SESSION,
      "GET /api/sessions/sess_prior/attachments": { session_id: "sess_prior", files: [] },
      "GET /api/sessions/sess_prior/sources": { session_id: "sess_prior", sources: [] },
      "GET /api/approvals": [],
    });
  }

  it("restores the stored conversation the URL names", async () => {
    stubFetch(restoreRoutes());
    render(BuildView, { props: { projects: BUILD_PROJECTS, sessionId: "sess_prior" } });

    expect(await screen.findByText("Write the settings page")).toBeInTheDocument();
    expect(
      await screen.findByText(/Wrote web\/src\/lib\/views\/SettingsView\.svelte\./),
    ).toBeInTheDocument();
  });

  it("carries the session in the address bar so a reload can find it again", async () => {
    window.location.hash = "#/build";
    stubFetch(restoreRoutes());
    render(BuildView, { props: { projects: BUILD_PROJECTS, sessionId: "sess_prior" } });

    await waitFor(() =>
      expect(routeStateFromHash(window.location.hash).sessionId).toBe("sess_prior"),
    );
    window.location.hash = "";
  });

  // A Build that had already shown a turn, then loaded a stored conversation,
  // numbered its next turn with an id a restored turn held — a duplicate key
  // that stopped the transcript drawing.
  it("keeps sending after a stored conversation loads into a Build with turns", async () => {
    stubFetch(restoreRoutes());
    let answer = 0;
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
      answer += 1;
      onEvent({
        kind: "final", text: "", event_type: "", payload: {},
        response: { ...finalResponse(`Answer ${answer}.`), session_id: "sess_prior" },
      } as StreamEvent);
    });
    const { rerender } = await renderBuildWithProject();
    await fireEvent.input(await screen.findByLabelText("Describe the change"), { target: { value: "First" } });
    await fireEvent.click(sendButton());
    await screen.findByText("Answer 1.");

    await rerender({ projects: BUILD_PROJECTS, sessionId: "sess_prior" });
    await screen.findByText("Write the settings page");

    await fireEvent.input(screen.getByLabelText("Describe the change"), { target: { value: "Second" } });
    await fireEvent.click(sendButton());
    expect(await screen.findByText("Answer 2.")).toBeInTheDocument();
  });

  // RU-14 — a Build turn the owner paused reopens as paused and Resume
  // continues the same turn, as in Chat.
  it("resumes a paused Build turn as the same turn", async () => {
    stubFetch(baseRoutes({
      "GET /api/sessions/sess_prior": {
        ...PRIOR_SESSION,
        turns: [{ ...PRIOR_SESSION.turns[0], status: "stopped", summary: "Paused at your request." }],
      },
      "GET /api/sessions/sess_prior/paused-turns": {
        session_id: "sess_prior",
        paused_turns: [{
          pause_id: "pause_turn_prior", session_id: "sess_prior", turn_id: "turn_prior",
          tool_calls_made: 1, created_at: "2026-08-29T09:00:30Z",
        }],
      },
      "GET /api/sessions/sess_prior/attachments": { session_id: "sess_prior", files: [] },
      "GET /api/sessions/sess_prior/sources": { session_id: "sess_prior", sources: [] },
      "GET /api/approvals": [],
    }));
    streamResumePausedMock.mockImplementation(async (_id: string, onEvent: (ev: StreamEvent) => void) => {
      onEvent({
        kind: "final", text: "", event_type: "", payload: {},
        response: { ...finalResponse("Settings page finished."), session_id: "sess_prior", turn_id: "turn_prior" },
      } as StreamEvent);
    });
    render(BuildView, { props: { projects: BUILD_PROJECTS, sessionId: "sess_prior" } });

    expect(await screen.findByText(/Paused at a safe boundary/)).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Resume" }));

    expect(await screen.findByText("Settings page finished.")).toBeInTheDocument();
    expect(streamResumePausedMock).toHaveBeenCalledWith("pause_turn_prior", expect.any(Function));
  });

  it("says so when the stored conversation cannot be read", async () => {
    stubFetch(baseRoutes({ "GET /api/sessions/sess_prior": { __status: 500 } }));
    render(BuildView, { props: { projects: BUILD_PROJECTS, sessionId: "sess_prior" } });

    expect(await screen.findByRole("alert")).toHaveTextContent(/This conversation did not load/);
  });
});

// B14 — the core act of coding review used to be a route change away: the diff
// lived only in the Approvals inbox. Build now reads it where it was proposed.
describe("Build inline diff review", () => {
  const PENDING = {
    approval_id: "apr_1",
    action_id: "act_1",
    status: "pending",
    tool_name: "file_write",
    capability: "file_write_execution",
    risk_level: "medium",
    session_id: "sess_build",
    turn_id: "turn_1",
    created_at: "2026-08-29T09:00:00Z",
  };

  const DETAIL = {
    approval: PENDING,
    arguments: {},
    diff: [
      "diff --git a/src/app.py b/src/app.py",
      "@@ -1,2 +1,2 @@",
      "-old()",
      "+new()",
      "",
    ].join("\n"),
    diff_path: "src/app.py",
    preview_kind: "file_diff",
    metadata_only_notice: "",
    executes_on_approval: true,
    execution_evidence: {},
  };

  it("shows the proposed change beside Accept and Reject", async () => {
    stubFetch(
      baseRoutes({
        "GET /api/approvals": [PENDING],
        "GET /api/approvals/apr_1": DETAIL,
      }),
    );
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: { ...finalResponse(""), status: "needs_approval" },
        } as StreamEvent);
      },
    );
    await renderBuildWithProject();

    await fireEvent.input(await screen.findByLabelText("Describe the change"), {
      target: { value: "Rename the entry point" },
    });
    await fireEvent.click(sendButton());

    // The diff, the file it touches, and the decision are one screen.
    expect(await screen.findByText("src/app.py")).toBeInTheDocument();
    expect(await screen.findByText("new()")).toBeInTheDocument();
    expect(await screen.findByText("old()")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Accept" })).toBeInTheDocument();
  });

  it("puts a narrow window's workbench drawer away when an approval is raised", async () => {
    // UX-BUILD-03 — approval review overrides the normal inspector. Narrow, the
    // workbench is a modal drawer over the transcript where the approval is.
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    stubFetch(
      baseRoutes({
        "GET /api/approvals": [PENDING],
        "GET /api/approvals/apr_1": DETAIL,
      }),
    );
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: { ...finalResponse(""), status: "needs_approval" },
        } as StreamEvent);
      },
    );
    await renderBuildWithProject();
    await fireEvent.input(await screen.findByLabelText("Describe the change"), {
      target: { value: "Rename the entry point" },
    });
    // Taken before the drawer opens: a modal drawer hides the composer from
    // the accessibility tree, which is exactly the problem being tested.
    const send = sendButton();
    await fireEvent.click(await screen.findByRole("button", { name: /background work/i }));
    expect(await screen.findByRole("dialog", { name: "Background work" })).toBeInTheDocument();

    await fireEvent.click(send);

    expect(await screen.findByRole("button", { name: "Accept" })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Background work" })).not.toBeInTheDocument(),
    );
  });

  it("keeps the decision when the preview cannot be read", async () => {
    stubFetch(
      baseRoutes({
        "GET /api/approvals": [PENDING],
        "GET /api/approvals/apr_1": { __status: 500 },
      }),
    );
    streamPromptMock.mockImplementation(
      async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
        onEvent({
          kind: "final",
          text: "",
          event_type: "",
          payload: {},
          response: { ...finalResponse(""), status: "needs_approval" },
        } as StreamEvent);
      },
    );
    await renderBuildWithProject();

    await fireEvent.input(await screen.findByLabelText("Describe the change"), {
      target: { value: "Rename the entry point" },
    });
    await fireEvent.click(sendButton());

    expect(await screen.findByRole("button", { name: "Accept" })).toBeInTheDocument();
    expect(screen.queryByText("src/app.py")).toBeNull();
  });
});

/*
 * REM-BUILD-02 — one execution context, said in one place.
 *
 * Build's boundary line named the Project, the repository and the attachments:
 * everything about what a turn touches and nothing about where it runs. An
 * owner who switched execution environment and returned to a half-written
 * prompt had no way to see it from the surface they were about to submit from.
 */
function boundaryView(over: Record<string, unknown> = {}) {
  return {
    project_id: "proj_1",
    project_name: "Alpha",
    works_in: "workspace",
    repo_id: null,
    repo_label: null,
    repo_kind: null,
    project_repo_label: null,
    writable_root: null,
    environment_id: "local_native",
    environment_name: "Local strict",
    environment_available: true,
    environment_boundary: "host_reduced_isolation",
    model_profile_id: "ollama-local-openai-compatible",
    model: "llama3.2:3b",
    provider: "ollama",
    model_source: "selected",
    model_ready: true,
    model_off_machine: false,
    ready: true,
    refusal: null,
    ...over,
  };
}

describe("the execution boundary Build names", () => {
  // DEC-06 step 1 — the line is the server's answer, not three reads and the
  // browser's opinion of them.
  it("names where the turn would run, beside what it would touch", async () => {
    stubFetch(
      baseRoutes({ "GET /api/build/boundary": boundaryView({ environment_name: "Docker sandbox" }) }),
    );
    await renderBuildWithProject();
    await waitFor(() => expect(screen.getByText(/Docker sandbox/)).toBeInTheDocument());
  });

  it("sends the project it carries and reads the boundary for it", async () => {
    const mock = stubFetch(baseRoutes({ "GET /api/build/boundary": boundaryView() }));
    await renderBuildWithProject();
    await waitFor(() =>
      expect(
        mock.mock.calls.some(([url]) => String(url).includes("/api/build/boundary?project_id=proj_1")),
      ).toBe(true),
    );
  });

  it("orders the boundary Project → repository → environment → model", async () => {
    // UX-BUILD-02 — the line named where a turn runs and not what answers it.
    stubFetch(
      baseRoutes({
        "GET /api/build/boundary": boundaryView({
          environment_name: "This computer",
          repo_id: "repo_1",
          repo_label: "app",
          repo_kind: "local",
          writable_root: "projects/app",
        }),
      }),
    );
    await renderBuildWithProject();
    await waitFor(() => expect(screen.getByText(/This computer/)).toBeInTheDocument());
    await fireEvent.click(screen.getByRole("button", { name: /^Context for this turn/ }));
    const inspector = await screen.findByRole("dialog", { name: "Context for this turn" });
    const labels = within(inspector)
      .getAllByRole("term")
      .map((term) => term.textContent?.trim());
    const order = ["Filed in", "Works in", "Repository", "Runs on", "Model"].map((label) =>
      labels.indexOf(label),
    );
    expect(order.every((index) => index >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((left, right) => left - right));
    expect(within(inspector).getByText(/may write in projects\/app/)).toBeInTheDocument();
    expect(within(inspector).getByText(/your default|chosen for this work/)).toBeInTheDocument();
  });

  it("says the project files the work and names the folder it runs in", async () => {
    // BUG-316 — "Working in <project>" promised a folder the turn never used:
    // a managed project's commands run at the workspace root.
    stubFetch(baseRoutes({ "GET /api/build/boundary": boundaryView({ works_in: "my-workspace" }) }));
    await renderBuildWithProject();
    const context = screen.getByRole("button", { name: /^Context for this turn/ });
    await fireEvent.click(context);
    const inspector = await screen.findByRole("dialog", { name: "Context for this turn" });
    expect(inspector).toHaveTextContent("Alpha");
    expect(inspector).toHaveTextContent("my-workspace");
    expect(document.querySelector(".project-boundary:not(.boundary-refusal)")).toBeNull();
    expect(screen.queryByText(/Working in/)).toBeNull();
  });

  it("names the project's own git folder on the repository button when none is picked (FIXED-1621)", async () => {
    stubFetch(baseRoutes({ "GET /api/build/boundary": boundaryView({ project_repo_label: "alpha-site" }) }));
    await renderBuildWithProject();
    await waitFor(() => expect(document.querySelector(".repo-name")).toHaveTextContent("alpha-site"));
    expect(document.querySelector(".repo-name")).not.toHaveTextContent("No repository");
  });

  it("says when the model leaves this machine", async () => {
    stubFetch(
      baseRoutes({
        "GET /api/build/boundary": boundaryView({
          model_profile_id: "anthropic-hosted",
          model: "claude-haiku-4-5-20251001",
          provider: "anthropic",
          model_off_machine: true,
        }),
      }),
    );
    await renderBuildWithProject();
    await fireEvent.click(await screen.findByRole("button", { name: /^Context for this turn/ }));
    const inspector = await screen.findByRole("dialog", { name: "Context for this turn" });
    expect(within(inspector).getAllByText(/leaves this machine/).length).toBeGreaterThan(0);
  });

  it("names the link that would stop the turn and where to fix it", async () => {
    stubFetch(
      baseRoutes({
        "GET /api/build/boundary": boundaryView({
          ready: false,
          model_ready: false,
          refusal: {
            step: "model",
            reason_code: "local_runtime_unreachable",
            summary: "Ollama is not running on this device.",
            remediation: "Start Ollama, then check again.",
            action_href: "#/models",
            action_label: "Open Models",
          },
        }),
      }),
    );
    await renderBuildWithProject();
    const line = await screen.findByTestId("boundary-refusal");
    expect(line).toHaveTextContent("Ollama is not running on this device.");
    expect(within(line).getByRole("link", { name: "Open Models" })).toHaveAttribute("href", "#/models");
  });

  it("says nothing rather than guessing when the boundary cannot be read", async () => {
    // Claiming a destination because a probe failed is the silent retarget this
    // row exists to prevent.
    stubFetch(baseRoutes({ "GET /api/build/boundary": { __status: 503 } }));
    await renderBuildWithProject();
    await waitFor(() => expect(screen.queryByText("Runs on")).toBeNull());
  });
});

// UX-CHAT-02 in Build — the closed evidence line counts what the turn read, as
// Chat's does. Found by the 2026-10-03 live round: a turn that read two files
// said only "5 calls".
describe("Build's turn evidence", () => {
  it("counts the sources a turn read beside its calls", async () => {
    const source = (id: string, path: string) => ({
      source_id: id,
      turn_id: "turn_1",
      ordinal: Number(id.slice(1)),
      kind: "file",
      title: path,
      locator: path,
      tool_name: "read_file",
      detail: "",
      attachment_id: "",
      openable: true,
    });
    stubFetch(
      baseRoutes({
        "GET /api/sessions/sess_build/sources": {
          session_id: "sess_build",
          sources: [source("s1", "pricing.py"), source("s2", "test_pricing.py")],
        },
      }),
    );
    streamPromptMock.mockImplementation(async (_body: unknown, onEvent: (ev: StreamEvent) => void) => {
      onEvent({
        kind: "tool",
        text: "",
        event_type: "tool_started",
        payload: { action_id: "act_1", tool_name: "read_file", status: "success", label: "Read file", action: "pricing.py" },
        response: null,
      } as StreamEvent);
      onEvent({ kind: "text_delta", text: "Fixed [s1].", event_type: "", payload: {}, response: null } as StreamEvent);
      onEvent({ kind: "final", text: "", event_type: "", payload: {}, response: finalResponse("Fixed [s1].") } as StreamEvent);
    });
    await renderBuildWithProject();
    await fireEvent.input(await screen.findByLabelText("Describe the change"), {
      target: { value: "Fix the pricing bug" },
    });
    await fireEvent.click(sendButton());
    expect(await screen.findByText(/1 call · 2 sources/)).toBeInTheDocument();
  });
});
