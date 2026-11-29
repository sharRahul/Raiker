<script lang="ts">
  import type { ProjectInstructionFilesView } from "../generated/apiContract";
  import { contract } from "../generated/apiContract";
  import { onPermissionsChanged } from "../permissionSync";
  import { isSendKeystroke, runningSendHint, sendHint } from "../sendKey";
  import { uiPrefs } from "../prefs.svelte";
  import { askConfirm } from "../confirm.svelte";
  import { shownInline } from "../inlineDecisions.svelte";
  import { failure, NOT_ANSWERING } from "../errorCopy";
  import { LARGE_PASTE_CHARS } from "../composerAttachments.svelte";
  import { pickableProjects } from "../projectLifecycle";
  import { workDraft } from "../workDraft.svelte";
  /**
   * Build — Raiker's coding workspace.
   *
   * One conversation, pointed at one repository, with the posture stated on the
   * composer instead of buried in settings. The three modes are the whole idea:
   *
   *   Plan  — research and propose; write capabilities are set to deny.
   *   Edit  — every change becomes a decision you accept or reject.
   *   Auto  — low-risk changes run; medium and up still wait for you.
   *
   * Each one is enforced by the runtime (per-capability decision modes plus the
   * per-turn planning option), not by prompt wording, so the label on the
   * composer is a claim the server will keep. Nothing on this page adds
   * authority: it composes the same governed prompt, approval, task, and project
   * surfaces the rest of the workspace uses.
   */
  import { onMount, tick, untrack } from "svelte";
  import { modelDecision, forgetSurfaceModel, rememberSurfaceModel, surfaceModel } from "../surfaceModel.svelte";
  import { setWorkProject, workProject } from "../workProject.svelte";
  import {
    clampExplorerWidth,
    DEFAULT_EXPLORER_WIDTH,
    MAX_EXPLORER_WIDTH,
    MIN_EXPLORER_WIDTH,
    readExplorerOpen,
    readExplorerWidth,
    rememberExplorerOpen,
    rememberExplorerWidth,
  } from "../buildExplorer";
  import Badge from "../components/Badge.svelte";
  import PostureControl from "../components/PostureControl.svelte";
  import ModelPicker from "../components/ModelPicker.svelte";
  import ModelReadinessStrip from "../components/ModelReadinessStrip.svelte";
  import BuildArtifactPane from "../components/BuildArtifactPane.svelte";
  import CodeExplorer from "../components/CodeExplorer.svelte";
  import EmptyState from "../components/EmptyState.svelte";
  import PageState from "../components/PageState.svelte";
  import Icon from "../components/Icon.svelte";
  import { goalTitle, requestGoalDraft } from "../goalHandoff";
  import AnswerParts from "../components/AnswerParts.svelte";
  import GuideLink from "../components/GuideLink.svelte";
  import RepoConnector from "../components/RepoConnector.svelte";
  import PlanChecklist from "../components/PlanChecklist.svelte";
  import ReasoningBlock from "../components/ReasoningBlock.svelte";
  import BuildOutcome from "../components/BuildOutcome.svelte";
  import BuildTargetChip from "../components/BuildTargetChip.svelte";
  import ToolActivity from "../components/ToolActivity.svelte";
  import { turnFailureMessage } from "../turnFailure";
  import { retryConfirmation, retryConsequence } from "../conversationCommands";
  import TurnEvidence from "../components/TurnEvidence.svelte";
  import TurnReceipt from "../components/TurnReceipt.svelte";
  import RewindPanel from "../components/RewindPanel.svelte";
  import TaskWorkspaceReview from "../components/TaskWorkspaceReview.svelte";
  import ExportConversationDialog from "../components/ExportConversationDialog.svelte";
  import DiffView from "../components/DiffView.svelte";
  import SourceChips from "../components/SourceChips.svelte";
  import SourceExcerptPanel from "../components/SourceExcerptPanel.svelte";
  import { densityGap, workSurface } from "../workSurface";
  import { api, ApiError, streamPrompt, streamResumeAfterApproval, streamResumePausedTurn } from "../api";
  import { ComposerLookups } from "../composerLookups.svelte";
  import { ApprovalReview } from "./build/approvalReview.svelte";
  import { InlineSources } from "./build/inlineSources.svelte";
  import {
    classifyResumeFailure,
    watchForResumableTurns,
    type ResumeWatcher,
  } from "../approvalResume";
  import type {
    AgentPlan,
    AgentResponse,
    CodeRepo,
    CodeReposView,
    CapabilityGate,
    ContextUsage,
    ExecutionBoundaryView,
    ExecutionEnvironment,
    ModelDecision,
    ProjectsList,
    SessionDetail,
    StreamEvent,
  } from "../apiTypes";
  import {
    APPROVED_PLAN_PROMPT,
    BUILD_WRITE_CAPABILITIES,
    buildMode,
    DEFAULT_BUILD_MODE,
    buildPrimaryAction,
    nextBuildMode,
    offerPlanApproval,
    repoPreamble,
    standingPostureNote,
    turnCapabilityModes,
    type BuildMode,
  } from "../buildModes";
  import { humanize, providerName, relativeTime } from "../format";
  import { modelName } from "../modelPresentation";
  import {
    attachmentChipsByTurn,
    mergeRestoredChips,
    parkedByTurn,
    restoredTurnCore,
    type ParkedApproval,
  } from "../conversationRestore";
  import { rememberSessionInRoute } from "../sessionRoute";
  import { forgetTurnInRoute, revealTurn } from "../turnAnchor";
  import { hasSteps, planFromEvent } from "../agentPlan";
  import { approvalBadge } from "../statusMaps";
  import AttachmentCard from "../components/AttachmentCard.svelte";
  import Composer from "../components/Composer.svelte";
  import ComposerAttach from "../components/ComposerAttach.svelte";
  import ComposerActionMenu from "../components/ComposerActionMenu.svelte";
  import ComposerContext from "../components/ComposerContext.svelte";
  import ContextMeterPopover from "../components/ContextMeterPopover.svelte";
  import ComposerAttachPanel from "../components/ComposerAttachPanel.svelte";
  import ComposerChips from "../components/ComposerChips.svelte";
  import SkillLinkNotice from "../components/SkillLinkNotice.svelte";
  import BuildModePicker from "../components/BuildModePicker.svelte";
  import TurnControl from "../components/TurnControl.svelte";
  import FollowUpPills from "../components/FollowUpPills.svelte";
  import RunSendButton from "../components/RunSendButton.svelte";
  import { commandsUnavailableReason } from "../commandAvailability";
  import { RunningTurn } from "../runningTurn.svelte";
  import CommandOutputPane from "../components/CommandOutputPane.svelte";
  import {
    focusFor,
    readWorkbenchOpen,
    readWorkbenchTab,
    rememberWorkbenchOpen,
    rememberWorkbenchTab,
    newlyRaisedApproval,
    type ArtifactTab,
  } from "../buildArtifacts";
  import { createAttachmentStore, type ComposerAttachment } from "../composerAttachments.svelte";
  import { takeDesignHandoff } from "../designHandoff.svelte";
  import { createFileDrop } from "../fileDrop.svelte";
  import ComposerMenu, { type MenuItem } from "../components/ComposerMenu.svelte";
  import MessageActions from "../components/MessageActions.svelte";
  import VoiceDictationControl, { type VoiceDictationHandle } from "../components/VoiceDictationControl.svelte";
  import ReadAloudButton from "../components/ReadAloudButton.svelte";
  import ShortcutSheet from "../components/ShortcutSheet.svelte";
  import InsightsSheet from "../components/InsightsSheet.svelte";
  import { compressNotice, latestSettledTurnId, threadInsights } from "../threadInsights";
  import {
    applyMention,
    autoGrow,
    matchCommands,
    mentionAt,
    slashFragment,
    stripSlashToken,
  } from "../composerCommands";
  import { composerMenu } from "../composerCapabilities";
  import { readReadiness, refreshReadCapabilities } from "../readCapabilities.svelte";
  import { collectText, groupPhases, summarizeEvent } from "../turnPhases";
  import { collectReasoning, hasRunningTool, stoppedAnswer, toolActivity, workingLine, type ToolCallRow, refusalFromFinal, type TurnRefusal } from "../chatPresentation";
  import { reportForegroundWork } from "../liveWork.svelte";
  import { announceResponseReady } from "../desktopNotice";
  import { delivery } from "../deliveryPolicy.svelte";
  import ClarifyCard from "../components/ClarifyCard.svelte";
  import { OWNER_QUESTION_TOOL } from "../clarify";
  import {
    citedSourceIds,
    renderableCitations,
    sentenceAround,
    sourcesForTurn,
  } from "../citations";
  import { allProfiles, chatProfiles, refreshModels, modelCatalogues, modelsKnown } from "../models.svelte";
  import { catalogueChoices } from "../modelCatalogue";
  import {
    activeComposerProfile,
    blocksSending,
    openModelSetup,
    readinessForSelection,
  } from "../modelReadiness.svelte";
  import {
    audioSessionCoordinator,
    inputModeForDraft,
    speechLanguagePreference,
    type SpeechLanguage,
  } from "../voice";
  import { activateModalDrawer, type DeactivateModalDrawer } from "../modalDrawer";


  /** What this mode is about, and how tightly it packs it. */
  const surface = workSurface("build");

  let {
    // BUG-242 — the conversation this surface was opened on, from the URL, so a
    // reload comes back to the stored session and the approvals it holds.
    sessionId: continuedSessionId = null,
    // MEM-08 — the exchange this link is pointing at inside that conversation.
    anchoredTurnId = null,
    projects = null,
    onProjectsChanged,
    // Build keeps its transcript when the owner navigates away — the view is
    // hidden, not unmounted — so anything it read once would otherwise stay as
    // it was. Knowing when it comes back is what lets repository state (and the
    // code map that follows the selected repository) be re-read rather than
    // shown as it stood before a visit to Permissions.
    visible = true,
  }: {
    sessionId?: string | null;
    anchoredTurnId?: string | null;
    projects?: ProjectsList | null;
    onProjectsChanged?: () => void;
    visible?: boolean;
  } = $props();

  // C16 — leaving the surface ends the turn's audio. See the matching comment in
  // ChatView: Build is hidden rather than unmounted, so the release has to be
  // driven by visibility instead of by an unmount hook that never fires.
  $effect(() => {
    if (!visible) audioSessionCoordinator.stopAll("route");
  });

  // QUI-P02 acceptance — the Auto posture line follows a permission changed in
  // another place or tab, without a reload.
  onMount(() =>
    onPermissionsChanged((kind) => {
      if (kind === "modes" || kind === "gates") void readStandingModes();
    }),
  );
  $effect(() => {
    if (!visible) return;
    void loadRepos();
    // The standing write permissions are what the Auto chip reports on, and a
    // visit to Permissions is exactly when they change — so they are re-read on
    // return rather than held as they stood when Build first mounted.
    void readStandingModes();
    void api.speechRuntime().then((view) => {
      speechRuntime = view.runtime.effective;
    }).catch(() => {});
    void api.settings().then((view) => {
      speechLanguage = speechLanguagePreference(view.settings["general.speech_language"]);
    }).catch(() => {});
  });

  interface BuildTurn {
    id: number;
    prompt: string;
    mode: BuildMode;
    /** What this turn carried, shown back the way the composer showed it. */
    attachments: ComposerAttachment[];
    events: StreamEvent[];
    response: AgentResponse | null;
    preflightRefused?: boolean;
    streaming: boolean;
    error: string | null;
    // BUG-24 — the same parked-turn presentation Chat uses, so a decision made
    // in either surface reads identically in both.
    resumeState?: "waiting" | "continuing" | "elsewhere" | null;
    resumeNote?: string | null;
    // BUG-215/BUG-242 — a turn rebuilt from the record has no stream to read its
    // working from, so it carries the kept text and how much there was. The pair
    // is what keeps a reopened turn honest: none produced, or produced and not
    // retained, are different statements.
    retainedReasoning?: string | null;
    reasoningChars?: number;
    // DEC-22 step 3 — the earlier turn this one asked again, when it was a Retry.
    retryOf?: string | null;
    // Refused before sending (an execution profile, a RAIKER.md to review).
    refusal?: TurnRefusal | null;
    // RU-14 — parked at a safe boundary by Pause; Resume re-enters this turn.
    pausedId?: string | null;
  }

  // BUG-35 — Build carries files too. Same store, same limits, same governed
  // upload path as Chat: a stack trace, a failing screenshot or a spec document
  // is exactly what you want to hand a coding agent, and until now this
  // composer had no way to hand it one.
  const attachStore = createAttachmentStore();
  // DW-11 — a handoff made in Design arrives here once, as an attached
  // document: context for the next turn, never a grant.
  onMount(() => {
    const handoff = takeDesignHandoff();
    if (handoff !== null && !attachStore.full) attachStore.set([...attachStore.items, handoff]);
  });
  // A file dropped on the composer is attached to the next turn, exactly as if
  // it had been picked from the attach panel (BUG-252).
  const composerDrop = createFileDrop({
    onFiles: (files) => void attachStore.acceptFiles(files),
    enabled: () => !streaming && !attachStore.full,
  });
  async function onComposerPaste(event: ClipboardEvent) {
    if (streaming || attachStore.uploading || attachStore.full) return;
    const files = event.clipboardData?.files;
    if (files?.length) {
      event.preventDefault();
      await attachStore.acceptFiles(files);
      return;
    }
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (text.length < LARGE_PASTE_CHARS) return;
    event.preventDefault();
    const targetDraft = draft;
    const original = targetDraft.text;
    const start = promptEl?.selectionStart ?? original.length;
    const end = promptEl?.selectionEnd ?? start;
    if (!(await attachStore.attachPastedText(text))) {
      targetDraft.text = targetDraft.text === original
        ? original.slice(0, start) + text + original.slice(end)
        : targetDraft.text + text;
    }
  }
  let attachControl = $state<ComposerAttach | undefined>();
  let attachOpen = $state(false);

  const projectId = $derived(workProject());
  const draft = $derived(workDraft(projectId, "build"));
  let speechLanguage = $state<SpeechLanguage>("auto");
  // BUG-256 — which speech runtime dictation will use. Read once on mount and
  // defaulted to the browser, so a composer that cannot reach the host still
  // offers dictation rather than nothing.
  let speechRuntime = $state<"unavailable" | "local">("unavailable");
  let voiceControl = $state<VoiceDictationHandle | undefined>();
  let voiceDictated = $state(false);
  let voiceTypedBefore = $state(false);
  let voiceEditedAfter = $state(false);
  let voiceProvenanceSnapshot = { dictated: false, typedBefore: false, editedAfter: false };
  let promptSelectionStart = $state(0);
  let promptSelectionEnd = $state(0);
  let turns = $state<BuildTurn[]>([]);
  let streaming = $state(false);
  // Bumped when a turn ends, so the sandbox review rereads the task copy.
  let sandboxRefresh = $state(0);
  // B17/C13, 03 execution states — Stop, follow-ups and the running clock.
  const runningTurn = new RunningTurn();
  let sessionId = $state<string | null>(null);
  // Build runs the same governed turns as Chat against the same providers, so
  // it gets the same read-only context and spend panel rather than a variant.
  let contextOpen = $state(false);
  let contextControlEl: HTMLDivElement | undefined = $state();
  let contextUsage = $state<ContextUsage | null>(null);
  // Roughly four characters per token — a deliberately coarse local fallback,
  // always labelled as an estimate, used only until the server reports real
  // provider usage for this session.
  const estimatedContextTokens = $derived(
    Math.ceil(
      (draft.text.length +
        turns.reduce(
          (total, turn) => total + turn.prompt.length + (turn.response?.message?.length ?? 0),
          0,
        )) /
        4,
    ),
  );

  // ── C6/C4: the turn source ledger ─────────────────────────────────────────
  //
  // Build reads the same material Chat does and receives the same `cite_as`
  // markers, so it owes the same account of where an answer came from. Build has
  // no inspector pane (B13/B14), so a cited source opens inline, under the
  // answer that cited it, rather than in a pane that does not exist.
  // UX-BUILD-01 — the ledger and the inline excerpt are one small state
  // machine with one owner (see `./build/inlineSources.svelte.ts`).
  const sources = new InlineSources(() => sessionId);

  async function refreshContextUsage() {
    if (sessionId === null) {
      contextUsage = null;
      return;
    }
    try {
      contextUsage = await api.sessionContextUsage(sessionId);
    } catch {
      contextUsage = null;
    }
  }
  let nextId = 1;

  // ── BUG-242: restoring the conversation the URL names ─────────────────
  //
  // Same shape as Chat, over the same governed session read. A restored turn
  // carries what is persisted — the prompt, the answer, the status, the tool
  // rows and the retained working — and nothing that only existed on the
  // stream. `mode` is not part of the record: the chip on a reopened turn shows
  // the mode the composer is set to, which is the honest reading of a posture
  // that is chosen per turn and never stored.
  let historyError = $state<string | null>(null);
  let historyLoading = $state(false);

  async function loadHistory(id: string) {
    historyLoading = true;
    sources.close();
    // B18 — a preflight belongs to one conversation. Left open across a load
    // it would describe a checkpoint from a conversation no longer on screen.
    rewindCheckpointId = null;
    landedAnchor = null;
    try {
      const detail = await api.session(id);
      const parked = parkedByTurn(detail);
      // Number the restored turns from 1 so the next turn continues after
      // them; resetting after the map reused a restored turn's id (a
      // duplicate key that stopped the transcript drawing).
      nextId = 1;
      turns = detail.turns.map((t) => restoredTurn(t, id, parked.get(t.turn_id)));
      // FIXED-1427 — the transcript is on screen now. The reads below fill in
      // chips, sources and recall; holding the loading line through them left
      // "Loading conversation…" above a conversation that had already drawn.
      historyLoading = false;
      void restorePausedTurns(id);
      await restoreAttachmentChips(id);
      await sources.refresh(id);
      await review.load();
      // MEM-08 — a link that named an exchange lands on it, through the effect
      // below rather than here, so a second link into the same conversation is
      // honoured too.
      if (anchoredTurnId === null || anchoredTurnId === "") void scrollToEnd();
    } catch (e) {
      historyError = failure(
        "This conversation did not load",
        "Nothing in it was changed.",
        "Reload the page, or open it again from Chats.",
        e,
      );
    } finally {
      historyLoading = false;
    }
  }

  function restoredTurn(
    t: SessionDetail["turns"][number],
    id: string,
    parked?: ParkedApproval,
  ): BuildTurn {
    return { id: nextId++, mode, ...restoredTurnCore(t, id, parked) };
  }

  async function restoreAttachmentChips(id: string) {
    let files;
    try {
      files = (await api.sessionAttachments(id)).files;
    } catch {
      // Chips are a convenience; losing them must not cost the transcript.
      return;
    }
    turns = mergeRestoredChips(turns, attachmentChipsByTurn(files));
  }

  $effect(() => {
    if (continuedSessionId === null) return;
    const id = continuedSessionId;
    // Only the prop may retrigger this — see the matching comment in Chat.
    untrack(() => {
      sessionId = id;
      void loadHistory(id);
    });
  });

  // The address bar follows the open conversation, so a reload comes back to
  // it. Only the surface on screen writes: Build and Chat stay mounted behind
  // each other.
  $effect(() => {
    if (!visible) return;
    rememberSessionInRoute("build", sessionId);
  });

  let scrollEl: HTMLDivElement | undefined = $state();
  let promptEl: HTMLTextAreaElement | undefined = $state();

  // ── Posture ──────────────────────────────────────────────────────────
  // BUG-70 — the mode is this conversation's own posture and nothing more. It
  // rides with each prompt as `capability_modes` and is applied to that turn;
  // it never writes the owner's standing decision modes, so pressing a chip has
  // no effect on Chat, Tasks, or any later session. There is therefore nothing
  // to "apply" and nothing that can be refused: the composer shows the mode it
  // will send.
  let mode = $state<BuildMode>(DEFAULT_BUILD_MODE);
  // Beta plan §1 — Run (Auto) needs commands; Plan and Propose do not. Where
  // the selected environment cannot run them, Run stays visible but disabled,
  // with the reason as its tooltip. An unread environment blocks nothing.
  let runEnvironment = $state<ExecutionEnvironment | null>(null);
  onMount(() => {
    void api
      .executionEnvironments()
      .then((view) => (runEnvironment = view.environments.find((item) => item.selected) ?? null))
      .catch(() => (runEnvironment = null));
  });
  const runRefusal = $derived(mode === "auto" ? commandsUnavailableReason(runEnvironment) : null);
  // The owner's standing write permissions, read only so the composer can say
  // what Auto will actually amount to. Never written from this page.
  let standingModes = $state<Record<string, string> | null>(null);
  /** True until the first standing-permissions read answers, either way. */
  let standingPending = $state(true);
  const standingNote = $derived(standingPostureNote(mode, standingModes, standingPending));
  const standingNeedsAttention = $derived(
    standingModes === null || BUILD_WRITE_CAPABILITIES.some(
      (capability) => !["allow", "auto"].includes(standingModes?.[capability] ?? ""),
    ),
  );

  // ── Repository ───────────────────────────────────────────────────────
  let repos = $state<CodeReposView | null>(null);
  let reposOpen = $state(false);
  const activeRepo = $derived<CodeRepo | null>(
    repos?.repos.find((repo) => repo.repo_id === repos?.selected_repo_id) ?? null,
  );

  // ── File explorer (B13) ───────────────────────────────────────────────
  // Only a local folder has files on this machine. A GitHub repository is a
  // coordinate, so the control is offered and says why it is empty rather than
  // being hidden — a missing button reads as a missing feature.
  let filesOpen = $state(false);
  let filesWidth = $state(DEFAULT_EXPLORER_WIDTH);
  let filesElement = $state<HTMLElement>();
  let filesTrigger = $state<HTMLElement | null>(null);
  let deactivateFiles: DeactivateModalDrawer | null = null;
  let resizing = $state(false);

  function closeFiles(restoreFocus = true) {
    deactivateFiles?.(restoreFocus);
    deactivateFiles = null;
    filesOpen = false;
    rememberExplorerOpen(false);
  }

  function toggleFiles(event: MouseEvent) {
    filesTrigger = event.currentTarget as HTMLElement;
    if (filesOpen) closeFiles(true);
    else {
      filesOpen = true;
      rememberExplorerOpen(true);
    }
  }

  /** Drag the divider. Pointer capture keeps the drag alive over the transcript. */
  function startResize(event: PointerEvent) {
    if (compactRail) return;
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    resizing = true;
    const origin = event.clientX;
    const start = filesWidth;
    const move = (moved: PointerEvent) => {
      filesWidth = clampExplorerWidth(start + (moved.clientX - origin));
    };
    const done = () => {
      resizing = false;
      handle.releasePointerCapture(event.pointerId);
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", done);
      handle.removeEventListener("pointercancel", done);
      rememberExplorerWidth(filesWidth);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", done);
    handle.addEventListener("pointercancel", done);
  }

  /** The keyboard's half of the same control, so resizing is not pointer-only. */
  function resizeByKey(event: KeyboardEvent) {
    const step = event.shiftKey ? 48 : 16;
    if (event.key === "ArrowLeft") filesWidth = clampExplorerWidth(filesWidth - step);
    else if (event.key === "ArrowRight") filesWidth = clampExplorerWidth(filesWidth + step);
    else if (event.key === "Home") filesWidth = MIN_EXPLORER_WIDTH;
    else if (event.key === "End") filesWidth = MAX_EXPLORER_WIDTH;
    else return;
    event.preventDefault();
    rememberExplorerWidth(filesWidth);
  }

  $effect(() => {
    if (!visible && filesOpen) closeFiles(false);
  });

  $effect(() => {
    if (!compactRail || !filesOpen || filesElement === undefined) return;
    const shellBackground = Array.from(document.querySelectorAll<HTMLElement>(".topbar, .sidebar"));
    deactivateFiles = activateModalDrawer({
      id: "build-files",
      container: filesElement,
      returnFocusTo: filesTrigger,
      backgroundElements:
        buildMainElement === undefined
          ? shellBackground
          : [buildMainElement, ...shellBackground],
      onDismiss: () => closeFiles(true),
    });
    return () => {
      deactivateFiles?.(false);
      deactivateFiles = null;
    };
  });

  // ── Side rail ────────────────────────────────────────────────────────
  let railOpen = $state(false);
  let compactRail = $state(false);
  let railElement = $state<HTMLElement>();
  let buildMainElement = $state<HTMLElement>();
  let railTrigger = $state<HTMLElement | null>(null);
  let deactivateRail: DeactivateModalDrawer | null = null;

  function closeRail(restoreFocus = true) {
    deactivateRail?.(restoreFocus);
    deactivateRail = null;
    railOpen = false;
  }

  function toggleRail(event: MouseEvent) {
    railTrigger = event.currentTarget as HTMLElement;
    if (runsShowing) {
      closeRail(true);
      return;
    }
    // The control says "Background work", so that is the view it opens on —
    // and if the pane is already open on something else, it switches rather
    // than closing a pane the owner opened for another reason.
    railOpen = true;
    focusArtifact("background-work");
  }

  /**
   * The terminal control opens the workbench on the terminal.
   *
   * It names a view: pressing it again closes the terminal rather than the
   * workbench, because the owner asked about the terminal and not about the
   * column it happens to live in.
   */
  function toggleTerminal(event: MouseEvent) {
    railTrigger = event.currentTarget as HTMLElement;
    if (terminalShowing) {
      // The control is named for the terminal, so pressing it again puts the
      // terminal away — including the column it was the only thing in. Leaving
      // an empty workbench behind would be the button doing something other
      // than what it says.
      commandPaneOpen = false;
      closeRail(true);
      return;
    }
    commandPaneOpen = true;
    if (!compactRail) railOpen = true;
    focusArtifact("command-started");
  }

  $effect(() => {
    if (!visible && railOpen) closeRail(false);
  });

  /*
   * UX-BUILD-03 — approval review overrides the normal inspector.
   *
   * Narrow, the workbench and the explorer are modal drawers over the
   * transcript, which is where an approval is reviewed. When a new one is
   * raised they step aside; the tab and the explorer's place are kept, so the
   * owner returns to exactly what they had open. Wide, nothing covers the
   * transcript and nothing moves.
   */
  let approvalIdsSeen: string[] = [];
  $effect(() => {
    const ids = review.approvals.map((approval) => approval.approval_id);
    const raised = newlyRaisedApproval(approvalIdsSeen, ids);
    approvalIdsSeen = ids;
    if (!raised || !compactRail) return;
    untrack(() => {
      if (railOpen) closeRail(false);
      if (filesOpen) {
        // Not `closeFiles`: that records the explorer as closed, and stepping
        // aside for an approval is not the owner choosing to close it.
        deactivateFiles?.(false);
        deactivateFiles = null;
        filesOpen = false;
      }
    });
  });

  $effect(() => {
    if (!compactRail || !railOpen || railElement === undefined) return;
    const shellBackground = Array.from(document.querySelectorAll<HTMLElement>(".topbar, .sidebar"));
    deactivateRail = activateModalDrawer({
      id: "build-background",
      container: railElement,
      returnFocusTo: railTrigger,
      backgroundElements: buildMainElement === undefined ? shellBackground : [buildMainElement, ...shellBackground],
      onDismiss: () => closeRail(true),
    });
    return () => {
      deactivateRail?.(false);
      deactivateRail = null;
    };
  });

  // ── The agent's plan (B6) ────────────────────────────────────────────
  // A long change had no visible spine: the transcript looked identical on
  // step two and step nine. The checklist is the model's own `update_plan`
  // output, updated live from the stream and re-read on load so a reload or a
  // second tab does not start blank.
  let plan = $state<AgentPlan | null>(null);
  let planCollapsed = $state(false);

  async function loadPlan() {
    if (sessionId === null) {
      plan = null;
      return;
    }
    try {
      const stored = await api.sessionPlan(sessionId);
      plan = hasSteps(stored) ? stored : null;
    } catch {
      // A plan is context, never a precondition: failing to read one leaves
      // the workspace exactly as usable as it was before B6.
      plan = null;
    }
  }

  // ── Project selection ────────────────────────────────────────────────
  // Build owns its project, and a project is required before work can start.
  // That is not a UI preference: the selection *is* the execution boundary —
  // the files, memories and conversations the turn may retrieve — so a Build
  // session with no project has no boundary to run inside, and nothing set on
  // another page may change the boundary without this page saying so.
  //
  // The choice is remembered locally so returning to Build resumes where the
  // owner left off, and it cannot change mid-turn.
  // the shared Work project, so choosing one here reaches Chat and
  // Design too rather than being re-chosen on each surface.

  // A remembered id that no longer names an owned project must not silently
  // stand as a boundary. Resolving it against the loaded list is what turns a
  // stale preference back into "no project selected".
  const selectedProject = $derived(
    projects?.projects.find((project) => project.project_id === projectId) ?? null,
  );
  const projectReady = $derived(projectId !== "" && selectedProject !== null);

  /** BUG-355 — this Build request, as a goal's intake in Work › Goals, bound to this project. */
  function makeGoal(prompt: string) {
    requestGoalDraft({
      title: goalTitle(prompt),
      objective: prompt,
      fromTitle: selectedProject ? `Build · ${selectedProject.name}` : "Build",
      projectId: projectId || null,
    });
    window.location.hash = "#/work?tab=goals";
  }
  // QUI-F04 — a Build turn being written shows in the top bar's live work line.
  $effect(() => {
    if (!streaming) {
      reportForegroundWork("build", null);
      return;
    }
    const running = [...turns].reverse().find((turn) => turn.streaming);
    const step = running ? workingLine(toolActivity(running.events)) : "";
    reportForegroundWork("build", {
      label: selectedProject ? `Build · ${selectedProject.name}` : "Build",
      step: step || "Writing the answer",
      href: sessionId === null ? "#/build" : `#/build?session=${encodeURIComponent(sessionId)}`,
      waiting: step.startsWith("Waiting for your"),
    });
  });
  $effect(() => () => reportForegroundWork("build", null));
  // 03 execution states — the same running bar Chat has, from this turn's events.
  const runningSteps = $derived.by(() => {
    const running = [...turns].reverse().find((turn) => turn.streaming);
    return running ? toolActivity(running.events) : [];
  });
  let runningEvents: StreamEvent[] = [];
  $effect(() => {
    runningTurn.sessionId = sessionId;
    // A follow-up typed before a new chat knew its id goes now.
    if (sessionId !== null) void runningTurn.flush();
  });
  $effect(() => {
    const running = [...turns].reverse().find((turn) => turn.streaming);
    if (!running) return;
    runningEvents = running.events;
    runningTurn.observe(running.events);
  });
  let turnWasRunning = false;
  let pauseNotice = $state<string | null>(null);
  $effect(() => {
    const now = streaming;
    if (now && !turnWasRunning) {
      pauseNotice = null;
      runningTurn.begin();
    }
    if (!now && turnWasRunning) {
      runningTurn.observe(runningEvents);
      // RU-14 — as in Chat: a pause that arrived while the last answer was
      // being written had no boundary left to park at; say so.
      const last = turns[turns.length - 1];
      if (runningTurn.pausing && last !== undefined && !last.pausedId) {
        pauseNotice = "The turn finished before its next safe boundary, so there was nothing left to pause.";
      }
      runningTurn.end();
    }
    turnWasRunning = now;
  });
  // QUI-F05 — *Response ready*: the turn this page ran has its answer while
  // Raiker is in the background. A parked turn is announced by its own notice.
  let wasStreaming = false;
  $effect(() => {
    const now = streaming;
    if (wasStreaming && !now) {
      const last = turns[turns.length - 1];
      if (last?.response && !last.preflightRefused && last.response.status !== "needs_approval") {
        announceResponseReady((selectedProject ? `Build · ${selectedProject.name}` : "Build"), `#/build?session=${encodeURIComponent(last.response.session_id)}`, `response-${last.response.turn_id}`, delivery.current?.quiet_hours.active ?? false);
      }
    }
    wasStreaming = now;
  });

  /**
   * COMPOSER-02/03/04/08 — Build's two entry points.
   *
   * Build may carry more than Chat, and does: the object of work is code and
   * execution, so the mode picker stays on the bar because it changes what the
   * next press is allowed to do, and the repository and project are named in
   * the context line because a turn that runs commands must say where. What
   * left the bar is what Chat's left: the attach control, the dictation
   * trigger, and a project select for a choice that changes every few days.
   *
   * Build's menus carry two entries Chat's do not — mentioning a file from the
   * code map, and running a command in the governed terminal — because they are
   * the two things that only mean something here. Both are gated, and a gate
   * that is off is listed with its reason rather than hidden.
   */
  let composerGates = $state<CapabilityGate[]>([]);
  const HANDLED = new Set([
    "attach-file",
    "project-files",
    "mention-file",
    "set-project",
    "dictate",
    "web-search",
    "web-read",
    "web-extract",
    "weather",
    "run-command",
    "use-mcp",
    "use-connector",
    "create-task",
    "schedule",
    "use-memory",
  ]);
  // As in Chat: readiness from the one shared snapshot, so
  // Build and Chat cannot describe the same capability differently.
  const readiness = $derived(readReadiness());
  const addItems = $derived(composerMenu("add", "build", composerGates, HANDLED, readiness));
  const toolItems = $derived(
    composerMenu("tools", "build", composerGates, HANDLED, readiness),
  );

  const TOOL_ROUTES: Record<string, string> = {
    "web-search": "#/capabilities",
    "web-read": "#/capabilities",
    "web-extract": "#/capabilities",
    weather: "#/settings?tab=general",
    "use-mcp": "#/connections?tab=advanced&kind=mcp",
    "use-connector": "#/connections?tab=services",
    "create-task": "#/tasks",
    schedule: "#/tasks",
    "use-memory": "#/memory",
  };

  /** Open state for the project chooser the `+` menu reveals. */
  let projectPickerOpen = $state(false);

  function runComposerAction(id: string) {
    if (id === "attach-file" || id === "project-files") {
      attachOpen = true;
      return;
    }
    if (id === "dictate") {
      voiceControl?.begin();
      return;
    }
    if (id === "set-project") {
      projectPickerOpen = true;
      return;
    }
    if (id === "mention-file") {
      // The same menu `@` opens, reached without knowing the shortcut. The
      // accelerator stays; COMPOSER-13's rule is that syntax is a shortcut to
      // something discoverable, not the only way to reach it.
      draft.text = `${draft.text}@`;
      promptEl?.focus();
      onPromptInput();
      return;
    }
    if (id === "run-command") {
      commandPaneOpen = true;
      return;
    }
    const route = TOOL_ROUTES[id];
    if (route !== undefined) window.location.hash = route;
  }

  /**
   * COMPOSER-06/COMPOSER-08 — where this turn runs, as one line.
   *
   * Build's version names the repository, because a turn that may edit files or
   * run commands has to say which tree it is pointed at, and that was carried
   * by a separate header control the composer could not see.
   */
  /**
   * The token count this turn carries, provider-reported once a turn has run
   * and locally estimated before that. The same precedence the context meter
   * uses, so the line and the panel it opens cannot disagree.
   */
  const usedTokens = $derived(
    contextUsage?.usage_source === "provider" && contextUsage.used_tokens !== null
      ? contextUsage.used_tokens
      : estimatedContextTokens,
  );

  /** "12.4k" rather than "12,431" — a summary line has one line of room. */
  function compactTokens(count: number): string {
    if (count < 1000) return String(count);
    if (count < 1_000_000) return `${(count / 1000).toFixed(count < 10_000 ? 1 : 0)}k`;
    return `${(count / 1_000_000).toFixed(1)}M`;
  }

  const contextPercent = $derived.by(() => {
    const window_ =
      contextUsage?.context_window_tokens ?? activeProfile?.context_window_tokens ?? null;
    if (!window_) return null;
    const used = contextUsage?.used_tokens ?? estimatedContextTokens;
    return Math.min(100, (used / window_) * 100);
  });

  /*
   * REM-BUILD-02 — where the work would run, in the boundary summary rather
   * than on a separate page.
   *
   * Build's context line named the Project, the repository and the attachments
   * — everything about *what* the turn touches and nothing about *where* it
   * executes. Those are one execution context, and the review's point is that
   * simplifying it must make a wrong-destination write less likely rather than
   * more: an owner who changed their execution environment and came back to a
   * half-written prompt had no way to see it from here.
   *
   * A read that fails leaves it `null`, and the fact is then absent rather
   * than guessed — claiming "Local" because a probe timed out is exactly the
   * silent retarget this row exists to prevent.
   *
   * DEC-06 step 1 — the whole line now comes from one server read,
   * `GET /api/build/boundary`, resolved from the same stored selections a
   * turn reads. Build used to assemble it from three reads and its own state,
   * so the sentence was the browser's opinion of the boundary. The selectors
   * on this page *propose* (the project travels with the read; repository,
   * environment and model are saved by their own routes) and this re-reads
   * after each of them. A response older than the latest request is dropped.
   */
  let boundary = $state<ExecutionBoundaryView | null>(null);
  let boundaryRequest = 0;

  async function loadBoundary() {
    const request = ++boundaryRequest;
    try {
      const answer = await api.buildBoundary(projectId || null);
      if (request === boundaryRequest) boundary = answer;
    } catch {
      if (request === boundaryRequest) boundary = null;
    }
  }

  // UX-BUILD-02 — `$derived.by`, because the model fact reads the composer's
  // model state, which is declared further down this script.
  /*
   * RAIKER.md — which instruction files this project's Build turns follow, read
   * whenever the project changes and after each turn (a file can change on
   * disk between turns). Shown only when the project uses file instructions;
   * a file that needs review also reaches the one-line summary, because the
   * next turn will wait for it.
   */
  let instructionFiles = $state<ProjectInstructionFilesView | null>(null);
  let instructionSeq = 0;
  async function loadInstructionFiles(projectId: string | null | undefined) {
    const seq = ++instructionSeq;
    if (!projectId) {
      instructionFiles = null;
      return;
    }
    try {
      const view = await contract.getProjectInstructionFiles(projectId);
      if (seq === instructionSeq) instructionFiles = view;
    } catch {
      if (seq === instructionSeq) instructionFiles = null;
    }
  }
  $effect(() => {
    void loadInstructionFiles(boundary?.project_id);
  });
  const instructionFact = $derived.by(() => {
    const view = instructionFiles;
    if (!view || !view.enabled || view.project_id !== boundary?.project_id) return [];
    const loaded = view.sources.filter((source) => source.state === "approved").map((source) => source.label);
    const waiting = view.sources.filter((source) => !["approved", "absent", "empty", "disabled"].includes(source.state));
    const value = [
      loaded.length > 0 ? `In use: ${loaded.join(", ")}` : "None in use",
      ...waiting.map((source) => `${source.label}: ${source.reason}`),
    ].join(" · ");
    return [
      {
        label: "Instruction files",
        value,
        ...(waiting.length > 0 ? { short: "RAIKER.md needs review" } : {}),
        href: `#/projects?project=${encodeURIComponent(view.project_id)}`,
        action: waiting.length > 0 ? "Review" : "Open project",
      },
    ];
  });

  const contextFacts = $derived.by(() => [
    ...(boundary?.project_id && boundary.project_name
      ? [
          /*
           * UX-BUILD-05 — the link goes to this project, not to the list of
           * them. Naming the project and then opening a page where the owner
           * has to find it again is the weak return path the review names; the
           * id is already here, so the link can carry it.
           */
          {
            // BUG-316 — the project is where this conversation is filed, not
            // the folder its commands start in; that is the next fact.
            label: "Filed in",
            value: boundary.project_name,
            short: boundary.project_name,
            href: `#/projects?project=${encodeURIComponent(boundary.project_id)}`,
            action: "Open project work",
          },
        ]
      : []),
    ...(boundary?.works_in
      ? [
          {
            label: "Works in",
            value: boundary.works_in,
            short: boundary.works_in,
          },
        ]
      : []),
    ...(boundary?.repo_label
      ? [
          {
            label: "Repository",
            value:
              boundary.writable_root !== null
                ? `${boundary.repo_label} — may write in ${boundary.writable_root}`
                : boundary.repo_label,
            short: boundary.repo_label,
          },
        ]
      : []),
    ...(boundary?.environment_name
      ? [
          {
            label: "Runs on",
            value: `${boundary.environment_name}${boundary.environment_available ? "" : " — setup required"}`,
            short: boundary.environment_name,
            href: "#/settings?tab=advanced&kind=runtime",
            action: "Change",
          },
        ]
      : []),
    /*
     * UX-BUILD-02 — the last link of the boundary: Project → repository →
     * environment → model. The line named where a turn runs and not what
     * answers it, so the one fact that decides whether a prompt leaves this
     * machine was only on the picker. No `short`: the picker beside the line
     * already prints the name, and saying it twice on one bar is noise. The
     * inspector says whether it is the default or this work's own choice, and
     * names a fallback rather than letting it stand in silently.
     */
    ...(boundary?.model && boundary.provider
      ? [
          {
            label: "Model",
            value:
              `${modelName(boundary.model)} · ${providerName(boundary.provider)}` +
              (modelProfile !== "" ? " — chosen for this work" : " — your default") +
              (boundary.model_source === "fallback" ? " — standing in for your choice" : "") +
              (boundary.model_off_machine === true ? " — leaves this machine" : ""),
            href: "#/models",
            action: "Models",
          },
        ]
      : []),
    ...(attachStore.items.length > 0
      ? [
          {
            label: "Attached",
            value: attachStore.items.map((item) => item.label).join(", "),
            short: `${attachStore.items.length} file${attachStore.items.length === 1 ? "" : "s"}`,
          },
        ]
      : []),
    // The conversation's own size, once there is one. Without this the line
    // disappears entirely on a model that reports no context window — which is
    // a real state, and one the ring this replaces at least said out loud
    // ("capacity unknown"). How much is in play is true and useful whether or
    // not the window it is measured against is known.
    ...(usedTokens > 0
      ? [
          {
            label: "Conversation",
            value: `${usedTokens.toLocaleString()} tokens in context`,
            short: contextPercent === null ? `${compactTokens(usedTokens)} tokens` : undefined,
          },
        ]
      : []),
    ...instructionFact,
  ]);
  let pendingProjectId: string | null = null;
  let projectNotice = $state<string | null>(null);

  // ── Approvals raised by this conversation ────────────────────────────

  let modelProfile = $state("");
  let model = $state("");
  /** Whether the owner chose a model in this composer (Default included). */
  let modelPicked = false;
  /**
   * The authoritative answer for this surface.
   *
   * `null` until the first read, and `null` again if that read fails: the
   * composer renders identically without it, minus the line explaining a
   * fallback. A model control that will not draw because a status endpoint is
   * down is worse for the owner than one that simply says less.
   */
  let decision = $state<ModelDecision | null>(null);
  let reasoningEffort = $state("");
  // One reactive view of the shared model store; refreshes live when the
  // Models page connects a provider or selects a model, without a remount.
  const profiles = $derived(chatProfiles());
  const selectedProfile = $derived(profiles.find((profile) => profile.selected) ?? null);
  // BUG-314 — the bound pair as the picker reads it, so a searched model is
  // described as itself and not as the default.
  const activeProfile = $derived(activeComposerProfile(profiles, modelProfile, model, allProfiles()));
  const modelReadiness = $derived(readinessForSelection(activeProfile, catalogueChoices(profiles, modelCatalogues()).length));
  // BUG-238 — a stale observation never blocks: the server re-checks it
  // before admitting the turn, so the only thing that stops a send is a
  // model problem the owner can actually fix.
  const modelBlocked = $derived(blocksSending(modelReadiness));
  // BUG-207 slice B — a provider declares reasoning as an *effort* (OpenAI:
  // low/medium/high) or as a *mode* (Anthropic: adaptive). Offering only the
  // first meant the provider that ships in the box had no reasoning control at
  // all, which is why the extended thinking the runtime asks for was never
  // asked for. Both are offered, and neither is invented: an empty list means
  // this profile declares no reasoning setting and the control is absent.
  const reasoningEfforts = $derived(
    activeProfile?.supports_reasoning === true
      ? [
          ...(activeProfile.supports_reasoning_effort === true
            ? (activeProfile.reasoning_effort_values ?? [])
            : []),
          ...(activeProfile.reasoning_modes ?? []),
        ]
      : [],
  );

  onMount(() => {
    const railQuery = typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 1023px)")
      : null;
    const updateRailMode = () => { compactRail = railQuery?.matches ?? false; };
    updateRailMode();
    railQuery?.addEventListener("change", updateRailMode);
    // B13 — the explorer opens where it was left, at the width it was left,
    // but never as a drawer over a narrow window nobody asked to open.
    filesWidth = readExplorerWidth();
    filesOpen = readExplorerOpen() && !compactRail;
    // REM-BUILD-01 — and the workbench does the same: the view the owner was
    // reading is the view they come back to. Never as a drawer over a narrow
    // window nobody asked to open, for the same reason the explorer is not.
    artifactTab = readWorkbenchTab();
    railOpen = readWorkbenchOpen() && !compactRail;
    void loadRepos();
    void refreshModels();
    // Build keeps its own model. Coding work and conversation rarely want the
    // same one, and before this both surfaces shared the global default.
    void surfaceModel("build").then((remembered) => {
      // The owner's own pick wins over this late read — including the
      // Default row, which leaves `modelProfile` empty (found live 2026-11-19:
      // choosing Default was replaced a second later by the remembered model).
      if (remembered === null || modelProfile || modelPicked) return;
      modelProfile = remembered.profileId;
      model = remembered.model;
    });
    // What is selected here, what will actually run, and why they
    // differ when they do. Read once per mount; the picker keeps an
    // unavailable selection visible rather than re-rendering as the fallback.
    void modelDecision("build").then((answer) => (decision = answer));
    void readStandingModes();
    const onCompose = (event: Event) => {
      const detail = (event as CustomEvent<{
        text: string;
        profileId?: string;
        model?: string;
        attachments?: ComposerAttachment[];
      }>).detail;
      if (!detail?.text.trim()) return;
      draft.text = detail.text;
      modelProfile = detail.profileId ?? "";
      model = detail.model ?? "";
      // Same handoff contract as Chat: files picked in the Workbench composer
      // arrive here as references, already uploaded and governed.
      if (detail.attachments?.length) attachStore.set([...detail.attachments]);
    };
    window.addEventListener("raiker:build-compose", onCompose);
    return () => {
      railQuery?.removeEventListener("change", updateRailMode);
      deactivateRail?.(false);
      window.removeEventListener("raiker:build-compose", onCompose);
      audioSessionCoordinator.stopAll("route");
    };
  });

  // Re-read the boundary whenever one of its proposals changes: the project
  // this page carries, the repository selection, and the model this work uses.
  $effect(() => {
    void projectId;
    void repos?.selected_repo_id;
    void modelProfile;
    void model;
    void loadBoundary();
  });

  async function loadRepos() {
    try {
      repos = await api.codeRepos();
    } catch {
      // The workspace still works without a repository; the panel says so.
      repos = null;
    }
  }

  /**
   * Read the owner's standing write permissions — read-only, so the Auto chip
   * can state what it will actually amount to rather than promising unprompted
   * execution the owner never granted. Nothing on this page writes them.
   */
  async function readStandingModes() {
    try {
      const gates = await api.capabilityGates();
      // COMPOSER-04 — the same read the composer's menus need, so the page
      // asks once. A capability that is governed off is listed with its reason
      // rather than hidden; an empty list (a failed read) offers everything and
      // lets the runtime judge each action when it is actually invoked, which
      // is better evidence than a status call that did not answer.
      composerGates = gates;
      void refreshReadCapabilities();
      const observed: Record<string, string> = {};
      for (const gate of gates) {
        if ((BUILD_WRITE_CAPABILITIES as readonly string[]).includes(gate.capability)) {
          observed[gate.capability] = gate.decision_mode;
        }
      }
      standingModes = observed;
    } catch {
      standingModes = null;
      composerGates = [];
    } finally {
      standingPending = false;
    }
  }

  /** TOOL-09 — the owner approves the plan: Suggest changes, and go ahead. */
  function approvePlan() {
    if (streaming) return;
    setMode("edit");
    draft.text = APPROVED_PLAN_PROMPT;
    void submit();
  }

  function setMode(next: BuildMode) {
    // Local, instant, and free of consequence beyond this conversation's turns.
    mode = next;
    // Auto is the one mode whose hint depends on the owner's standing
    // permissions, so an earlier read that failed is retried when it is picked
    // rather than leaving "could not read" on screen for the rest of the session.
    if (next === "auto" && standingModes === null) void readStandingModes();
  }

  // ── B19 — composer ergonomics, shared with Chat through composerCommands.ts ──
  //
  // Build's set is the coding agent's: the three modes the runtime really
  // enforces, the governed terminal, the repository list, plus everything Chat
  // has. `@` completes against the code map the owner built for the selected
  // repository, so pointing the agent at a file is a keystroke rather than a
  // path typed exactly.
  let modelPickerOpen = $state(false);
  let commandPaneOpen = $state(false);
  // The third zone is present when something wants it. The terminal
  // claims it only on a window wide enough to hold three; narrow, there is no
  // third column and the pane stays under the transcript where it was.
  const artifactZone = $derived(commandPaneOpen && !compactRail);

  /**
   * Which of the workbench's four views is showing, and what it is of.
   *
   * The tab lives here rather than in the pane because this view is the only
   * thing that knows *what just happened*: a file was opened, a command was
   * started, a turn finished having changed something. `focusFor` turns each of
   * those into the tab to bring forward, and returns null where pulling the
   * owner away would interrupt them.
   */
  let artifactTab = $state<ArtifactTab>("changes");
  // Written whenever either changes, from wherever it changed — an auto-focus,
  // a tab press, a close. One effect rather than a call beside every mutation,
  // because the mutations are in eight places and the next one would forget.
  $effect(() => rememberWorkbenchTab(artifactTab));
  $effect(() => {
    if (!compactRail) rememberWorkbenchOpen(railOpen);
  });
  let previewPath = $state<string | null>(null);
  /** Bumped when a turn ends, so the Changes tab re-reads without a button. */
  let workingTreeRevision = $state(0);

  /**
   * Each header control answers about its own view, not the column.
   *
   * With two panels sharing a column, "open" was a property of the column and
   * both toggles could read it. With one pane it is not: opening the terminal
   * made the background-work control say **Hide background work** about a pane
   * showing the terminal, so two controls claimed to put away the same thing
   * and neither of them was describing what it would do.
   */
  const runsShowing = $derived(railOpen && artifactTab === "runs");
  const terminalShowing = $derived(railOpen && artifactTab === "terminal" && commandPaneOpen);

  function focusArtifact(event: Parameters<typeof focusFor>[0]) {
    const next = focusFor(event, artifactTab);
    if (next !== null) artifactTab = next;
  }

  /**
   * A turn ended, so what the repository holds may no longer be what the pane
   * last read.
   *
   * It re-reads and, when the pane is already open, brings Changes forward —
   * but it does **not** open a closed pane. A turn finishing is not a request
   * to look at anything; taking a third of the width for an answer nobody asked
   * for is the permanent-panel problem in a different place.
   */
  function noteWorkingTreeMayHaveChanged() {
    workingTreeRevision += 1;
    if (railOpen) focusArtifact("turn-changed-files");
  }
  let menuKind = $state<"none" | "slash" | "mention">("none");
  let menuActive = $state(0);
  // UX-CHAT-01 / UX-BUILD-01 — the mention lookup and the owner's skill
  // commands, one controller shared with the other composer.
  const lookups = new ComposerLookups({ href: "#/build?tab=repositories", label: "Repositories" });
  let shortcutsOpen = $state(false);
  let insightsOpen = $state(false);

  const slashItems = $derived.by<MenuItem[]>(() => {
    const fragment = menuKind === "slash" ? slashFragment(draft.text, caret()) : null;
    if (fragment === null) return [];
    return matchCommands("build", fragment, lookups.slashCommands).map((command) => ({
      id: command.name,
      label: `/${command.name}`,
      detail: command.summary,
    }));
  });
  const menuItems = $derived(menuKind === "slash" ? slashItems : lookups.mentionItems);

  function caret(): number {
    return promptEl?.selectionStart ?? draft.text.length;
  }


  onMount(lookups.loadSlashCommands);

  function trackPromptSelection() {
    promptSelectionStart = promptEl?.selectionStart ?? draft.text.length;
    promptSelectionEnd = promptEl?.selectionEnd ?? promptSelectionStart;
  }

  function onVoiceDraft(next: string, cursor: number) {
    draft.text = next;
    promptSelectionStart = cursor;
    promptSelectionEnd = cursor;
    queueMicrotask(() => {
      promptEl?.focus();
      promptEl?.setSelectionRange(cursor, cursor);
      autoGrow(promptEl ?? null);
    });
  }

  function onVoiceActive(active: boolean) {
    if (!active) return;
    voiceProvenanceSnapshot = {
      dictated: voiceDictated,
      typedBefore: voiceTypedBefore,
      editedAfter: voiceEditedAfter,
    };
    if (!voiceDictated) voiceTypedBefore = draft.text.trim() !== "";
  }

  function restoreVoiceProvenance() {
    voiceDictated = voiceProvenanceSnapshot.dictated;
    voiceTypedBefore = voiceProvenanceSnapshot.typedBefore;
    voiceEditedAfter = voiceProvenanceSnapshot.editedAfter;
  }

  function resetVoiceProvenance() {
    voiceDictated = false;
    voiceTypedBefore = false;
    voiceEditedAfter = false;
  }

  function onPromptInput() {
    if (voiceDictated) voiceEditedAfter = true;
    trackPromptSelection();
    autoGrow(promptEl ?? null);
    menuActive = 0;
    const position = caret();
    if (slashFragment(draft.text, position) !== null) {
      menuKind = "slash";
      return;
    }
    const mention = mentionAt(draft.text, position);
    if (mention !== null) {
      menuKind = "mention";
      void lookups.loadMentions(mention.fragment);
      return;
    }
    menuKind = "none";
    lookups.mentionNotice = null;
  }


  function chooseMenuItem(item: MenuItem) {
    if (menuKind === "slash") {
      draft.text = stripSlashToken(draft.text);
      menuKind = "none";
      runSlashCommand(item.id);
      return;
    }
    const mention = mentionAt(draft.text, caret());
    if (mention === null) return;
    const applied = applyMention(draft.text, mention, item.id);
    draft.text = applied.text;
    menuKind = "none";
    queueMicrotask(() => {
      promptEl?.focus();
      promptEl?.setSelectionRange(applied.caret, applied.caret);
      autoGrow(promptEl ?? null);
    });
  }

  /**
   * B13 — carry the open file into the composer as a mention.
   *
   * Reading a file and asking about it are the same act a second apart, and
   * retyping the path between them is the friction that stops the second one
   * happening. It writes the same `@path ` token the completion menu writes, so
   * the turn sees no difference between the two ways of naming a file.
   */
  /**
   * Reading a file in the explorer puts it in the workbench too.
   *
   * The explorer shows a file inside itself, in a column sized for a tree. The
   * pane is where a file is actually read, so opening one selects Preview
   * there — and opens the pane if it was closed, because the owner has just
   * named the object they want to look at.
   */
  function previewFile(path: string) {
    if (path === "") return;
    previewPath = path;
    if (!railOpen && !compactRail) railOpen = true;
    focusArtifact("file-opened");
  }

  function mentionPath(path: string) {
    if (path === "") return;
    const separator = draft.text === "" || draft.text.endsWith(" ") ? "" : " ";
    draft.text = `${draft.text}${separator}@${path} `;
    const caretAt = draft.text.length;
    queueMicrotask(() => {
      promptEl?.focus();
      promptEl?.setSelectionRange(caretAt, caretAt);
      autoGrow(promptEl ?? null);
    });
  }

  /** Run one command. Each is a control this surface already has. */
  function runSlashCommand(name: string) {
    if (lookups.slashCommands.some((command) => command.name === name)) {
      const args = draft.text.trim();
      draft.text = `/${name}${args ? ` ${args}` : ""}`;
      void submit();
      return;
    }
    switch (name) {
      case "new": newConversation(); break;
      case "model": modelPickerOpen = true; break;
      case "attach": attachOpen = true; break;
      case "context": contextOpen = true; void refreshContextUsage(); break;
      case "approvals": window.location.hash = "#/approvals"; break;
      case "plan": planCollapsed = false; void loadPlan(); break;
      case "stop": if (streaming) void stopRunningTurn(); break;
      case "shortcuts": shortcutsOpen = true; break;
      case "mode-plan": setMode("plan"); break;
      case "mode-edit": setMode("edit"); break;
      case "mode-auto": setMode("auto"); break;
      case "terminal": commandPaneOpen = true; break;
      case "repos": window.location.hash = "#/build?tab=repositories"; break;
      // TOOL-131 — the same two Chat has: summarise through the latest settled
      // turn, and what this conversation used.
      case "compress": void compressConversation(); break;
      case "insights": insightsOpen = true; void refreshContextUsage(); break;
    }
  }

  async function compressConversation() {
    const through = latestSettledTurnId(turns);
    if (sessionId === null || through === null || streaming) {
      projectNotice = "There is nothing to summarise yet.";
      return;
    }
    projectNotice = null;
    try {
      projectNotice = compressNotice(await api.compactConversation(sessionId, through));
    } catch (error) {
      projectNotice = failure("That range was not summarised", "The conversation is unchanged.", "Try again.", error);
    }
  }

  /** C14 — a past prompt back in the composer, leaving the transcript intact. */
  function editPrompt(text: string) {
    if (streaming) return;
    draft.text = text;
    menuKind = "none";
    queueMicrotask(() => {
      promptEl?.focus();
      promptEl?.setSelectionRange(text.length, text.length);
      autoGrow(promptEl ?? null);
    });
  }

  /** Send the same prompt again, under the mode that is selected now. */
  /**
   * BUG-306 — see ChatView. Build is where this matters most: its turns write
   * files, run commands and push, so a Retry offered as though the first
   * attempt had done nothing is the most expensive version of that mistake.
   */
  async function retryPrompt(text: string, rows: ToolCallRow[] = [], sourceTurnId: string | null = null) {
    if (streaming || text.trim() === "") return;
    const consequence = retryConsequence(rows);
    if (consequence.repeats && !(await askConfirm({ title: retryConfirmation(consequence), confirmLabel: "Ask again" }))) return;
    draft.text = text;
    // DEC-22 step 3 — linked to the turn it asks again, as in Chat.
    void submit(sourceTurnId);
  }

  function showRetrySource(turnId: string) {
    const target = document.querySelector(`[data-turn-id="${CSS.escape(turnId)}"]`);
    if (target instanceof HTMLElement) target.scrollIntoView({ block: "center" });
  }

  async function stopRunningTurn() {
    if (sessionId === null) return;
    try {
      await runningTurn.stop("user stopped this turn (/stop)");
    } catch {
      /* The composer's own Stop control reports its failures; a slash command
         that could not reach the runtime leaves the turn exactly as it was. */
    }
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.shiftKey && voiceControl?.active()) {
      event.preventDefault();
      voiceControl.done();
      promptEl?.focus();
      return;
    }
    // An open menu owns the arrows, Enter, Tab and Escape.
    if (menuKind !== "none" && (menuItems.length > 0 || lookups.mentionNotice !== null)) {
      if (event.key === "Escape") {
        event.preventDefault();
        menuKind = "none";
        return;
      }
      if (menuItems.length > 0) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          menuActive = (menuActive + 1) % menuItems.length;
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          menuActive = (menuActive - 1 + menuItems.length) % menuItems.length;
          return;
        }
        if (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) {
          event.preventDefault();
          chooseMenuItem(menuItems[menuActive]);
          return;
        }
      }
    }
    // Shift+Tab cycles Plan → Edit → Auto without leaving the prompt.
    if (event.key === "Tab" && event.shiftKey) {
      event.preventDefault();
      setMode(nextBuildMode(mode));
      return;
    }
    if (isSendKeystroke(event, uiPrefs.sendKey)) {
      event.preventDefault();
      void submit();
    }
  }

  /** The repository path plus the composer's own files, in wire order. */
  function buildAttachments(sent: ReturnType<typeof attachStore.take>) {
    const wire = [
      ...(activeRepo?.kind === "local" && activeRepo.local_subpath
        ? [{ type: "path" as const, path: activeRepo.local_subpath }]
        : []),
      ...sent.map((a) =>
        a.kind === "image"
          ? { type: "image" as const, attachment_id: a.attachmentId ?? "" }
          : a.kind === "document"
            ? { type: "document" as const, attachment_id: a.attachmentId ?? "" }
            : { type: "path" as const, path: a.path ?? "" },
      ),
    ];
    return wire.length > 0 ? wire : undefined;
  }

  async function submit(retryOf: string | null = null) {
    if (voiceControl?.active()) {
      voiceControl.done();
      promptEl?.focus();
      return;
    }
    const sentDraft = draft;
    const text = sentDraft.text.trim();
    // 03 execution states — while a turn runs, the send key queues a follow-up.
    if (streaming) {
      if (text !== "" && (await runningTurn.steer(text))) {
        draft.text = "";
        queueMicrotask(() => autoGrow(promptEl ?? null));
      }
      return;
    }
    if (text === "" || modelBlocked || streaming || attachStore.uploading) return;
    const voiceState = {
      dictated: voiceDictated,
      typedBefore: voiceTypedBefore,
      editedAfter: voiceEditedAfter,
    };
    const inputMode = inputModeForDraft(voiceState);
    audioSessionCoordinator.stopAll("submit");
    const preamble = repoPreamble(activeRepo);
    // The preamble is prepended here, not server-side, so the transcript shows
    // the exact text the turn received.
    const sent = preamble === "" ? text : `${preamble}\n\n${text}`;
    const sentMode = mode;
    const sentAttachments = attachStore.take();
    turns = [
      ...turns,
      {
        id: nextId++, prompt: sent, mode: sentMode, attachments: sentAttachments,
        events: [], response: null, streaming: true, error: null, retryOf,
      },
    ];
    const turn = turns[turns.length - 1];
    draft.text = "";
    resetVoiceProvenance();
    // B19 — shrink the box back with the prompt that grew it.
    menuKind = "none";
    queueMicrotask(() => autoGrow(promptEl ?? null));
    attachStore.clear();
    streaming = true;
    void scrollToEnd();
    try {
      await streamPrompt(
        {
          text: sent,
          input_mode: inputMode,
          surface: "build",
          // The boundary rides the turn. The server re-checks it and refuses a
          // Build turn without an owned project, so this is what to send, not
          // merely what to display.
          project_id: projectId,
          session_id: sessionId ?? undefined,
          ...(retryOf !== null && sessionId !== null ? { retry_of_turn_id: retryOf } : {}),
          model_profile: modelProfile || undefined,
          model: model || undefined,
          ...(reasoningEfforts.includes(reasoningEffort) ? { reasoning_effort: reasoningEffort } : {}),
          planning_mode: buildMode(sentMode).planningMode ?? undefined,
          // BUG-70 — the mode travels with the turn instead of being written
          // into the owner's standing permissions. Auto sends nothing, which is
          // how "follow your standing permissions" is expressed on the wire.
          capability_modes: turnCapabilityModes(sentMode),
          // A local repository rides the turn as a real workspace-path
          // attachment, resolved and bounded server-side like any other — now
          // alongside whatever the composer is carrying, in the same shape the
          // prompt route already accepts from Chat.
          attachments: buildAttachments(sentAttachments),
        },
        (event) => {
          if (event.kind === "final" && event.response !== null) {
            turn.response = event.response;
            turn.refusal = refusalFromFinal(event);
            // Preflight refusals carry a response id for correlation, but no
            // streamed session id: the gateway never created a conversation.
            // Keep the refusal on screen without filing or reading that id.
            turn.preflightRefused = event.session_id === null;
            if (!turn.preflightRefused) {
              sessionId = event.response.session_id;
              // C6 — the citation markers this answer just wrote need the ledger
              // they resolve against, so it is refreshed with the turn.
              void sources.refresh(event.response.session_id);
              void refreshContextUsage();
              if (plan === null) void loadPlan();
              window.dispatchEvent(new Event("raiker:chats-changed"));
              void applyPendingProject();
              void review.load();
              void loadInstructionFiles(boundary?.project_id);
            }
          } else {
            turn.events = [...turn.events, event];
            if (event.kind === "lifecycle" && event.event_type === "turn_paused") {
              turn.pausedId = String(event.payload.pause_id ?? "") || null;
            }
            const streamed = planFromEvent(event);
            if (streamed !== null) plan = streamed;
          }
          // B17/C13 — as in Chat: the first streamed chunk names the session, so
          // a first Build turn can be stopped or steered like any later one.
          if (sessionId === null && typeof event.session_id === "string" && event.session_id !== "") {
            sessionId = event.session_id;
          }
          void scrollToEnd();
        },
      );
    } catch (error) {
      if (error instanceof ApiError && error.reasonCode === "model_not_ready") {
        turns = turns.filter((candidate) => candidate !== turn);
        if (sentDraft.text === "") sentDraft.text = text;
        voiceDictated = voiceState.dictated;
        voiceTypedBefore = voiceState.typedBefore;
        voiceEditedAfter = voiceState.editedAfter;
        attachStore.set(sentAttachments);
        await refreshModels();
        openModelSetup(activeProfile);
        return;
      }
      // BUG-285 — see ChatView: the named refusal, and nothing claimed about
      // reachability that a turn which already streamed disproves.
      turn.error = turnFailureMessage(error, {
        produced: answerText(turn) !== "" || toolActivity(turn.events).length > 0,
      });
    } finally {
      turn.streaming = false;
      streaming = false;
      sandboxRefresh += 1;
      // BUG-24 — see ChatView: a turn is only genuinely parked once its stream
      // ends, so that is where it asks whether a decision already exists.
      if (turn.response?.status === "needs_approval") resumeWatcher?.checkNow();
      // A turn that ran has probably changed the working tree, so the
      // pane re-reads it. Bumped unconditionally rather than gated on a tool
      // name: the pane's read is the thing that knows whether anything actually
      // changed, and guessing from the tools a turn called would be a second,
      // worse answer to a question the read already settles.
      noteWorkingTreeMayHaveChanged();
      void scrollToEnd();
    }
  }

  /**
   * Decide what a refused continuation means for the turn that asked (BUG-196).
   *
   * Mirrors ChatView exactly: the turn's own state decides, then the reason. A
   * turn already carrying a finished response continued, so a later refusal is a
   * duplicate and stays silent.
   */
  function applyResumeFailure(turn: BuildTurn, error: unknown, code: string | null) {
    const finished = turn.response !== null && turn.response.status !== "needs_approval";
    const outcome = classifyResumeFailure(code);
    if (finished) {
      turn.resumeState = null;
      turn.resumeNote = null;
      return;
    }
    if (outcome === "continued-elsewhere") {
      turn.resumeState = "elsewhere";
      turn.resumeNote = "Continued in another tab. Reload to see the result here.";
      return;
    }
    if (outcome === "not-yet-resolved") {
      turn.resumeState = "waiting";
      turn.resumeNote = null;
      return;
    }
    if (outcome === "target-changed") {
      turn.resumeState = null;
      turn.resumeNote = null;
      turn.error =
        "This turn was not continued: the folder, repository, branch or environment it started on has changed since. Start a new turn here.";
      return;
    }
    if (outcome === "authority-changed") {
      turn.resumeState = null;
      turn.resumeNote = null;
      turn.error =
        "This turn was not continued: a repository delegation it started under was revoked or ran out, or the Git credential it would use was removed or replaced. Check Settings → GitHub, then start a new turn.";
      return;
    }
    turn.resumeState = "waiting";
    turn.resumeNote = null;
    turn.error =
      error instanceof ApiError
        ? `The turn could not continue (${code ?? error.status}). It is still waiting here; answer its approval again, or start a new turn.`
        : `The turn did not continue. It is still waiting here. ${NOT_ANSWERING}`;
  }

  /** Continue the turn this approval parked, streaming into its own transcript row. */
  async function resumeTurn(approvalId: string, outcomeStatus = "") {
    // BUG-196 — claim the id before the request, so the poller cannot start the
    // same continuation and report losing that race as a failed turn.
    resumeWatcher?.claim(approvalId);
    const parked = turns.findLast((candidate) => candidate.response?.status === "needs_approval");
    const turn =
      parked ??
      (() => {
        turns = [
          ...turns,
          {
            id: nextId++, prompt: "", mode, attachments: [],
            events: [], response: null, streaming: true, error: null,
          },
        ];
        return turns[turns.length - 1];
      })();
    if (turn.streaming && turn !== parked) return;
    turn.streaming = true;
    turn.error = null;
    turn.resumeState = "continuing";
    turn.resumeNote =
      outcomeStatus === "rejected"
        ? "Rejected — telling Raiker…"
        : outcomeStatus === "answered"
          ? "Answered — continuing…"
          : "Approved — continuing…";
    streaming = true;
    void scrollToEnd();
    try {
      await streamResumeAfterApproval(approvalId, (event) => {
        if (event.kind === "final" && event.response !== null) {
          turn.response = event.response;
          turn.resumeState = null;
          turn.resumeNote = null;
          void sources.refresh(event.response.session_id);
          void refreshContextUsage();
          void review.load();
        } else {
          turn.events = [...turn.events, event];
          const streamed = planFromEvent(event);
          if (streamed !== null) plan = streamed;
        }
        void scrollToEnd();
      });
    } catch (error) {
      // BUG-24 — losing the race is a success: the turn did continue, in the
      // client that claimed it first. Saying "error" here would be a lie.
      const code = error instanceof ApiError ? error.reasonCode : null;
      applyResumeFailure(turn, error, code);
    } finally {
      turn.streaming = false;
      streaming = false;
      sandboxRefresh += 1;
      // An accepted change is applied by the continuation, not by the turn
      // that proposed it, so this is the moment the working tree moved. Without
      // it Changes — and its patch review — kept showing the tree from before
      // the owner pressed Accept.
      noteWorkingTreeMayHaveChanged();
      void scrollToEnd();
    }
  }

  /** RU-14 — a reopened conversation learns which of its turns are paused. */
  async function restorePausedTurns(id: string) {
    try {
      const { paused_turns } = await api.pausedTurns(id);
      if (sessionId !== id) return;
      for (const row of paused_turns) {
        const turn = turns.find((candidate) => candidate.response?.turn_id === row.turn_id);
        if (turn !== undefined) turn.pausedId = row.pause_id;
      }
    } catch {
      // Unlisted, a paused turn still reads as stopped; nothing is lost.
    }
  }

  /** RU-14 — continue a paused Build turn as the same turn, as Chat does. */
  async function resumePausedTurn(turn: BuildTurn) {
    const pauseId = turn.pausedId;
    if (!pauseId || streaming || turn.streaming) return;
    turn.pausedId = null;
    turn.resumeState = "continuing";
    turn.resumeNote = "Resuming…";
    turn.streaming = true;
    turn.error = null;
    streaming = true;
    runningTurn.sessionId = sessionId;
    void scrollToEnd();
    try {
      await streamResumePausedTurn(pauseId, (event) => {
        if (event.kind === "final" && event.response !== null) {
          turn.response = event.response;
          turn.resumeState = null;
          turn.resumeNote = null;
          void sources.refresh(event.response.session_id);
          void refreshContextUsage();
          void review.load();
        } else if (event.kind === "error") {
          turn.error = event.text || "The resumed turn reported an error.";
        } else {
          turn.events = [...turn.events, event];
          if (event.kind === "lifecycle" && event.event_type === "turn_paused") {
            turn.pausedId = String(event.payload.pause_id ?? "") || null;
          }
          const streamed = planFromEvent(event);
          if (streamed !== null) plan = streamed;
        }
        void scrollToEnd();
      });
    } catch (error) {
      turn.resumeState = null;
      turn.resumeNote = null;
      const code = error instanceof ApiError ? error.reasonCode : null;
      if (code === "suspended_turn_already_resumed") {
        turn.error = "This turn was already resumed, here or in another tab. Reload to see where it got to.";
      } else {
        turn.pausedId = pauseId;
        turn.error = failure("The turn did not resume", "It is still paused.", "Try Resume again.", error);
      }
    } finally {
      turn.streaming = false;
      streaming = false;
      sandboxRefresh += 1;
      noteWorkingTreeMayHaveChanged();
      void scrollToEnd();
    }
  }

  // ── BUG-24: a decision recorded in another tab continues this one too ─────
  let liveChannelDown = $state(false);
  let resumeWatcher: ResumeWatcher | null = null;

  onMount(() => {
    resumeWatcher = watchForResumableTurns({
      sessionId: () => sessionId,
      hasParkedTurn: () =>
        turns.some((turn) => turn.response?.status === "needs_approval" && !turn.streaming),
      onResume: (turn) => resumeTurn(turn.approval_id, turn.outcome_status),
      onChannelUnavailable: (unavailable) => (liveChannelDown = unavailable),
    });
    return () => resumeWatcher?.stop();
  });

  /** The manual path, offered whenever the live channel cannot be relied on. */
  async function continueNow() {
    if (sessionId === null || streaming) return;
    try {
      const { turns: resumable } = await api.resumableTurns(sessionId);
      if (resumable.length === 0) {
        review.notice = "No decision has been recorded for this turn yet.";
        return;
      }
      await resumeTurn(resumable[0].approval_id, resumable[0].outcome_status);
    } catch {
      review.notice = `Raiker could not check whether a decision is waiting. Nothing was approved or refused. ${NOT_ANSWERING}`;
    }
  }

  // ── BUG-22: export and print this conversation ───────────────────────────
  let conversationMenuOpen = $state(false);
  let exportOpen = $state(false);

  function printConversation() {
    conversationMenuOpen = false;
    exportOpen = false;
    setTimeout(() => window.print?.(), 0);
  }

  // ── B18 — rewind to before this turn ─────────────────────────────────
  // The governed restore has had an executor, a capability and a route since
  // BUG-230, reachable only from the Checkpoints page. Build is where the files
  // actually change, so this resolves the checkpoint the turn wrote and opens
  // the shared funnel. Nothing here restores anything: the funnel raises an
  // approval and a human decision runs it.
  let rewindCheckpointId = $state<string | null>(null);
  let rewindingTurn = $state<string | null>(null);

  async function rewindFromTurn(turnId: string) {
    if (sessionId === null || streaming) return;
    rewindingTurn = turnId;
    projectNotice = null;
    try {
      const checkpoints = await api.checkpoints(sessionId);
      const point = checkpoints.find((checkpoint) => checkpoint.turn_id === turnId);
      if (point === undefined) {
        projectNotice = "No checkpoint was written for that turn, so there is nothing to rewind to.";
        return;
      }
      rewindCheckpointId = point.checkpoint_id;
    } catch (error) {
      projectNotice = failure("This conversation's checkpoints could not be read", "Rewind is unavailable for now.", "Reopen the conversation to read them again.", error);
    } finally {
      rewindingTurn = null;
    }
  }

  async function scrollToEnd() {
    await tick();
    // Guarded: jsdom has no scrollTo implementation.
    if (typeof scrollEl?.scrollTo === "function") scrollEl.scrollTo({ top: scrollEl.scrollHeight });
  }

  // MEM-08 — land on the exchange the link named, as Chat does. The anchor is
  // spent on arrival so a reload opens the conversation as it is.
  let anchorNotice = $state<string | null>(null);

  async function landOnAnchor(turnId: string) {
    await tick();
    anchorNotice = revealTurn(scrollEl, turnId) ? null : "That exchange is not in this conversation.";
    forgetTurnInRoute();
    if (anchorNotice !== null) void scrollToEnd();
  }

  // The anchor is honoured whenever it changes and the transcript is ready to
  // receive it — not only on the load that first opened the conversation.
  // Opening one search result and then a second one *in the same conversation*
  // never reloads anything, so landing from `loadHistory` alone would silently
  // ignore the second link. `landedAnchor` is what keeps a still-set anchor
  // from re-marking the exchange every time a new turn arrives.
  let landedAnchor: string | null = null;

  $effect(() => {
    const anchor = anchoredTurnId;
    const ready = !historyLoading && turns.length > 0;
    if (anchor === null || anchor === "" || anchor === landedAnchor || !ready) return;
    landedAnchor = anchor;
    untrack(() => void landOnAnchor(anchor));
  });

  function newConversation() {
    if (streaming) return;
    audioSessionCoordinator.stopAll("route");
    resetVoiceProvenance();
    turns = [];
    sessionId = null;
    review.reset();
    plan = null;
    rewindCheckpointId = null;
    anchorNotice = null;
    landedAnchor = null;
    promptEl?.focus();
  }

  // ── Projects ─────────────────────────────────────────────────────────
  async function onProjectPicked(value: string) {
    if (streaming) return;
    // The shared store *is* the value: assigning both would leave two answers
    // to one question, and the local one would win until the next read.
    setWorkProject(value);
    projectNotice = null;
    const target = value === "" ? null : value;
    if (sessionId === null) {
      pendingProjectId = target;
      projectNotice =
        target === null
          ? "This chat will stay outside every project."
          : "This chat will be filed there as soon as it starts.";
      return;
    }
    await moveSession(target);
  }

  async function applyPendingProject() {
    if (sessionId === null) return;
    if (pendingProjectId === null && projectId === "") return;
    const target = pendingProjectId ?? (projectId === "" ? null : projectId);
    pendingProjectId = null;
    if (target === null) return;
    await moveSession(target);
  }

  async function moveSession(target: string | null) {
    if (sessionId === null) return;
    try {
      await api.setSessionProject(sessionId, target);
      projectNotice =
        target === null
          ? "Moved out of every project."
          : `Filed under ${projects?.projects.find((p) => p.project_id === target)?.name ?? "the project"}.`;
      onProjectsChanged?.();
    } catch (error) {
      projectNotice =
        failure("This chat was not moved", "It stays where it was.", "Try again, or move it from Work › Chats.", error);
    }
  }

  // ── Approvals ────────────────────────────────────────────────────────
  //
  // B14 — the change itself, where it was proposed. Reviewing a diff used to
  // mean leaving Build for the Approvals inbox, which is a route change at the
  // one moment an owner is reading code. The preview is the same governed
  // read the inbox performs (`GET /api/approvals/{id}`), rendered here; nothing
  // about the decision moves — Accept and Reject still resolve the same record,
  // and per-hunk acceptance is not offered because the runtime has no such
  // decision to record.
  // UX-BUILD-01 — the decisions this conversation raised, their previews,
  // narrowed hunks and edited patches: one controller with one owner (see
  // `./build/approvalReview.svelte.ts`).
  const review = new ApprovalReview(
    () => sessionId,
    (approvalId, outcome) => resumeTurn(approvalId, outcome),
    () => resumeWatcher?.checkNow(),
  );

  // Copying a response, matching Chat exactly (BUG-23 / composer parity). The
  // clipboard is not always available — an insecure origin, a denied
  // permission — so a failure is stated rather than swallowed.
  let copiedTurnId = $state<string | null>(null);
  let copyNotice = $state<string | null>(null);

  async function copyAnswer(turn: BuildTurn) {
    try {
      await navigator.clipboard.writeText(answerText(turn));
      copyNotice = null;
      copiedTurnId = String(turn.id);
      window.setTimeout(() => {
        if (copiedTurnId === String(turn.id)) copiedTurnId = null;
      }, 2000);
    } catch {
      copiedTurnId = null;
      copyNotice = "Could not copy — your browser blocked clipboard access.";
    }
  }

  function answerText(turn: BuildTurn): string {
    const streamed = collectText(turn.events);
    return streamed.trim() !== "" ? streamed : (turn.response?.message ?? "");
  }

  function onWindowClick(event: MouseEvent) {
    if (contextOpen && contextControlEl && !contextControlEl.contains(event.target as Node)) {
      contextOpen = false;
    }
    attachControl?.handleOutsideClick(event);
    if (
      conversationMenuOpen &&
      !(event.target as HTMLElement | null)?.closest?.(".conversation-menu")
    ) {
      conversationMenuOpen = false;
    }
  }
</script>

<svelte:window onclick={onWindowClick} />

<!-- The Work contract. Build shares every term of it with Chat and
     Design and differs in exactly one thing: its object is a change, which is
     why it is the densest of the three. -->
<div
  class="build"
  data-work-surface={surface.mode}
  data-primary-object={surface.primaryObject}
  data-density={surface.density}
  class:with-files={filesOpen && !compactRail}
  class:with-rail={(railOpen || artifactZone) && !compactRail}
  class:with-panel={rewindCheckpointId !== null}
  style={`--explorer-w:${filesWidth}px; --surface-gap:${densityGap(surface.density)}`}
>
  <!-- B13 — the repository, beside the conversation about it. First column on
       a wide window; a dismissible sheet below the split, exactly as the
       background-work rail is, so neither panel invents a second pattern. -->
  {#if filesOpen}
    {#if compactRail}
      <button
        type="button"
        class="rail-scrim"
        aria-label="Close files"
        onclick={() => closeFiles(true)}
      ></button>
    {/if}
    <div
      id="build-files"
      class="files-slot"
      class:drawer={compactRail}
      role={compactRail ? "dialog" : undefined}
      aria-modal={compactRail ? "true" : undefined}
      aria-label={compactRail ? "Repository files" : undefined}
      bind:this={filesElement}
    >
      <CodeExplorer
        repoId={activeRepo?.repo_id ?? ""}
        repoLabel={activeRepo?.label ?? ""}
        {sessionId}
        onclose={() => closeFiles(true)}
        onmention={mentionPath}
        onopen={previewFile}
      />
      {#if !compactRail}
        <!-- Separator, not decoration: it carries the value it sets, so the
             keyboard can resize what the pointer can drag. This is the ARIA
             window-splitter pattern — a focusable `separator` with a value —
             which the two rules below do not model. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <div
          class="files-resize"
          class:active={resizing}
          role="separator"
          aria-label="Resize the file explorer"
          aria-orientation="vertical"
          aria-valuemin={MIN_EXPLORER_WIDTH}
          aria-valuemax={MAX_EXPLORER_WIDTH}
          aria-valuenow={filesWidth}
          tabindex="0"
          onpointerdown={startResize}
          onkeydown={resizeByKey}
        ></div>
      {/if}
    </div>
  {/if}

  <div class="main" bind:this={buildMainElement}>
    <header class="build-header">
      <div class="repo-slot">
        <button
          type="button"
          class="repo-button"
          onclick={() => (reposOpen = !reposOpen)}
          aria-expanded={reposOpen}
        >
          <Icon name={activeRepo?.kind === "github" ? "branch" : "folder"} size="sm" />
          <!-- FIXED-1621 — with none picked, git uses the project's own
               attached git folder; the button names it rather than "No repository". -->
          <span
            class="repo-name"
            title={!activeRepo && boundary?.project_repo_label ? "The project's own folder. Pick a repository to use a different one." : undefined}
          >{activeRepo?.label ?? boundary?.project_repo_label ?? "No repository"}</span>
          <Icon name="chevron-down" size="sm" />
        </button>
        {#if activeRepo?.kind === "local" && !activeRepo.local_exists}
          <span class="repo-warning" role="status">That folder is no longer in the workspace.</span>
        {:else}
          <!-- BR-D02 — the branch, commit and execution placement a turn here
               is bound to, from the server's own target description. -->
          <BuildTargetChip repoId={activeRepo?.repo_id ?? null} revision={workingTreeRevision} />
        {/if}
      </div>

      <div class="header-actions">
        <!-- REM-GUIDE — Build shipped `working-in-build.md` and had no way to
             open it, so the one surface with the most to explain was the one
             that could only explain itself inline. -->
        <GuideLink route="build" />
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          onclick={newConversation}
          disabled={streaming || turns.length === 0}
        >
          New chat
        </button>
        <!-- BUG-22 — the same conversation menu Chat carries, in the same
             place, so export is one action wherever the work happened. -->
        <div class="conversation-menu">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            aria-label="Conversation actions"
            aria-expanded={conversationMenuOpen}
            aria-haspopup="menu"
            title="Conversation actions"
            onclick={() => (conversationMenuOpen = !conversationMenuOpen)}
          >•••</button>
          {#if conversationMenuOpen}
            <div class="menu" role="menu" aria-label="Conversation actions">
              <button
                type="button"
                role="menuitem"
                disabled={sessionId === null}
                onclick={() => { conversationMenuOpen = false; exportOpen = true; }}
              >Export conversation…</button>
              <button type="button" role="menuitem" onclick={printConversation}>
                Print / Save as PDF
              </button>
            </div>
          {/if}
        </div>
        <!-- Both toggles carry an `aria-label`, because their visible words are
             the first thing a narrow window drops. A button that loses its name
             below the split is unreachable by voice and unreadable by a screen
             reader on exactly the device that needs it most. -->
        <button
          type="button"
          class="btn btn-ghost btn-sm files-toggle"
          onclick={toggleFiles}
          aria-expanded={filesOpen}
          aria-controls="build-files"
          aria-label={filesOpen ? "Hide repository files" : "Show repository files"}
          disabled={activeRepo === null}
          title={activeRepo === null
            ? "Connect a repository to browse its files"
            : filesOpen
              ? "Hide files"
              : "Show files"}
        >
          <Icon name="folder" size="sm" />
          <span class="rail-label">{filesOpen ? "Hide files" : "Files"}</span>
        </button>
        <!-- Two toggles where there were three, because there is one
             pane now rather than two panels sharing a column. Each still opens
             the thing it names: the difference is that the pane it opens has
             the other views a keystroke away instead of behind a second
             control in the header. -->
        <button
          type="button"
          class="btn btn-ghost btn-sm rail-toggle"
          onclick={toggleRail}
          aria-expanded={runsShowing}
          aria-controls="build-rail"
          aria-label={runsShowing ? "Hide background work" : "Show background work"}
          title={runsShowing ? "Hide background work" : "Background work"}
        >
          <Icon name="panel" size="sm" />
          <span class="rail-label">{runsShowing ? "Hide background work" : "Background work"}</span>
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm rail-toggle"
          onclick={toggleTerminal}
          aria-expanded={terminalShowing}
          aria-controls="build-rail"
          aria-label={terminalShowing ? "Hide the governed terminal" : "Show the governed terminal"}
          title={terminalShowing ? "Hide terminal" : "Governed terminal"}
        >
          <Icon name="terminal" size="sm" />
          <span class="rail-label">{terminalShowing ? "Hide terminal" : "Terminal"}</span>
        </button>
      </div>
    </header>

    {#if projectNotice}<p class="line-notice" role="status">{projectNotice}</p>{/if}
    <!-- MEM-08 — said only when a link named an exchange this conversation
         does not hold; landing is shown by the highlight, not by text. -->
    {#if anchorNotice}<p class="line-notice" role="status">{anchorNotice}</p>{/if}

    {#if reposOpen}
      <RepoConnector
        view={repos}
        onchanged={loadRepos}
        onclose={() => (reposOpen = false)}
      />
    {/if}

    {#if plan !== null}
      <!-- B6 — the plan sits above the transcript rather than inside a turn:
           it is the conversation's spine, not one turn's output, and it has to
           stay visible while the thread scrolls under it. -->
      <div class="plan-slot">
        <PlanChecklist {plan} bind:collapsed={planCollapsed} />
        {#if offerPlanApproval(mode, plan, streaming)}
          <div class="plan-approval" role="group" aria-label="Approve this plan">
            <span>Made in Plan, so nothing has changed yet.</span>
            <button type="button" class="btn btn-primary btn-sm" onclick={approvePlan}>Approve plan · Suggest changes</button>
          </div>
        {/if}
      </div>
    {/if}

    <div class="thread" bind:this={scrollEl}>
      {#if historyError !== null}
        <p class="error-line" role="alert">{historyError}</p>
      {/if}
      {#if historyLoading}
        <PageState state="loading" title="Loading conversation…" />
      {:else if turns.length === 0}
        <EmptyState
          icon="code"
          title="What should we build?"
          compactTitle="What should we build?"
          body={activeRepo === null
            ? "Connect a repository to give Raiker something to work in, or just describe what you want and start from nothing."
            : `Working in ${activeRepo.label}. Describe the change, and pick how much Raiker may do on its own.`}
          serif={true}
        />
      {/if}

      {#each turns as turn (turn.id)}
        {@const answer = turn.refusal ? "" : stoppedAnswer(turn.response?.status, answerText(turn))}
        {@const toolRows = toolActivity(turn.events)}
        {@const reasoning = collectReasoning(turn.events) || (turn.retainedReasoning ?? "")}
        {@const turnSourceList = sourcesForTurn(sources.turnSources, turn.response?.turn_id)}
        <!-- MEM-08 — the coordinate a link can name. -->
        <article class="turn" data-turn-id={turn.response?.turn_id ?? undefined}>
          <div class="user-message">
            <div class="from-you">
              <span class="mode-tag">{buildMode(turn.mode).label}</span>
              <p class="bubble-text">{turn.prompt}</p>
            </div>
            {#if turn.retryOf}
              <!-- DEC-22 step 3 — a Retry is a new attempt linked to its source. -->
              <p class="retry-of">
                Retry of
                <button type="button" class="retry-link" onclick={() => showRetrySource(turn.retryOf ?? "")}
                  >an earlier turn</button>
                — that turn is kept as it was.
              </p>
            {/if}
            <!-- C14/B19 — the same actions Chat carries. A retried prompt is a
                 new turn under the current mode, never a replay of the governed
                 actions the first one took.

                 B18 — and Rewind, which is why this control matters more here
                 than anywhere else: Build is the surface whose turns change
                 files, so "undo that turn" is the control that makes leaving it
                 running reasonable. It opens the preflight for the checkpoint
                 this turn wrote and restores nothing on its own. -->
            {#if turn.prompt !== ""}
              <MessageActions
                text={turn.prompt}
                disabled={streaming}
                onedit={editPrompt}
                onretry={(text: string) => retryPrompt(text, toolRows, turn.response?.turn_id ?? null)}
                onrewind={turn.response?.turn_id
                  ? () => void rewindFromTurn(turn.response?.turn_id ?? "")
                  : undefined}
                rewinding={rewindingTurn === turn.response?.turn_id}
              />
            {/if}
            {#if turn.attachments.length > 0}
              <!-- The same cards the composer showed, so what you sent looks
                   like what you attached. Build has no file inspector of its
                   own, so these state what rode along without claiming to
                   open it. -->
              <div class="turn-attachments">
                {#each turn.attachments as a, i (a.attachmentId ?? a.path ?? i)}
                  <AttachmentCard attachment={a} />
                {/each}
              </div>
            {/if}
          </div>

          <div class="from-raiker">
            {#if turn.response?.status === "needs_approval" || turn.resumeState}
              <!-- BUG-24 — parity with Chat: the parked turn states its own
                   status and flips the moment a decision lands anywhere. -->
              <div class="parked" class:continuing={turn.resumeState === "continuing"}>
                {#if turn.resumeState === "continuing"}
                  <p role="status" aria-live="polite">
                    <span class="pulse" aria-hidden="true"></span>
                    {turn.resumeNote ?? "Approved — continuing…"}
                  </p>
                {:else if turn.resumeState === "elsewhere"}
                  <p role="status" aria-live="polite">{turn.resumeNote}</p>
                {:else}
                  <p><Icon name="approvals" size="sm" /> Waiting for approval</p>
                  {#if liveChannelDown}
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      disabled={streaming}
                      onclick={() => void continueNow()}
                    >Continue now</button>
                  {/if}
                {/if}
              </div>
            {/if}
            <!-- BUG-207 slices C and D, as in Chat: the model's own reasoning
                 when the turn produced any, collapsed once the answer starts,
                 and nothing at all when it produced none. -->
            <ReasoningBlock
              text={reasoning}
              streaming={turn.streaming}
              notKeptChars={turn.reasoningChars ?? 0}
            />

            <!-- BUG-206 slice D, as in Chat: every call this turn made, in call
                 order. Build is where a turn makes the most of them, and where
                 a silent one was hardest to account for. -->
            <ToolActivity rows={toolRows} />

            {#if turn.streaming && answer === "" && reasoning === "" && toolRows.length === 0}
              <p class="working" role="status">
                <span class="pulse" aria-hidden="true"></span>
                Reading and planning…
              </p>
            {:else if turn.streaming && answer === "" && hasRunningTool(toolRows)}
              <!-- Parity with Chat. The pulsing row says this to anyone who can
                   see it; without this line a screen reader hears "Reading and
                   planning…" stop and then nothing until the answer arrives. -->
              <span class="sr-only" role="status">Running a tool.</span>
            {/if}

            <!-- B17/C13 — as in Chat: a turn the owner stopped says so, rather
                 than simply ending early. -->
            {#if !turn.streaming && turn.response?.status === "stopped" && turn.pausedId}
              <!-- RU-14 — paused, not ended: Resume re-enters this same turn. -->
              <p class="stopped-line" role="status">
                Paused at a safe boundary — nothing is running. Resume carries on in this turn, with
                everything it has done so far.
              </p>
              <div class="continue-row">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  disabled={streaming}
                  onclick={() => void resumePausedTurn(turn)}
                ><Icon name="play" size="sm" /> Resume</button>
              </div>
            {:else if !turn.streaming && turn.response?.status === "stopped"}
              <p class="stopped-line" role="status">
                Stopped at your request — this turn ended at a safe boundary and kept what it had
                already done.
              </p>
            {/if}

            {#if !turn.streaming && turn.refusal}
              <div class="refusal-line" role="status" data-testid="turn-refusal">
                <p><strong>{turn.refusal.label}</strong> · {turn.refusal.message}</p>
                <a class="btn btn-sm" href={turn.refusal.href}>{turn.refusal.action}</a>
              </div>
            {/if}
            {#if answer !== ""}
              <div class="answer">
                <!-- C6 — `[s1]` becomes a chip only when this turn's ledger has
                     an s1. A marker the model invented stays literal text. -->
                <!-- BUG-288 — parity with Chat: the same typed parts, the
                     same renderer, so an answer reads the same way in either
                     conversation. -->
                <AnswerParts
                  text={answer}
                  parts={turn.response?.content_parts ?? []}
                  citations={renderableCitations(turnSourceList)}
                  oncite={(sourceId) => sources.showById(turn.response?.turn_id ?? "", sourceId, answer)}
                  streaming={turn.streaming}
                />
              </div>
              {#if !turn.streaming}
                <!-- Parity with Chat: the same glyph, the same behaviour, so a
                     response reads the same way in either conversation. -->
                <div class="response-actions">
                <ReadAloudButton
                  responseId={turn.response?.turn_id ?? String(turn.id)}
                  text={answer}
                  language={speechLanguage}
                />
                <button
                  type="button"
                  class="copy-message"
                  class:copied={copiedTurnId === String(turn.id)}
                  onclick={() => void copyAnswer(turn)}
                  aria-label={copiedTurnId === String(turn.id) ? "Response copied" : "Copy response"}
                  title={copiedTurnId === String(turn.id) ? "Response copied" : "Copy response"}
                ><Icon name={copiedTurnId === String(turn.id) ? "check" : "copy"} size="sm" /></button>
                {#if turn.response?.status === "completed" && turn.prompt.trim() !== ""}
                  <!-- BUG-355 — a goal started from a Build turn, as Chat's
                       action does: the Goals form opens filled in with this
                       request and this project; nothing exists until Save. -->
                  <button
                    type="button"
                    class="copy-message"
                    onclick={() => makeGoal(turn.prompt)}
                    aria-label="Make this a goal"
                    title="Make this a goal"
                  ><Icon name="goal" size="sm" /></button>
                {/if}
                </div>
              {/if}
            {:else if !turn.streaming && turn.error === null && turn.response !== null && turn.response.status !== "needs_approval" && !turn.refusal}
              <!-- BUG-73 / BUG-206 — see ChatView: a turn with no answer reports
                   its state, never a claim about whether anything ran, and the
                   parked case is left to the row and the card that state it. -->
              <div class="answer"><p class="bubble-text muted">(No answer text was returned.)</p></div>
            {/if}

            <!-- BR-D01 — what this turn may claim about its change, read from
                 the runtime's own records against the project's checks. -->
            {#if !turn.streaming && sessionId && turn.response?.turn_id && turn.response.status !== "needs_approval"}
              <BuildOutcome sessionId={sessionId} turnId={turn.response.turn_id} />
            {/if}

            <!-- C6 — everything this turn actually read, under the answer that
                 used it, and C4 — the passage it used, opened where the citation
                 is rather than in a pane Build does not have yet. -->
            {#if !turn.streaming && turnSourceList.length > 0}
              <SourceChips
                sources={turnSourceList}
                citedIds={citedSourceIds(answer, turnSourceList)}
                openSourceId={sources.openSourceTurnId === turn.response?.turn_id ? sources.openSourceId : null}
                onopen={(source) => void sources.show(source, sentenceAround(answer, source.source_id))}
              />
              {#if sources.openSourceId !== null && sources.openSourceTurnId === turn.response?.turn_id}
                <SourceExcerptPanel
                  source={sources.excerpt}
                  loading={sources.loading}
                  onclose={sources.close}
                />
              {/if}
            {/if}

            {#if copyNotice !== null}<p class="error" role="alert">{copyNotice}</p>{/if}
            {#if turn.error !== null}<p class="error" role="alert">{turn.error}</p>{/if}

            <!-- REM-CHAT-01 — Build's own governance disclosure is now the
                 shared turn inspector, so a turn answers "how did this happen"
                 the same way in Build and in Chat. It keeps Build's property of
                 opening while the turn runs, and gains Build's missing half:
                 the turn's coordinate, each call's action id and the governed
                 events the runtime actually wrote down. -->
            {#if turn.response?.turn_id || turn.events.some((event) => event.kind === "lifecycle" || event.kind === "tool")}
              <!-- UX-CHAT-02's closed line, with the same counts Chat gives it:
                   Build passed none, so a turn that read two files and paused
                   for three decisions read only "5 calls".
                   FIXED-1438 — once the turn has finished, the receipt (model
                   and cost) and the evidence share Chat's one quiet line; while
                   it runs, the inspector stays open as before. -->
              <div
                class="turn-meta"
                class:turn-meta-latest={turn.streaming || turn.id === turns[turns.length - 1]?.id}
              >
              {#if !turn.streaming && sessionId !== null && turn.response?.turn_id && turn.response.status !== "needs_approval"}
                <TurnReceipt {sessionId} turnId={turn.response.turn_id} />
              {/if}
              <TurnEvidence
                sessionId={sessionId}
                turnId={turn.response?.turn_id ?? null}
                rows={toolRows}
                sources={turnSourceList.length}
                approvals={turn.response?.approval ? 1 : 0}
                phases={groupPhases(turn.events).map((row) => ({
                  phase: row.phase,
                  label: row.label,
                  lines: row.events.map(summarizeEvent),
                }))}
                initiallyOpen={turn.streaming}
              />
              </div>
            {/if}
          </div>
        </article>
      {/each}

      {#if pauseNotice}<p class="line-notice" role="status">{pauseNotice}</p>{/if}

      {#if review.approvals.length > 0}
        <section class="decisions" aria-labelledby="build-decisions">
          <h2 id="build-decisions">Waiting on you</h2>
          <p class="decisions-lead">
            Raiker re-governs every accepted action before it runs — a recorded decision is never treated as permission
            it already had. Each decision below reports afterwards whether it was applied or only recorded.
          </p>
          {#each review.approvals as approval (approval.approval_id)}
            <div class="decision" use:shownInline={approval.approval_id}>
              <div class="decision-head">
                <span class="decision-title">{humanize(approval.tool_name)}</span>
                <Badge variant={approvalBadge(approval.status)} label={`${approval.risk_level} risk`} />
              </div>
              <p class="decision-meta">
                {humanize(approval.capability)} · raised {relativeTime(approval.created_at)}
              </p>
              {#if approval.tool_name === OWNER_QUESTION_TOOL}
                <!-- QUI-F02 — a question is answered, never accepted. -->
                <ClarifyCard
                  approvalId={approval.approval_id}
                  {sessionId}
                  disabled={streaming}
                  onAnswered={(resumable) => {
                    if (resumable) void review.continueAfterAnswer(approval.approval_id);
                    else void review.load();
                  }}
                />
              {:else}
              {#if review.recordOnly[approval.approval_id]}
                <!-- BUG-346 — said before Accept, not discovered after it: an
                     owner switch means accepting records the decision only. -->
                <p class="decision-record-only" role="note" data-testid="decision-record-only">
                  {review.recordOnly[approval.approval_id].replaceAll("**", "")}
                </p>
              {/if}
              {#if review.diffs[approval.approval_id] !== undefined}
                <!-- B14 — the change, read *and decided* where it was
                     proposed, including accepting part of it. -->
                <DiffView
                  diff={review.diffs[approval.approval_id].diff}
                  path={review.diffs[approval.approval_id].path}
                  selectable={approval.status === "pending"}
                  bind:selection={review.hunks[approval.approval_id]}
                />
              {/if}
              <!-- BUG-271 — the reviewer can correct the change as well as
                   narrow it. An edit is a different action, so it denies this
                   proposal and raises theirs; the copy says so rather than
                   letting it read as an amendment. -->
              {#if review.edits[approval.approval_id] !== undefined}
                <div class="decision-edit">
                  <label class="sr-only" for={`edit-${approval.approval_id}`}>
                    Your version of this change
                  </label>
                  <textarea
                    id={`edit-${approval.approval_id}`}
                    class="textarea"
                    rows="10"
                    spellcheck="false"
                    disabled={review.busy === approval.approval_id}
                    bind:value={review.edits[approval.approval_id]}
                  ></textarea>
                  <p class="decision-meta">
                    Denies the change above and proposes yours. You will be asked to accept it.
                  </p>
                  <div class="decision-actions">
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      disabled={review.busy === approval.approval_id}
                      onclick={() => review.proposeEdit(approval)}
                    >
                      Propose as a new change
                    </button>
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      disabled={review.busy === approval.approval_id}
                      onclick={() =>
                        (review.edits = { ...review.edits, [approval.approval_id]: undefined })}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              {:else}
                <div class="decision-actions">
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    disabled={review.busy === approval.approval_id}
                    onclick={() => review.resolve(approval, true)}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    class="btn btn-ghost btn-sm"
                    disabled={review.busy === approval.approval_id}
                    onclick={() => review.resolve(approval, false)}
                  >
                    Reject
                  </button>
                  {#if approval.status === "pending" && review.diffs[approval.approval_id]?.editable}
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      disabled={review.busy === approval.approval_id}
                      onclick={() =>
                        (review.edits = {
                          ...review.edits,
                          [approval.approval_id]:
                            review.diffs[approval.approval_id]?.editable ?? "",
                        })}
                    >
                      Edit…
                    </button>
                  {/if}
                  <a class="btn btn-ghost btn-sm" href="#/approvals">Open in Approvals</a>
                </div>
              {/if}
              {/if}
            </div>
          {/each}
          {#if review.notice}<p class="line-notice" role="status">{review.notice}</p>{/if}
        </section>
      {/if}
    </div>

    <!-- The artifact zone. Expanded, the governed terminal used to
         stack between the transcript and the composer and eat the
         conversation's height in the same column: the two things the owner is
         reading at once competed for one column of room. On a window wide
         enough for three zones it moves beside the conversation instead, which
         is what "give the artifact more area than explanatory cards" means in
         practice. Narrow, there is no third zone and it stays where it was. -->
    {#if compactRail}
      <CommandOutputPane {sessionId} {visible} bind:open={commandPaneOpen} />
    {/if}

    <TaskWorkspaceReview {sessionId} refresh={sandboxRefresh} />

    <div class="composer-status">
        <!-- COMPOSER-12 — governance appears when it changes what the next
             press will do. At the careful default this renders nothing; the
             posture stays inspectable through Permissions, which Tools links
             to, and the execution environment is a fact about *where* the turn
             runs that the context line above already carries. -->
        <PostureControl exceptionOnly={true} />
        <!-- The composer states the boundary, not the lesson: which project a
             turn will run in is what changes between turns, and what a project
             lets Build reach is explained once in the guide. -->
        {#if projectReady && boundary?.refusal && boundary.refusal.step !== "project"}
          <!-- DEC-06 — the first link the server says would stop this turn,
               and the one place that fixes it. -->
          <p class="project-boundary boundary-refusal" role="status" data-testid="boundary-refusal">
            {boundary.refusal.summary}
            <a class="link-button" href={boundary.refusal.action_href}>{boundary.refusal.action_label}</a>
          </p>
        {:else if projectReady && boundary === null}
          <p class="project-boundary" role="status">Project: {selectedProject?.name} · Folder details unavailable</p>
        {/if}
    </div>

    <Composer
      ariaLabel="Build composer"
      cardClass="composer-build"
      inputId="build-prompt"
      inputLabel="Describe the change"
      bind:value={draft.text}
      bind:inputEl={promptEl}
      inputProps={{
        placeholder: streaming
          ? "Add an instruction — Raiker reads it at the next safe boundary"
          : activeRepo === null
            ? "Describe what you want built…"
            : `Describe the change in ${activeRepo.label}…`,
        title: `${streaming ? runningSendHint(uiPrefs.sendKey) : sendHint(uiPrefs.sendKey)} · @: mention a file · /: commands at the start of the prompt`,
        onpaste: onComposerPaste,
        oninput: onPromptInput,
        onselect: trackPromptSelection,
        onclick: trackPromptSelection,
        onkeyup: trackPromptSelection,
        onkeydown: onKeydown,
        onblur: () => (menuKind = "none"),
      }}
      dropActive={composerDrop.over}
      dropHandlers={{
        ondragenter: composerDrop.ondragenter,
        ondragover: composerDrop.ondragover,
        ondragleave: composerDrop.ondragleave,
        ondrop: composerDrop.ondrop,
      }}
      onsubmit={() => void submit()}
      turnActive={streaming}
    >
      {#snippet above()}
        <FollowUpPills control={runningTurn} onuse={(text) => { draft.text = draft.text.trim() === "" ? text : `${draft.text}\n${text}`; promptEl?.focus(); }} />
        <ComposerChips store={attachStore} disabled={streaming} oninline={(text) => { draft.text += text; }} />
        <ModelReadinessStrip readiness={modelsKnown() ? modelReadiness : null} draftPreserved={draft.text.trim() !== ""} />
        <SkillLinkNotice text={draft.text} />

        {#if shortcutsOpen}
          <ShortcutSheet surface="build" onclose={() => (shortcutsOpen = false)} />
        {/if}
        {#if insightsOpen}
          <InsightsSheet insights={threadInsights(turns, contextUsage)} onclose={() => (insightsOpen = false)} />
        {/if}
        {#if menuKind !== "none"}
          <ComposerMenu
            items={menuItems}
            active={menuActive}
            heading={menuKind === "slash" ? "Commands" : "Files in the code map"}
            notice={menuKind === "mention" ? lookups.mentionNotice : null}
            onchoose={chooseMenuItem}
          />
        {/if}
      {/snippet}

      {#snippet below()}
        <!-- BUG-70 — the mode picker's own menu carries what each mode does, so
             the composer keeps only the line the picker cannot know: for Auto,
             what the owner's standing permissions actually allow. Auto promises
             nothing it has not read. -->
        {#if standingNote !== null && standingNeedsAttention}
          <p class="line-notice" role="status">
            <span class="standing-wide">{standingNote} <a href="#/capabilities">Change in Permissions →</a></span>
            <span class="standing-compact">{standingModes === null ? "Permission rules unavailable." : "Some actions are restricted."}</span>
          </p>
        {/if}

        {#if attachOpen}
          <ComposerAttachPanel store={attachStore} disabled={streaming} idPrefix="build" />
        {/if}
        <!-- COMPOSER-03 — opened from `+`, in flow rather than as a popover
             over the text being typed. Build still cannot send without one,
             which the project chooser under + makes clear; what changed is that the control is
             not on the bar for every turn after the first. -->
        {#if projectPickerOpen}
          <div class="project-choice" role="group" aria-label="Choose a project">
            <label for="build-project-choice">Project for this build</label>
            <select
              id="build-project-choice"
              class="bar-select"
              value={projectId}
              disabled={streaming}
              onchange={(event) => {
                projectPickerOpen = false;
                void onProjectPicked((event.currentTarget as HTMLSelectElement).value);
              }}
            >
              <option value="">Select a project</option>
              {#each pickableProjects(projects, projectId) as project (project.project_id)}
                <option value={project.project_id}>{project.name}</option>
              {/each}
            </select>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              onclick={() => (projectPickerOpen = false)}>Done</button
            >
          </div>
        {/if}
      {/snippet}

      {#snippet turn()}
        <TurnControl control={runningTurn} activity={workingLine(runningSteps)} steps={runningSteps} />
      {/snippet}

      {#snippet left()}
            <!-- COMPOSER-02/08 — the same two entry points Chat has, plus the
                 one control that genuinely belongs on a Build bar: the mode,
                 because it decides how much this press is allowed to do and
                 changes from turn to turn. -->
            <ComposerActionMenu
              kind="add"
              items={addItems}
              disabled={streaming}
              onchoose={runComposerAction}
            />
            <ComposerActionMenu
              kind="tools"
              items={toolItems}
              disabled={streaming}
              onchoose={runComposerAction}
            />
            <!-- COMPOSER-06/08 — project, repository, attachments and context
                 as one inspectable line. A turn that may edit files or run a
                 command has to say which tree it is pointed at, and that was
                 carried by a header control the composer could not see. -->
            <ComposerContext
              facts={contextFacts}
              usedPercent={contextPercent}
              disabled={streaming}
              bind:open={contextOpen}
            onopen={() => void refreshContextUsage()}
            >
            {#snippet detail()}
              <!-- COMPOSER-06 — the token counts, the window and the
                   compaction notice, unchanged. They did not become less true
                   when the ring came off the bar; reading them is a deliberate
                   act now rather than a permanent control. -->
              <ContextMeterPopover
                usedTokens={estimatedContextTokens}
                contextWindowTokens={activeProfile?.context_window_tokens ?? null}
                estimated={true}
                usage={contextUsage}
                inline={true}
              />
            {/snippet}
            </ComposerContext>
            <!-- UX-2 — the same order as Chat: what you bring, tools, context,
                 then how much Raiker may do, then the model. -->
            <BuildModePicker {mode} onchange={setMode} disabled={streaming} />
            <ModelPicker
              bind:profileId={modelProfile}
              bind:model
              bind:open={modelPickerOpen}
              bind:effort={reasoningEffort}
              efforts={reasoningEfforts}
              {profiles}
              catalogues={modelCatalogues()}
              {selectedProfile}
              {decision}
              onchosen={(profileId, chosen) => void rememberSurfaceModel("build", profileId, chosen)}
            onreset={() => void forgetSurfaceModel("build")}
            onpicked={() => (modelPicked = true)}
              disabled={streaming}
            />
      {/snippet}

      {#snippet right()}
            <!-- Dictation is a visible control beside Run, as in Chat and Design
                 (2026-11-07); it was reachable only from the + menu. -->
            <VoiceDictationControl
              bind:this={voiceControl}
              showPrivacy={false}
              draft={draft.text}
              selectionStart={promptSelectionStart}
              selectionEnd={promptSelectionEnd}
              runtime={speechRuntime}
              disabled={streaming}
              onchange={onVoiceDraft}
              onfinalized={() => (voiceDictated = true)}
              onrestored={restoreVoiceProvenance}
              onactivechange={onVoiceActive}
            />

            <!-- COMPOSER-15 — one state, one obvious next action. The word
                 follows the posture this turn is already sending, so it can
                 never promise more than the turn will do. While a turn runs it
                 is Stop safely, or Queue once a follow-up is typed. -->
            <RunSendButton
              pausable
              {streaming}
              hasText={draft.text.trim() !== ""}
              control={runningTurn}
              label={buildPrimaryAction(mode)}
              disabled={attachStore.uploading || draft.text.trim() === "" || modelBlocked || !projectReady || runRefusal !== null}
              title={!projectReady ? "Choose a project from the + menu to start" : (runRefusal ?? undefined)}
            />
      {/snippet}


  </Composer>
  </div>

  {#if exportOpen && sessionId !== null}
    <ExportConversationDialog
      sessionId={sessionId}
      onclose={() => (exportOpen = false)}
      onprint={printConversation}
    />
  {/if}

  {#if railOpen || artifactZone}
    {#if compactRail && railOpen}
      <button type="button" class="rail-scrim" aria-label="Close background work" onclick={() => closeRail(true)}></button>
    {/if}
    <div
      id="build-rail"
      class="rail-slot"
      class:drawer={compactRail && railOpen}
      role={compactRail && railOpen ? "dialog" : undefined}
      aria-modal={compactRail && railOpen ? "true" : undefined}
      aria-label={compactRail && railOpen ? "Background work" : undefined}
      bind:this={railElement}
    >
      <!-- One pane over four views of one workspace, rather than two
           unrelated panels stacked in a column that meant "whatever you last
           switched on". -->
      <BuildArtifactPane
        bind:tab={artifactTab}
        bind:terminalOpen={commandPaneOpen}
        repoId={activeRepo?.repo_id ?? null}
        repoLabel={activeRepo?.label ?? ""}
        {previewPath}
        {sessionId}
        {visible}
        projectId={projectId || null}
        {projects}
        revision={workingTreeRevision}
        reviewModel={{
          // The model the composer will use — this work's own choice, else
          // the default it shows — so a model review reads with the same model.
          profile: modelProfile || activeProfile?.profile_id || "",
          model: model || activeProfile?.model || "",
        }}
        onrepair={(request) => {
          // BR-D04 bounded repair — the request lands in the composer for the
          // owner to read, edit and send. Nothing is sent from here.
          draft.text = request;
          promptEl?.focus();
        }}
        onclose={() => closeRail(true)}
      />
    </div>
  {/if}

  <!-- B18 — the same rewind funnel Checkpoints opens, asked for at the turn.
       Inside the workspace grid so it takes the right-hand column beside the
       transcript, rather than stacking under the composer. -->
  <RewindPanel checkpointId={rewindCheckpointId} onclose={() => (rewindCheckpointId = null)} />
</div>

<style>
  /* MEM-08 — the exchange a link landed on. A brief mark, not a state. */
  :global(.turn.turn-anchored) {
    border-radius: var(--r-md);
    box-shadow: 0 0 0 2px var(--accent-border);
    background: var(--accent-soft);
    transition:
      box-shadow 0.4s ease,
      background 0.4s ease;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(.turn.turn-anchored) {
      transition: none;
    }
  }

  /* BUG-22 — the print layout, matching Chat's. Save as PDF produces the
     transcript as a document: no chrome, no controls, no split turns. */
  @media print {
    :global(.sidebar), :global(.topbar), :global(.skip-link), :global(.composer),
    .build-header, .rail-slot, .decisions, .parked,
    :global(.md-copy) { display: none !important; }
    :global(.app-shell), :global(.app-main), :global(.content), :global(.responsive-page),
    .build, .main { display: block !important; height: auto !important; max-width: none !important; }
    .thread { display: block; overflow: visible; }
    .turn { break-inside: avoid; margin-bottom: 1.5rem; }
    :global(.md-code) { break-inside: avoid; }
    @page { margin: 18mm 15mm; }
  }
  .build {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    /* Density, from the Work contract. A workbench's panes are
       scanned together, so they sit closer than a transcript's turns. */
    gap: var(--surface-gap, var(--space-4));
    /* The room the shell gives a page, so the transcript scrolls inside the
       workspace instead of stretching it and taking the shell's scroll with it. */
    height: var(--content-h);
    min-height: 32rem;
  }
  .build.with-rail {
    grid-template-columns: minmax(0, 1fr) 21rem;
  }
  /* B13 — the explorer takes the first column, at the width the owner dragged
     it to. Every combination is spelled out rather than left to the cascade,
     because a grid that silently loses a column drops a panel off screen. */
  .build.with-files {
    grid-template-columns: var(--explorer-w, 17.5rem) minmax(0, 1fr);
  }
  .build.with-files.with-rail {
    grid-template-columns: var(--explorer-w, 17.5rem) minmax(0, 1fr) 21rem;
  }
  /* On a very wide display the extra room goes to the panes that hold
     the *object* — the file tree and the artifact pane — rather than to the
     transcript, whose lines are already bounded by their own measure. Nothing
     here changes a control's size: the columns get wider, the buttons in them
     do not. */
  @media (min-width: 2200px) {
    .build.with-rail {
      grid-template-columns: minmax(0, 1fr) 28rem;
    }
    .build.with-files {
      grid-template-columns: var(--explorer-w, 24rem) minmax(0, 1fr);
    }
    .build.with-files.with-rail {
      grid-template-columns: var(--explorer-w, 24rem) minmax(0, 1fr) 28rem;
    }
  }

  /* B18 — the rewind preflight takes a column of its own, so the transcript it
     is about stays on screen behind it. */
  @media (min-width: 64rem) {
    .build.with-panel {
      grid-template-columns: minmax(0, 1fr) minmax(20rem, 26rem);
    }
    .build.with-rail.with-panel {
      grid-template-columns: minmax(0, 1fr) 21rem minmax(20rem, 26rem);
    }
    .build.with-files.with-panel {
      grid-template-columns: var(--explorer-w, 17.5rem) minmax(0, 1fr) minmax(18rem, 24rem);
    }
    .build.with-files.with-rail.with-panel {
      grid-template-columns:
        var(--explorer-w, 17.5rem) minmax(0, 1fr) 21rem minmax(18rem, 24rem);
    }
  }
  .files-slot {
    position: relative;
    min-height: 0;
    min-width: 0;
    display: flex;
  }
  .files-slot > :global(.code-explorer) {
    flex: 1;
    min-height: 0;
    min-width: 0;
  }
  /* The divider is the full height of the column and sits *between* the two,
     so the hit area is the gap rather than a sliver of the panel. */
  .files-resize {
    position: absolute;
    top: 0;
    bottom: 0;
    right: calc(var(--space-4) / -2 - 2px);
    width: 9px;
    cursor: col-resize;
    background: none;
    border: 0;
    border-radius: 999px;
  }
  .files-resize::after {
    content: "";
    position: absolute;
    inset: 0 4px;
    border-radius: 999px;
    background: transparent;
    transition: background 0.12s ease;
  }
  .files-resize:hover::after,
  .files-resize:focus-visible::after,
  .files-resize.active::after {
    background: var(--accent-border, var(--border));
  }
  .files-resize:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  @media (prefers-reduced-motion: reduce) {
    .files-resize::after {
      transition: none;
    }
  }
  .main {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    gap: var(--space-3);
  }
  /* The artifact zone can hold the background-work panel, the governed
     terminal, or both. Column rather than row, and it scrolls, so two occupants
     share the height instead of squashing each other flat. */
  .rail-slot {
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    overflow-y: auto;
  }
  .rail-slot > :global(*) {
    flex: 0 0 auto;
    min-height: 0;
  }
  /* With only one occupant it fills the column, which is what it did before. */
  .rail-slot > :global(*:only-child) {
    flex: 1;
  }
  /* The pane sets a transcript-column margin on itself; in this column the
     column's own gap is the spacing. */
  .rail-slot > :global(.command-pane) {
    margin: 0;
  }
  .rail-scrim {
    position: fixed;
    inset: 0;
    z-index: var(--z-scrim);
    border: 0;
    background: var(--overlay);
  }

  .build-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    flex-wrap: wrap;
  }
  .repo-slot {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  .repo-button {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    border: 1px solid var(--border);
    border-radius: var(--r-pill);
    background: var(--surface);
    color: var(--text-1);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: 650;
    padding: 0.3rem 0.7rem;
    cursor: pointer;
    max-width: 22rem;
  }
  .repo-button:hover {
    border-color: var(--accent-border);
  }
  .repo-button:focus-visible {
    outline: 2px solid var(--focus-ring);
  }
  .repo-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .repo-warning {
    font-size: var(--text-xs);
    color: var(--warn);
  }
  .header-actions {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-wrap: wrap;
  }
  /* BUG-22 — the conversation menu, identical to Chat's so the action lives in
     the same place on both conversation surfaces. */
  .conversation-menu { position: relative; display: inline-block; }
  .conversation-menu .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 4px);
    z-index: var(--z-popover);
    min-width: 13rem;
    display: grid;
    gap: var(--space-1);
    padding: var(--space-2);
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    background: var(--raised);
    box-shadow: var(--shadow-2);
  }
  .conversation-menu .menu button {
    border: 0;
    background: transparent;
    color: var(--text-1);
    font: inherit;
    font-size: var(--text-sm);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--r-sm);
    text-align: left;
    cursor: pointer;
  }
  .conversation-menu .menu button:hover:not(:disabled) { background: var(--accent-soft); }
  .conversation-menu .menu button:disabled { color: var(--text-3); cursor: default; }
  /* BUG-24 — the parked turn's live status line. */
  .parked {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-wrap: wrap;
    margin: 0 0 0.5rem;
    padding: 0.45rem 0.7rem;
    border: 1px solid var(--warn-border);
    border-radius: var(--r-sm);
    background: var(--warn-soft);
  }
  .parked p {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0;
    font-size: var(--text-sm);
    font-weight: 650;
    color: var(--warn);
  }
  .parked.continuing {
    border-color: var(--accent-border);
    background: var(--accent-soft);
  }
  .parked.continuing p { color: var(--accent); }
  .project-choice {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-wrap: wrap;
    padding: 0.5rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: var(--r-sm);
    background: var(--sunken);
    font-size: var(--text-sm);
  }
  .project-choice label {
    color: var(--text-2);
    font-size: var(--text-xs);
  }
  .project-choice select {
    flex: 1;
    min-width: 0;
  }


  .plan-approval {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-top: var(--space-2);
    font-size: var(--text-sm);
    color: var(--text-2);
  }
  .plan-slot {
    flex: 0 0 auto;
    margin-bottom: var(--space-3);
  }
  .thread {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding-bottom: var(--space-3);
  }
  .turn {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .user-message {
    align-self: flex-end;
    max-width: min(80%, 44rem);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: .5rem;
  }
  .from-you {
    background: var(--accent);
    color: var(--text-inverse);
    border-radius: 1.15rem 1.15rem 0.3rem 1.15rem;
    padding: 0.65rem 0.9rem;
    box-shadow: var(--shadow-1);
  }
  .mode-tag {
    display: inline-block;
    font-size: var(--text-2xs);
    font-weight: 700;
    opacity: 0.85;
    margin-bottom: 0.25rem;
  }
  .from-raiker {
    align-self: flex-start;
    max-width: min(88%, 48rem);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  /* FIXED-1438 — Build's answer is page text, as Chat's is (FIXED-1423); the
     owner's request keeps its bubble, which is what tells the voices apart. */
  .answer {
    background: transparent;
    border: 0;
    border-radius: 0;
    padding: 0.15rem 0 0;
    line-height: 1.65;
  }
  .bubble-text {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .muted {
    color: var(--text-3);
  }
  .working {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin: 0;
    color: var(--text-3);
    font-size: var(--text-sm);
    font-weight: 650;
  }
  .pulse {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    animation: build-pulse 1.2s ease-in-out infinite;
  }
  @keyframes build-pulse {
    0%,
    100% {
      opacity: 0.35;
    }
    50% {
      opacity: 1;
    }
  }
  .decisions {
    border: 1px solid var(--warn-border);
    background: var(--warn-soft);
    border-radius: var(--r-md);
    padding: var(--space-3);
    display: grid;
    gap: var(--space-2);
  }
  .decisions h2 {
    margin: 0;
    font-size: var(--text-md);
    color: var(--warn);
  }
  .decisions-lead {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--text-2);
    line-height: 1.5;
  }
  .decision {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--r-sm);
    padding: 0.55rem 0.7rem;
  }
  .decision-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .decision-title {
    font-size: var(--text-sm);
    font-weight: 650;
  }
  .decision-record-only {
    margin: 0.2rem 0 0.5rem;
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--warn-border);
    font-size: var(--text-sm);
    color: var(--text-2);
  }
  .decision-meta {
    margin: 0.2rem 0 0.5rem;
    font-size: var(--text-xs);
    color: var(--text-3);
  }
  .decision-actions {
    display: flex;
    gap: 0.35rem;
    flex-wrap: wrap;
  }
  /* BUG-271 — the reviewer's own diff, monospaced because it is one, and kept
     inside the panel's width so a long line scrolls rather than widening it. */
  .decision-edit {
    display: grid;
    gap: 0.35rem;
    margin-top: 0.5rem;
  }
  .decision-edit .textarea {
    width: 100%;
    font-family: var(--font-mono, ui-monospace, monospace);
    font-size: var(--text-sm);
    white-space: pre;
    overflow-x: auto;
  }

  .turn-attachments { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.4rem; }
  .response-actions { display: inline-flex; align-items: center; gap: 0.15rem; }
  .copy-message {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    margin-top: var(--space-2);
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--r-sm);
    color: var(--text-3);
    cursor: pointer;
    padding: 0;
  }
  .copy-message:hover { color: var(--text-1); border-color: var(--border); }
  .copy-message.copied { color: var(--ok); }
  .line-notice {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--text-3);
    line-height: 1.5;
  }
  .error-line {
    color: var(--danger);
    font-size: var(--text-sm);
    margin: 0.35rem 0 0;
  }
  .standing-compact { display: none; }
  .error {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--danger);
  }
  .stopped-line {
    margin: 0 0 0.4rem;
    font-size: var(--text-sm);
    color: var(--text-2);
  }
  .continue-row { margin-top: var(--space-1); }
  .project-boundary {
    margin: 0.35rem 0 0;
    font-size: var(--text-xs);
    color: var(--text-3);
  }


  /* Compact screens preserve the transcript width and float background work as
     an isolated right-side drawer. */
  @media (max-width: 63.9rem) {
    .build,
    .build.with-rail,
    .build.with-files,
    .build.with-files.with-rail {
      grid-template-columns: minmax(0, 1fr);
      height: var(--content-h);
      min-height: 32rem;
    }
    /* B13 — below the split the explorer is a sheet from the left, mirroring
       the background-work drawer on the right. Same pattern, opposite edge, so
       neither can be mistaken for the other. */
    .files-slot.drawer {
      position: fixed;
      inset: 0 auto 0 0;
      z-index: var(--z-modal);
      width: min(20rem, 88vw);
      padding: var(--space-3);
      background: var(--surface);
      border-right: 1px solid var(--border);
      box-shadow: var(--shadow-2);
      transition: transform var(--motion-shell) var(--ease-shell);
    }
    .rail-slot.drawer {
      position: fixed;
      inset: 0 0 0 auto;
      z-index: var(--z-modal);
      width: min(21rem, 90vw);
      padding: var(--space-3);
      background: var(--surface);
      border-left: 1px solid var(--border);
      box-shadow: var(--shadow-2);
      transition: transform var(--motion-shell) var(--ease-shell);
    }
    .build-header { align-items: center; gap: var(--space-2); }
    .repo-button { max-width: 100%; min-height: 2.75rem; padding-inline: .6rem; }
    .header-actions { width: 100%; flex-wrap: nowrap; justify-content: flex-end; }
    .rail-label { display: none; }
    .thread :global(.empty-body) { display: none; }
    .thread :global(.empty) { padding-block: var(--space-5); }
    :global(.command-pane:not(.expanded)) { display: none; }
    /* Build carries six controls on the left where Chat has four, so its left
       group wraps to a second row rather than compressing off the screen. The
       project select is an entry in `+` at every width (COMPOSER-02/03), and
       the project chooser remains available in `+` at every width. */
    :global(.composer-build .bar-left) { flex-wrap: wrap; }
    .project-choice { max-width: 100%; }
    :global(.composer-build .environment-badge) { display: none; }
    .standing-wide { display: none; }
    .standing-compact { display: inline; }
    /* Build's mode picker has no equivalent in Chat, so its compact form lives
       here rather than in the shared composer. */
    :global(.composer-build .mode-trigger) {
      width: 2.75rem;
      height: 2.75rem;
      padding: 0;
      justify-content: center;
    }
    :global(.composer-build .mode-trigger > span),
    :global(.composer-build .mode-trigger > svg:last-child) { display: none; }
  }
  .composer-status { width: min(100%, 47.5rem); margin: 0 auto; }
  .retry-of { margin: 0.2rem 0 0; font-size: var(--text-xs); color: var(--text-3); text-align: right; }
  .retry-link {
    border: 0; background: none; padding: 0; font: inherit; color: var(--accent);
    text-decoration: underline; cursor: pointer;
  }
  /* FIXED-1438 — Chat's quiet meta line, for Build's finished turns. */
  .turn-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    margin-top: var(--space-1);
    transition: opacity var(--motion-fast, 120ms) var(--ease, ease);
  }
  .turn-meta > :global(*) { margin-top: 0 !important; }
  .turn-meta:not(.turn-meta-latest):not(:has(details[open])):not(:focus-within) { opacity: 0; }
  .turn:hover .turn-meta,
  .turn:focus-within .turn-meta { opacity: 1; }
  @media (hover: none) {
    .turn-meta { opacity: 1 !important; }
  }
  .refusal-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    flex-wrap: wrap;
    margin: var(--space-2) 0 0;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--warn-border);
    border-radius: var(--r-md);
    background: var(--warn-soft);
    color: var(--text-1);
    font-size: var(--text-sm);
  }
  .refusal-line p { margin: 0; flex: 1 1 20rem; }
  .refusal-line strong { font-weight: 650; }
</style>
