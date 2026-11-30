## RU-J4 and RU-J5 on Qwen3.5 — found 2026-11-30

Found while finishing RU-J4 and RU-J5 on the local Qwen3.5 9B
([record](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-30-ru-j4-and-ru-j5-on-local-qwen35-9b)).
Fixed in the same round: FIXED-1632 to FIXED-1639.

- **The command palette's *New chat* continues the last conversation.** It
  opens `#/new-chat`, which Chat reads as *show the conversation I last had*;
  only Chat's own **New chat** button starts a fresh one. The palette entry
  (and Home's composer, which uses the same address) should carry a fresh-chat
  signal that `ChatView` honours.
- **Containment notices outlive their Resume.** After **Resume** in Settings →
  Security → Monitored capabilities, the *Local execution paused* and *Tool
  paused … (outside_workspace)* notices stay on screen across pages.
- **Sandbox changes lists `.raiker · protected path` as *Not applied*.** A
  project under `~/Raiker Projects` shows a `.raiker` row the owner can do
  nothing with beside the two real files.
- **The answer claimed a memory was kept while its approval waited.** With
  Memory store off, Qwen3.5 wrote *I'll remember both of these preferences*
  beside a card saying nothing would be stored. The runtime should hold such a
  claim to the action's real state, as it already does for file changes.
- **A new Build chat is filed under its project only after its first leg.**
  The turn carries the project from the start (Build sends `project_id`), but
  `session_project_changed` lands after the first approval; harmless since
  FIXED-1638, but the session list briefly shows it unfiled.
- **SB-1: the Windows account boundary keeps three code gaps** (carried from
  2026-11-29). With logon rights denied (SB-1-LOGON-01), `--account-status`
  still lists `persistent_account_profile`, `explicit_descendant_acl`,
  `explicit_allow_below_denied_drive` and `loopback_port_approximation`, and
  the probe refuses before measuring. Needed in `account_windows.rs` and
  `wfp_windows.rs`: delete and recreate the account profile after each task;
  scan explicit allow ACEs under denied roots and drives and refuse or deny
  them; match the loopback filter on the sandbox accounts rather than ports.
  Each needs an adversarial test and one elevated run on the owner's PC.

The 2026-11-29 E2E-2 and PL-3 findings are closed: the RU-J4 Build turn
([FIXED-1638](FIXED_ITEMS.md#fixed-1638--a-build-turn-lost-its-project-once-the-owner-accepted-a-change)),
vision projectors in the picker
([FIXED-1632](FIXED_ITEMS.md#fixed-1632--the-hugging-face-picker-offered-vision-projectors-as-models)),
GitHub's activities and host
([FIXED-1633](FIXED_ITEMS.md#fixed-1633--the-built-in-github-connection-had-no-activities),
[FIXED-1634](FIXED_ITEMS.md#fixed-1634--a-connected-permitted-github-still-read-blocked-at-usable-now)),
the Permissions link under Read only
([FIXED-1635](FIXED_ITEMS.md#fixed-1635--read-only-hid-the-way-to-permissions)),
the revoked-token wording
([FIXED-1636](FIXED_ITEMS.md#fixed-1636--a-revoked-github-token-read-as-expired-and-as-absent))
and the release checksums
([FIXED-1637](FIXED_ITEMS.md#fixed-1637--the-release-page-had-no-sha256sumstxt)).

## Open RU qualification — review 2026-11-28

The repository is synced with `origin/main`. RU-11, RU-12 and RU-15 already
have completed implementation and dated live evidence in the
[ready-to-use plan](READY_TO_USE_PLAN.md#status--2026-11-25). This review fixes
the phantom-session and Memory-banner regressions from RU-12
([FIXED-1594](FIXED_ITEMS.md#fixed-1594--a-refused-first-turn-tried-to-file-a-conversation-that-did-not-exist),
[FIXED-1595](FIXED_ITEMS.md#fixed-1595--the-memory-banner-contradicted-facts-and-project-lessons)).
The remaining requested work is still open:

| Item | Remaining work |
|---|---|
| RU-03 | Restricted-account isolation gaps and the native setup journey; retain refusal until containment is qualified. |
| RU-05 | Production MXC adapter, resource limits and lifecycle qualification; the probe alone is not the adapter. |
| RU-07 | Full repository, Apply and push journey with only the intended push approval. |
| RU-17 | Portable encrypted export/import, exclusion of provider credentials and first-run restoration. Existing local recovery is not portable migration. |

## RU-07 Build journey on Windows — found 2026-11-29

- ~~**A project's own folder is not a repository to Build's git tools.**~~
  Fixed as [FIXED-1621](FIXED_ITEMS.md#fixed-1621--a-projects-own-git-folder-was-not-a-repository-to-builds-git-tools). Git
  tools run in the repository picked with Build's repository control, confined
  to Raiker's workspace, and otherwise in the workspace itself. A project
  created under `~/Raiker Projects` (RU-21) whose folder is a git repository
  therefore answers `git_status` with `tool_failed` and `git_push` with
  `not_a_git_repository`, before any approval. Extending git's reach to an
  attached project folder outside the workspace is a security decision for the
  owner; until then connect a repository inside the workspace.

- ~~**Build's repository chip says *No repository* while git works in the
  project's folder**~~ Fixed as [FIXED-1622](FIXED_ITEMS.md#fixed-1622--build-said-no-repository-while-git-worked-in-the-projects-folder). The chip reads only picked
  repositories; it should name the project folder git uses. Needs the build
  boundary view to report it.

## MXC command boundary — open (2026-11-29)

- **Programs outside system folders do not start in MXC.** A program under
  `C:\Program Files` (Git for Windows) or the owner's own folders fails with
  `CreateProcessW` error 2 inside the ProcessContainer, even with its folder
  granted read-only; System32 programs and Python at `C:\Python313` (whose folder
  the runner grants) run. A
  command that cannot start reports `native_sandbox_mxc_launch_failed`;
  choose WSL2 or the account for those toolchains until the grant is solved.
- **Terminals and allow-listed downloads are refused in MXC**
  (`native_sandbox_mxc_pty_unsupported`, `…_network_unsupported`), never run
  another way. Resource limits (processes, memory, CPU) are MXC's own, not
  the policy's.

## Always-on host — found 2026-11-29

- **A routine on a local model refuses until Ollama is running.** After a
  Windows sign-out and sign-in, Raiker's logon task started the host at once
  but Ollama's own Startup entry did not start Ollama, so a local-model
  routine was refused with *Ollama is not reachable* until Ollama was started
  (after a reboot it started by itself). Raiker should wait for and retry a
  local runtime at a routine's due time, or say so in the Host panel, rather
  than refuse the run.

- **A local-model routine's first request after a cold load times out.** On
  the Linux machine (CPU, `llama3` 8B) the first request after Ollama loaded
  the model failed with `provider_timeout` (once after 9 min 40 s while the
  owner was signed out, once after 2 min 10 s after boot); the retry
  succeeded, so the routines were delivered 7–12 min after they were due.
  Warm the model before a routine's due time, or give its first request a
  load allowance, and say in the run when it is late.
- **The tray icon does not come back after a Linux sign-out.** The host
  under `systemd --user` keeps running, but its tray thread dies with the
  display (`Xlib ConnectionClosedError`, logged once) and is not restarted
  at the next sign-in. A host run by the service manager should start its
  tray per graphical session, or leave the tray to the desktop entry.

## Windows PC without virtualization — open RU run (2026-11-29)

**Resolved later the same day:** WSL2 now starts on this PC (Ubuntu 24.04,
kernel 6.6), Raiker's distribution probes as `wsl_bubblewrap` with every
observation enforced, and the RU-07 and RU-13 runs below used it. The record
is kept for the earlier run.

The development PC used for this run has WSL but no distribution, and
`wsl --install -d Ubuntu` fails with `HCS_E_HYPERV_NOT_INSTALLED`: Hyper-V
virtualization is not available, so no WSL2 sandbox can start. With the native
restricted account still refused (RU-03), Raiker correctly falls back to
*Ask first* and none of RU-03, RU-04, RU-05, RU-07 or RU-13 can be closed here:

- **RU-07** needs an enforced sandbox for its Build-to-`git push` journey; run
  it on a Windows PC with virtualization enabled, or close RU-03 first.
- **RU-03** still needs its four account gaps and in-app setup;
  **RU-05** the production MXC adapter; **RU-13** a supervised host with
  logout/reboot evidence; **RU-04** a macOS 15 host.

## Fresh Windows machine — remaining findings (2026-11-28)

Found on a clean Windows 11 Home VM (no Python, Node or WSL)
([record](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-28-fresh-windows-machine-ru-08-and-ru-09)).

- BUG-364 (`raiker doctor` lacked the first-run facts) and the *three things*
  over seven steps are fixed as
  [FIXED-1612](FIXED_ITEMS.md#fixed-1612--raiker-doctor-did-not-print-the-first-run-facts-was-bug-364)
  and [FIXED-1613](FIXED_ITEMS.md#fixed-1613--first-run-said-three-things-over-seven-steps).
- **No sandbox is possible without WSL2.** Health correctly reads *Command
  sandbox — needs a fix · Set up WSL2*; on Windows Home with WSL absent this is
  the RU-03 restricted-account work, not a new fault.
- **Credential protection is off in a source checkout.** `keyring` is not in
  the `dev` extra, so Windows Data Protection is unused and a source-checkout
  `mypy` reports two missing-import errors in `raiker/auth/os_keystore.py`.

## RU-14 live goal-step run — remaining findings (2026-11-29)

- ~~A paused goal's step still reads *Working*.~~ Fixed as
  [FIXED-1618](FIXED_ITEMS.md#fixed-1618--a-paused-goals-running-step-still-read-working).
- **A loopback OpenAI-compatible model is *Outside the profile*.** Under
  *Private local* the stand-in on `127.0.0.1` answered, and the goal lists
  `generic-openai-compatible` as outside the profile.
- **A plain step instruction was flagged as injected.** *Run the tick command:
  count to 120, one tick a second, into ticks.txt.* raised *A task's
  instructions look injected (tool_coercion)*.
- **A goal step cannot use `run_command`.** It needs a session command grant,
  which cannot exist before the step's run session does, so the model is sent
  to `shell`, whose default limit (30 s) kills a longer command unless the call
  passes `timeout`.
- **RU-14 follow-ups not covered by the live run:** freezing under the native
  Windows sandbox account's runner and supervised background runs;
  `cgroup.freeze` on Linux; macOS.

## RU-14 live run — remaining findings (2026-11-28)

- **A pause during the last answer has nothing to park.** The safe boundary is
  before the next model call, so a pause pressed while the final answer streams
  is reported (*nothing left to pause*) but not honoured. Parking mid-answer
  would need the partial answer kept as the turn's state.
- **A citation marker reached the answer raw.** GPT-4.1 Mini's resumed answer
  ended with `[s3]` beside the rendered source chips (RT-PAUSE-04). Not caused
  by the pause; the runtime should render or strip a marker it did not issue.
- **The *nothing left to pause* notice outlives its turn.** It stays at the
  top of Chat after the next turn finishes (RT-PAUSE-10).
- **The paused line and the stored reply repeat each other.** The row reads
  *Paused at a safe boundary…* above a reply that says *Paused at your
  request…*; Stop has the same doubling.

## RU-12 live run — remaining findings (2026-11-28)

- **Two folder rules disagree.** Build's *Local folder* must be inside the
  workspace, while *Projects → Attach existing folder* refuses one inside it
  (`attach_path_inside_workspace`). An owner trying the same folder in both
  places hits one refusal or the other.
- **A command row shows only the program.** Build's activity reads *Run
  command · python3* for `python3 run.py --mode=ci`. The arguments are what
  differ between the failing and the passing run.
- **A non-zero exit reads as a runtime fault.** A command that exited 2 shows
  *failed — runtime_execution_failed*, which reads as if Raiker broke.

## Windows-only test failures seen during RU-15 — 2026-11-28

On the Windows test PC, with a clean checkout of `fc95a5c7` (before RU-15),
these fail locally while Linux CI passes them:
`tests/test_mcp_agent_tools.py` (*an allowing mode reports the tools the agent
can call*, *another account is told nothing about this owner's servers*, *a
disabled gate offers nothing*) and `tests/test_design_brand_guide.py` (*colours
a guide only shows are read from its swatches*, *the route adds swatch colours
after the stated ones*). Classify them on Windows before changing either area.

## Windows test-runner qualification — 2026-11-27

RU-11 is completed as
[FIXED-1584](FIXED_ITEMS.md#fixed-1584--conversation-incognito-was-missing-and-goal-noticing-ignored-memory-opt-out).
These independent Windows runner issues remain open.

The broad Windows API response-contract run emitted native exception `0xc0000008`
at `raiker/models/llama_cpp/hardware.py:_windows_native_machine` while probing
`IsWow64Process2`, and had failures before finishing. Focused memory tests and
the new route contract pass; the broad run is not a pass. Reproduce the hardware
probe and classify the full suite failures on an isolated Windows test process
before changing ctypes or hardware detection. Local log:
`output/ru11-python-tests.log`.

**Reproduced 2026-11-28 during Notes verification:** a broader local response-
contract run again emitted `0xc0000008` in the same Windows hardware probe and
showed a failure before completion. It was stopped and is not counted as a
passing run. The Notes-focused response contracts and scoped regressions pass;
the broad log is `output/notes-final-regressions.log`. Keep this separate from
the repaired Python 3.11/tool-integration failures found by GitHub CI.

The existing `test_run_command_returns_feedback_only_for_exact_active_session_grant`
also fails on this PC: its governed `git --version` returns exit code 91 in an
elevated test process (and fails earlier in the restricted runner). The new
Incognito broker regression and the other focused memory cases pass. Investigate
the command runner/native-account test environment; do not relax command policy
to make this qualification pass. Log: `output/ru11-broker-elevated.log`.

## Current Permissions/UI status — 2026-11-27

The standing-access/action-approval clarification and work-page simplification
are delivered as [FIXED-1580](FIXED_ITEMS.md#fixed-1580--permissions-repeated-policy-and-work-pages-exposed-routine-metadata).
The guides, architecture and active plans are reconciled with those controls.
Historical entries below retain their dated evidence. This UI delivery does not
close native-account isolation, clean-machine timing, full Apply/push or the
remaining approval lifecycle qualification cases.

## Release blocker: native sandbox migration incomplete

### Windows Build posture — found live 2026-11-26

**2026-11-27 implementation update:** [FIXED-1578](FIXED_ITEMS.md#fixed-1578--preparation-and-approval-policy-disagreed-across-workflows)
adds verified copy-scoped preparation and consistent shared controls. A direct
live WSL2 run passed the copy/edit/three-test/outside-write checks. The browser
RT-WSL-BUILD-01 also passed with real `qwen3.6:27b`: two copied files, three
passing tests and a verified outcome. RU-07's repository/Apply/push boundary
remains unqualified. Earlier small-model attempts emitted invalid commands and
tripped the existing circuit breaker. An attached-project command-copy mismatch
and a Permissions/shared-policy mismatch found during those attempts are fixed
with regressions. Historical evidence below is retained; it is not the current
claim that every copied write asks. See the
[current live record](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-27-shared-approval-redesign)
and [active redesign plan](APPROVAL_REDESIGN.md). Early-refusal project filing,
clean-machine timing and native-account qualification are still open.

**RU-07 is not qualified.** RT-WSL-BUILD-01 selected *Work in the sandbox*
through Permissions on an enforced WSL2 host, enabled the Build preset and
used the real local `qwen3.5:9b` model. Its first `write_file` for `pricing.py`
was parked as medium risk with **Accept**, before any test ran. No approval
was accepted by the test. The existing posture mapping alone is insufficient:
`ToolBroker` parks an ordinary approval-bound action before `RuntimeAuthority`
can apply the persisted capability Allow mode; the broker's existing standing
Allow bridge covers memory writes only. This requires a copy-scoped bridge
that proves the target is disposable and the sandbox enforced, preserves
per-turn Ask/Deny and all hard denials, and never authorizes Apply, durable
memory, sending, spending or Git push. Do not fix it by globally relaxing the
medium-risk policy. Commands need the same end-to-end qualification.

The historical failing criterion in `web/e2e/ru-07-wsl-build-live.spec.ts`
now passes as recorded above. The earlier `qwen2.5-coder:7b`
attempt printed tool-call JSON as prose and performed no tool calls, so it
supplies no containment or execution evidence. Also observed on an early
refused turn: the client tried to file its not-yet-stored session under the
project and received 403. Investigate project filing on early refusal, as
the profile-save path already does. The Build caption also named the data
workspace rather than the new project's folder; no write was accepted, so
this is an unqualified path to investigate, not a demonstrated outside write.
See the [live record](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-26-wsl2-build-posture).

**Windows review, 2026-11-26:** the current production account status still
reports all four isolation gaps and refuses execution. All four dedicated
accounts also report `network_denied: false` and
`remote_interactive_denied: false`; the existing logon-hardening command has
not been applied on this host. An unrestricted-tool native test run passes,
including the diagnostic attack demonstrating descendant-ACL leakage; this
does not qualify the refused production boundary. WSL2's probe measures all
eight required observations enforced, but RU-07's real Build journey asking
only for `git push` is still owed. MXC was initially absent; the later isolated
SDK 1.1.0 evaluation passed eleven containment observations
([record](../architecture/NATIVE_SANDBOX_MIGRATION.md#windows-mxc-evaluation-2026-11-26)).
A production adapter, resource limits, restart/lifecycle tests and a shipped
runtime privacy/integrity decision remain. RU-09's timed runs passed on Linux and Windows (2026-11-29). See the
[Windows run record](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-26-windows-readiness-and-workflow-review).

**Direction, 2026-11-16.** [ADR-0006](../adr/ADR-0006-one-supported-path-per-machine.md)
makes the native restricted-account boundary Windows' default (no WSL2) and the
sandbox account macOS's, each set up from Raiker Setup (RU-03 and RU-04 in the
[ready-to-use plan](READY_TO_USE_PLAN.md)). AppContainer is retired as an
execution boundary, so its ACL gap below no longer blocks Windows commands; the
restricted account's own gaps (per-task profile reset, logon-right denials,
explicit-ACE scan) are now P0.

**Windows continuation, 2026-11-10.** FIXED-1386/1387 close nested Escape and
stale ambient-memory recall. The real UI correction/forget slice, managed
Voice setup/test/removal and ten native account tests now have
[dated procedures and limits](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-10-windows-memory-correction-and-managed-voice).
Still unqualified on the owner's PC: actual candidate install/update/uninstall,
physical microphone/acoustic qualification, the full durable-outcome/issue-to-PR and
stop/resume/budget journeys, a full-feature 30-minute egress capture, approved
OAuth connector lifecycle, human NVDA evaluation, and the native hardening and
promotion races listed below. Existing model credentials do not register
mail/calendar/GitHub OAuth clients. These remain release evidence or engineering
gaps, not completed gates inferred from component tests.
The browser capture-to-managed-engine path now passes with Chromium's
file-backed fake microphone and real Kokoro/Whisper; no stand-in backend is used
for that additional case. The physical microphone gate is still separate.

**Reconciled 2026-11-02.** The managed llama.cpp release-selection defect is
closed in [FIXED-1283](FIXED_ITEMS.md#fixed-1283--managed-llamacpp-selected-a-source-only-release-as-a-runtime-download)
(PR #246); its three live platform jobs passed. This document retains the
unresolved platform-signing, fresh-installer, adversarial, and owner-recorded
release-evidence gaps. The credential canary, destructive recovery drill, and
local-only egress recording remain open in
[data-safety evidence](BETA_RELEASE_PLAN.md#appendix-c--data-safety-evidence).

Real Windows adversarial ACL testing found that an AppContainer can write into
`.git` when that directory grants `ALL APPLICATION PACKAGES` modify access,
despite an explicit deny for the workspace capability SID. An experimental
package-SID deny also failed this test and was removed. The broker remains
unavailable: disposable workspaces and an ACL strategy that passes this real
test are required before Windows execution can be enabled. The failing test is
`appcontainer_denies_protected_and_outside_files_with_a_readable_workspace_control`.
An experimental less-privileged AppContainer (LPAC) passed that filesystem
test but could not initialize Winsock or start the probe descendant on this
machine. The experiment was removed to preserve the existing lifecycle probe.
LPAC needs narrowly justified capabilities and real tests for useful process
creation and network denial before it can replace the current boundary.

The desktop packaging run for PR head `07f345f0` on 2026-10-30 could not
start its macOS job because GitHub's `macos-14` runner was in a scheduled
brownout. The local workflow and release target definitions now select
`macos-15` for Apple Silicon; their configuration tests pass, but the updated
job has not yet run on GitHub. The prior PR CI also has failing Python shards,
Windows lifecycle and Build fault jobs; these are not resolved by the runner
label change.

Native command execution remains unavailable. A Windows probe now retains a
live descendant process handle, checks its Job Object membership and observes
termination after job closure; a real disposable-workspace probe produced an
enforced verdict. This does not protect the original project, so Windows still
refuses availability until disposable workspaces exist. A Linux Bubblewrap
probe in Ubuntu WSL2 now matches a live namespace descendant to its host
process, pins it with a pidfd and observes its exit after supervisor cancellation.
The WSL2 integration test passes; hosted Linux CI and macOS process lifecycle
evidence remain open. Restore execution only after all mandatory observations
and disposable-workspace protections pass. Linux WSL2 tests now verify memory,
CPU, process count and wall deadlines against outside controls; Windows verifies
Job Object CPU-time termination. Linux process-count limits remain per-user and
can be affected by unrelated processes; memory and CPU limits are per process,
not task-wide aggregate quotas. macOS limits, hosted CI and aggregate quotas
remain unverified.

The Unix runner now makes deadline decisions in its child-owner wait loop
instead of leaving a detached PID-targeting watchdog. Linux WSL integration
tests exercise both deadline termination and prompt early completion; real
macOS lifecycle and cancellation evidence is still required.

The macOS hosted control returned `EINVAL` when setting `RLIMIT_AS`; no
equivalent memory control has yet been verified, so full execution stays
unavailable. Ubuntu CI loads the distribution's targeted
`bwrap-userns-restrict` AppArmor profile without disabling AppArmor or its
global namespace restrictions. On checkpoint `1645da24`, the hosted Ubuntu
native job passed its real Bubblewrap tests and built the runner.

The Linux boundary no longer mounts the host `/etc`, `/opt` or `/nix` trees,
and masks `/usr/local`. A WSL Bubblewrap test verifies host configuration and
local software paths are hidden while outside controls can access them.
An interpreter (`python`, `pip`, `node`, `npm`) installed outside `/usr` now
has its install prefix mounted read-only (`toolchain_paths`), never the home
folder or anything holding the project; other toolchains outside the
remaining system paths still need a governed mount of their own;
the remaining broad `/usr` read access and other platform filesystem policies
still require threat-specific review. Runner policies reject a filesystem or
drive root as the workspace, but non-root original projects still require a
disposable workspace before execution may be enabled.

Seatbelt and Bubblewrap are now resolved at fixed system paths. The runner
requires root ownership and rejects group- or world-writable path components
and executables; tests reject a fake helper supplied through `PATH` and a
symlink in an untrusted directory. Signed artifact verification and the
remaining platform enforcement checks are still open.

Checkpoint `466ed3c7` failed native CI on both macOS architectures before the
Seatbelt control could start, and on hosted Ubuntu because Bubblewrap could not
configure its network namespace (`RTM_NEWADDR: Operation not permitted`).
Windows reproduced the protected-directory ACL bypass and did not prove its
descendant observation on the hosted runner. These are release blockers, not
skipped security checks. The later Ubuntu job passed after loading its targeted
AppArmor profile, without disabling global protections.
The same CI run's legacy image scan also reported a critical Python base-image
vulnerability (CVE-2026-115557); the obsolete image path must remain blocked
and be removed only when its native replacement is ready.
The Python shards and Build fault job now provision Bubblewrap, its targeted
AppArmor profile, and the native runner before testing. Their remaining
failures must still be resolved; provisioning is not proof that currently
blocked background, Git, plugin or MCP execution works.

Seatbelt profile construction now refuses non-UTF-8 paths and paths containing
quotes, backslashes or control characters, preventing those path values from
injecting policy expressions. The rejection has Rust unit coverage on Linux;
the revised profile still requires genuine macOS enforcement tests.

The existing credential snapshot now rejects overlapping staging/source roots,
case-insensitively excludes protected directories, rejects Windows reparse
points and compares a file's opened identity against its inspected identity.
Windows hard-link, junction and file-replacement tests pass. This snapshot is
now checked for file modification during copying, and cleanup refuses an
unowned or replaced staging root. Source copying and artifact manifests enforce
entry and byte limits; manifests reject roots that are symlinks or Windows
reparse points. These checks are covered by `tests/test_credential_overlay.py`.
Cleanup permission retries reject known links, reparse points and parent
traversal and do not change permissions on the staging root's parent. These
checks are still subject to concurrent path replacement.
The preliminary conflict check compares affected paths and deleted-directory
descendants against the original snapshot, including case-folded collisions.
It is advisory only: it does not lock paths, authorize writes, promote files,
or provide rollback.
They are not yet a general task workspace:
directory components are not held by pinned
handles, promotion and rollback are missing, and adversarial directory races
remain. Do not remove the native execution gate on this basis.

The Python driver now probes a copied runner in a temporary directory, revokes
its Windows grant and refuses project execution until disposable task workspaces
exist. A real Windows check confirmed the original project, protected directory
and runner-installation ACLs were unchanged by the probe. This does not yet
prove crash recovery or safely revoke every historic grant already made. A real
Windows test also verifies that a workspace capability ACE can be removed by
the existing revocation function; protected child ACL restoration is still open.

The Docker-free execution migration is **incomplete and not release-ready**
(PR #239). Docker and Podman are no longer invoked by Raiker: the container
command backend, container tool bridge, container execution capability, Docker
plugin runtime and image pull, Docker model conversion, container CI image scan
and `containers/**` were removed. Stored container profiles are kept as inert
history and refuse with `container_environment_retired`; they never fall back
to the host. What still blocks release, by component:

| Blocker | Security impact | Component | Reproduction / evidence | Required remediation | Release-blocking |
| --- | --- | --- | --- | --- | --- |
| Native execution depends on measured enforcement per host | Where any mandatory observation is not enforced the sandbox stays unavailable (fail-closed) | `NativeSandboxDriver.probe` | Hosted Windows runners report egress indeterminate, so commands refuse there (hosted Linux runners did too until the probe measured egress against a listener on the host's own address) | Disposable task copies are wired in: file tools and commands share one per-session copy of the project (task tree) and the owner applies reviewed changes. Checkpoints, write-approval previews, Build's explorer, file viewer and Changes pane now read the session's copy, and a commit proposal lists the copy's unapplied edits it leaves out. Remaining: commits and branches act on the project only (after the owner applies the copy); Linux Apply now pins parent handles (FIXED-1370); the copy's file-tool link check and Windows/macOS promotion are still path checks, so their concurrent link race remains; measure on each supported host; macOS descendant containment | Yes, per platform |
| Windows restricted-account sandbox gaps | Loopback is filtered by a WFP filter from this version's setup (measurement pending); explicit allows below a denied drive root stay reachable; the account profile persists between tasks; network/remote logon rights are not yet denied | `account_windows.rs` | See `WINDOWS_RESTRICTED_ACCOUNT_SANDBOX.md` (the account boundary replaced AppContainer for builds after AppContainer blocked Node, Git, MSYS and virtualenv Python) | Per-task profile reset, LSA logon-right denials, explicit-ACE scan under denied roots | Yes |
| Windows protected paths shared with every AppContainer | A grant to `ALL [RESTRICTED] APPLICATION PACKAGES` on `.git` or `.raiker` let the sandbox write there; capability-SID deny entries do not bind it | `boundary_windows.rs` `granted_to_all_packages` | `appcontainer_denies_protected_and_outside_files_with_a_readable_workspace_control` now expects refusal | Launch now fails closed for the directory itself; explicit grants on files **inside** `.git` are not scanned. Disposable workspaces with a Raiker-built DACL remove the case | Yes, until disposable workspaces |
| Windows Server 2025 AppContainer denied `\\.\NUL` | Toolchains that open the null device fail inside the sandbox | Hosted `windows-2025` runner | Probe descendant `failed to open NUL device for child stdin: Access is denied` | Probe now uses private pipes; real toolchain compatibility (Python `DEVNULL`, npm) still needs measurement | Yes |
| macOS Seatbelt not yet verified on hosted runners | Unknown read/launch compatibility; no measured enforcement yet | `boundary_unix.rs` `macos_profile` | `macos_enforcement.rs` failed: `RLIMIT_AS` EINVAL, then `cat` denied `file-read-data /` | Fixed both; rerun `macos-15` and `macos-15-intel` and record evidence | Yes |
| macOS memory and process-tree limits | Plain Seatbelt: XNU does not enforce `RLIMIT_AS`, `RLIMIT_NPROC` is per user, detached descendants are not contained | `account_macos.rs` (a pool of four sandbox accounts, `sudoers` Runas_Alias, footprint supervisor) | Measured on hosted macOS 15 for one account; the pool's overlap and terminal tests (`tests/macos_account.rs`) await their first macOS CI run | Record the pool's CI evidence | Yes, until CI passes |
| Linux aggregate limits need the user manager | Without a running systemd user manager a run is bounded per process (rlimits, in-namespace task limit), not as a whole | `boundary_unix.rs` `cgroup_scope` | Probe `resource_limits: rlimit` | Delegate a cgroup subtree to the runner where systemd is absent (a root-installed helper), or document the host requirement | No (per-process bounds still hold) |
| Rust through rustup, Node through a version manager | Governed home mounts on Linux (`home_toolchains.py`): a rustup proxy mounts `~/.cargo/bin` and `~/.rustup` read-only, never `~/.cargo` (credentials, registry cache), with `CARGO_HOME` in the copy and `RUSTUP_AUTO_INSTALL=0`; an nvm Node mounts only its version folder. `/etc/alternatives` (links only) is mounted so `cc` resolves | `home_toolchains.py`, `boundary_unix.rs` | Measured in WSL2 Ubuntu under Bubblewrap: a fresh Cargo project built and ran with the owner's rustup, `~/.cargo/credentials.toml` unreachable, Cargo's home in the copy. nvm covered by unit tests only (no nvm on the measured host) | Measure nvm, and npm and Cargo installs with downloads on end to end; rustup and nvm on macOS (the account cannot read the owner's home) | No (refused, not unsandboxed) |
| Network mediation | Allow-listed downloads exist (off by default) on Linux and on Windows' restricted account; remaining gaps limit where they hold | `egress_runtime.py`, `egress_bridge_linux.rs`, `macos_profile`, `account_windows.rs` | Measured end-to-end on WSL2 Ubuntu 24.04 and Windows 11 (see `NATIVE_SANDBOX_MIGRATION.md`) | macOS Seatbelt rule is unmeasured (needs a macOS run); Windows loopback: setup installs a connect-layer WFP filter permitting only the proxy ports 47300–47363 and the OS dynamic range, so host services on fixed ports are blocked but one on a dynamic port is reachable and a sandboxed fixed-port server cannot be reached by its own command (WSL2 has neither gap); measured on Windows 11 and now a required observation, so a host set up earlier refuses until setup runs again; an AppContainer-only Windows host keeps runs offline; the run credential can appear in a tool's own error output until the run ends; HTTP (non-TLS) and non-443 ports are not offered | Yes |
| Background, interactive and PTY execution | Background runs and terminals on Linux (Bubblewrap), Windows' restricted account, the macOS sandbox accounts and WSL2. A POSIX background run is started under the detached supervisor and survives a restart of Raiker, downloads included (the supervisor holds the proxy) | `NativeSandboxProof.features`, `conpty_windows.rs`, `boundary_unix.rs` `attach_terminal`, `supervisor.py` | Windows terminal measured on Windows 11 as the account (`tests/test_sandbox_terminal.py`); Linux pipe-to-terminal relay measured in WSL2 Ubuntu under Bubblewrap; macOS awaits CI | Windows: a pool of four accounts (measured on Windows 11: runs in two copies overlap on different accounts and cannot read each other's copy), so a fifth concurrent copy waits; no restart reattachment on Windows (the supervisor needs an authenticated named-pipe design); terminal size is fixed at 120x30 on Windows; a prompt without a trailing newline shows only when more output arrives (the redactor releases whole lines) | Yes |
| Plugin code, local MCP stdio | Run in the native sandbox: the script's folder is copied into a throwaway folder and runs with no network; hosts without an enforced boundary refuse | `sandboxed_program.py`, `mcp.py`, `sandbox.run_command` | `tests/test_mcp_sandbox.py`, `tests/test_plugin_sandbox.py` (real boundary, Windows 11 restricted account) | A server or plugin sees only its own folder, so one that reads the project (a file-system server) cannot; it has no network even with downloads on; on Windows its interpreter must be a system install (the project's `.venv` and a per-user Python are out of the account's reach) | Yes |
| Model conversion | Runs on Linux from an owner-installed llama.cpp (`RAIKER_LLAMA_CPP_DIR`); refused elsewhere and without one | `raiker/models/conversion.py` `NativeConversionRunner` | `model_conversion_native_toolchain_required` (none named), `model_conversion_platform_unsupported` (Windows, macOS) | Ship llama.cpp's converter and quantizer with Raiker (the converter needs its Python requirements); on Windows and macOS mount or stage the model read-only for the sandbox | No (refused, not unsandboxed) |
| WSL2 backend | Opt-in, the admin-free option on Windows (Claude Code's own model). Set up without elevation from Ubuntu Base 24.04.4 (checksum verified); interop measured inside the sandbox against an outside control | `wsl_windows.rs`, `wsl_paths.rs` | Measured on Windows 11 (2026-11-02): every observation enforced including `windows_interop`; commands and a terminal run through `CommandService` | Package the static (musl) Linux runner in the installer (built in CI) and offer Ubuntu Base download from Settings with its checksum; hosted Windows runners cannot run WSL2, so evidence stays from owners' machines | No for native-Windows path |
| Runner publisher signing | Package-relative SHA-256 is integrity, not authenticity. Raiker now reports `publisher_verified` when the installed runner's Authenticode signature matches a publisher and key pinned in its own code (`runner_publisher.py`), never a file beside the binary; the packaging workflow already signs with Apple, Authenticode and Linux identities when their secrets exist and refuses a required one that is missing | `runner_publisher.py`, `.github/workflows/desktop-package.yml` | `runner_trust: package_relative_integrity` (no release certificate yet; pins empty) | Owner: obtain release certificates, add them as repository secrets, and pin the Authenticode subject and key SHA-256 (and the Apple team ID) in `runner_publisher.py`; then require `publisher_verified` in release builds | Yes |

The full inventory and checklist are in
`docs/architecture/NATIVE_SANDBOX_MIGRATION.md`.

## Goal

Make Raiker a secure AI product that combines **four** things: a polished AI
assistant, a governed **personal autonomous agent**, **a capable coding/build agent**, and an
extensible governed agent platform.

As an assistant, Raiker should help users understand, reason, decide, and
communicate through a polished conversational experience. As an agent, Raiker
should be able to plan tasks, gather context, use tools, execute approved
actions, verify outcomes, and explain what it did. As a coding agent, Raiker
should read a repository, make the change, run the tests, read the failure and
iterate to green, in one governed session. As a platform, Raiker should provide
the governed runtime foundation for models, tools, plugins, interfaces, memory,
approvals, audit events, checkpoints, and integrations.

Governance, observability, policy awareness, control and security are **inherent
properties** of that runtime, not optional layers added around the agent.

> **Which open work blocks which pillar is in [`PILLAR_MAP.md`](PERSONAL_AUTONOMOUS_AGENT_SPEC.md),
> and how an action reaches an executor at all is in
> [`GOVERNANCE_ENTRY_PATHS.md`](PERSONAL_AUTONOMOUS_AGENT_SPEC.md).** This preamble is
> repeated in several plans because each is read on its own; the pillar map is
> the one place that says what the whole set adds up to.

Raiker must support user-owned model choice across LLM backends — local models
such as llama.cpp, Ollama, and LM Studio; home-lab runtimes such as vLLM;
private-network providers; and hosted API providers such as Anthropic, OpenAI,
Gemini, and OpenRouter. No model, interface, plugin, or capability should
bypass governance. Every action must remain policy-aware, observable,
auditable, approval-driven where required, human-governed, user-controlled, and
fail-closed by design.

## Security posture (read before adding any restriction)

Raiker is **owner-authoritative and monitored, not prevention-by-restriction.**
Security is not restricting the user; it is a frictionless system that lets the
owner operate securely without having their access taken away. Do **not** put a
hard block in front of the owner's legitimate choices (e.g. connecting a remote
MCP server) by default — **allow, monitor, surface anomalies as findings +
notifications, and give the owner an instant stop plus an automatic revocable
pause for the irreversible/high-severity cases.** Reserve hard prevention for a
last resort and justify it against this posture. Full statement:
`docs/architecture/SECURITY_AND_POLICY.md` → "Security Philosophy". The rules below still hold
and are compatible with it:

# To be fixed

## ~~Live specs that predate the Permissions redesign~~

**Closed 2026-11-25.** No live spec asserts the old layout (the 2026-11-17 entry
below); RT-1125-05 re-ran the last two that moved, 10 of 10. Kept for the record.

Found on 2026-11-02 while running the real-model journeys (BETA_RELEASE_PLAN,
run record). About twenty live specs, including `model-connection-anthropic-live`
LC-03 and LC-04, still wait for a `"Search capabilities"` field and
`.cap.card` rows. QUI-L06 replaced both with a category rail and a list-detail
view. Each times out before testing anything, so it reports nothing about the
product.

**Fix:** move each spec to `enableCapability` in `web/e2e/hosted-provider.ts`
(which already walks the category rail), or to its pattern for turning a
permission off. Re-run every spec against a fresh host. The
specs updated in PR #245 are the model.

**2026-11-14 — reduced** ([FIXED-1444](FIXED_ITEMS.md#fixed-1444--older-live-specs-could-not-reach-permissions-a-confirm-or-stop-safely)).
`openPermission` and `setPermission` in `hosted-provider.ts` now walk the rail;
seventeen specs call them, including `model-connection-anthropic-live`
LC-03/LC-04 and `web-access-turn-control-live`. **2026-11-15 — reduced again**
([FIXED-1467](FIXED_ITEMS.md#fixed-1467--three-live-specs-still-drove-the-permissions-page-qui-l06-replaced)):
`bug-239-unset-gate-honesty`, `bug-58-known-limits` and
`round-2026-10-02-memory` moved to the detail pane. **2026-11-16 — reduced again**
([FIXED-1482](FIXED_ITEMS.md#fixed-1482--five-live-specs-still-drove-the-permissions-page-qui-l06-replaced)):
`b9-repository-code-map`, `gcr-provider-validation-and-workspace`,
`memory-restart-provider-composer`, `round-2026-09-04-priority` and
`round-2026-09-15-typed-and-authority` use the rail helpers (type-checked, not
yet re-run live). **2026-11-17 — the last two rewritten**
([FIXED-1489](FIXED_ITEMS.md#fixed-1489--two-live-specs-still-asserted-the-permissions-and-settings-layouts-qui-l06-replaced)):
`release-readiness-2026-09-13` and `removal-review-permissions-2026-09-14`
assert the same rules on the rail and pass live (10/10). No live spec asserts
the old Permissions layout any more. LC-03's first check expects *On by connection*,
which holds only on a workspace where the gate was never turned on by hand.

## Windows high-DPI window restoration

On a Windows display at 150% scaling, the Electron shell geometry test observed
a requested 900×640 window saved as 901×641 and restored as 904×643. The shell
test fixture uses a fixed scale of 1 to make its exact-size CI assertions
deterministic, but this does not verify high-DPI restoration. Investigate the
Electron/Windows bounds conversion and add a separate high-DPI regression test
before claiming exact window-size restoration at non-default scale factors.

## Local voice delivery — release blockers

**2026-11-02 — planned.** The managed speech engines, the install-time voice
choice and native conversation are specified in
[VOICE_CONVERSATION_SPEC.md](VOICE_CONVERSATION_SPEC.md) (Phase V1 is beta P0
VD-1 in [BETA_RELEASE_PLAN.md](BETA_RELEASE_PLAN.md)).

The local-only privacy changes do not complete the requested voice experience.
Before beta, provide a verified managed speech engine and model installer with
process lifecycle and recovery; validate Design dictation end to end and make
the composer controls consistent; validate cancellation, permissions and recording limits
end to end; and test real recognition plus packaged Windows, macOS and Linux
releases. Existing local servers are configured manually. A successful mock
transcription does not demonstrate model accuracy or packaging support.
The speech routes now also use the existing local-request guard, but their
full remote and proxy threat boundary still needs end-to-end validation.
Record installation artifact provenance and checksums before running
downloaded code. No cross-platform release validation has been performed here.

On Windows, an optional real-engine test passed for the English JFK fixture
using the CPU-only whisper.cpp b5454 binary and multilingual tiny model after
checking their published SHA-256 hashes. The 11-second fixture took about 0.44
seconds through Raiker's transcription function on the test machine. Hindi,
microphone capture, managed installation and packaged applications remain
unverified; this single measurement is not a performance guarantee.
The optional `tests/test_speech_real_engine.py` takes a loopback endpoint in
`RAIKER_SPEECH_TEST_ENDPOINT` and, per language, a WAV path and expected text in
`RAIKER_SPEECH_TEST_EN_WAV` / `RAIKER_SPEECH_TEST_EN_TEXT` or the corresponding
`HI` variables. It skips languages without those inputs. The tested sources
were the upstream whisper.cpp b5454 Windows x64 archive, the pinned multilingual
tiny model from ggerganov/whisper.cpp, and the upstream JFK WAV sample.

## Reading order

1. **Open-defect index** — the table below is the current source of truth for status.
2. **Open defect records** — BUG-194, BUG-248, BUG-287, BUG-339, BUG-348, BUG-355, BUG-356 and BUG-359, in numeric order.
3. **Verification follow-up** — newly observed failures that still need triage.
4. **Reference baseline and decisions** — verified behavior and historical direction; these sections do not add open defects.

Open defects originally found while executing
[the live manual test plan](TESTING.md) against a running
`raiker-web` on **2026-07-26**, hosted Anthropic `claude-haiku-4-5-20251001`.

Each entry states what was observed, the reproduction, the root cause in code,
and the proposed fix. Every deferred item found by the FIXED-01 through FIXED-48
audit is an explicit BUG with a required user-interface outcome, so closing
backend work cannot leave an invisible or misleading product surface.

**Closed entries live in [`FIXED_ITEMS.md`](FIXED_ITEMS.md).** They are still
evidence — what was observed, the root cause, and the user-interface outcome that
had to be true before it could be called closed — but they are no longer mixed in
with the open work, so this document answers one question: what is left.

[`GAP_BUILD_CHAT.md`](BUILD_WORKSPACE_SPEC.md) — GAP-BUILD and GAP-CHAT — are not defects. They are the itemised
distance between what Build and Chat ship today and what each is meant to be:
Build as an autonomous coding agent that closes its own loop, Chat as a general
agentic work assistant that acts across the owner's tools and files. They are
written to the same standard as the defects: what exists today with the file
that proves it, what is missing, and the concrete work.

Evidence: `screenshots/not-working/` (defects),
`screenshots/working/` (verified behaviour).

**Only unresolved BUG entries are indexed below.** Closed bugs and completed memory/governance reviews are recorded in [`FIXED_ITEMS.md`](FIXED_ITEMS.md), with historical rationale in Git history. The separate [Build/Chat capability gap ledger](BUILD_WORKSPACE_SPEC.md) is not a BUG list.

**Historical ID collision:** `BUG-280` was reused for two unrelated findings. The closed Observability empty-state defect is [FIXED-391](FIXED_ITEMS.md#fixed-391--one-tab-in-the-observability-hub-answered-an-empty-list-with-a-grey-line); the weather/provider live-evidence `BUG-280` closed in two halves, the clock as [FIXED-539](FIXED_ITEMS.md#fixed-539--a-real-turn-now-answers-from-raikers-clock-and-the-weather-half-still-cannot-be-measured-here) and the weather as [FIXED-926](FIXED_ITEMS.md#fixed-926--a-real-model-read-real-weather-from-open-meteo-was-bug-280).

| ID | Severity | Area | Status |
|---|---|---|---|
| [BUG-360](#bug-360--legacy-answers-copied-from-stale-history-have-no-memory-provenance) | High | Memory privacy | Code closed 2026-11-17 ([FIXED-1492](FIXED_ITEMS.md#fixed-1492--bug-360-stayed-open-after-its-legacy-barrier-shipped)): legacy context is withheld once a memory changes; the owner's retained reproducer still needs one re-run |
| [BUG-194](#bug-194--the-governed-shell-has-an-os-boundary-but-no-interactive-background-or-remote-execution) | Low | Shell / sandbox / recovery | Open — rechecked 2026-10-19: Docker Desktop and Ollama are reachable on this host, but the mandatory live bypass/revocation/credential proof and production signing anchor remain |
| [BUG-248](#bug-248--twenty-seven-live-specs-still-sign-in-inside-a-test-body) | Low | Live test harness | Open remainder — reduced again 2026-09-29 by four (`composer-parity-and-turn-honesty`, `fts5-mem03-bug194`, `mem04-bug194-observations`, `bug-37-39-40-41`), each re-run live and brought up to the product; converting them found [FIXED-632](FIXED_ITEMS.md#fixed-632--an-approval-card-covered-settings-save-changes) and [FIXED-633](FIXED_ITEMS.md#fixed-633--choosing-the-default-density-closed-the-panel-it-was-chosen-in). Ten sign in on their own: three must, and seven provider scenarios can now be converted one at a time with reachable providers |
| [BUG-287](#bug-287--the-image-provider-round-trip-is-unverified-against-a-real-provider) | Medium | Design / image runtime / live evidence | Open remainder — reduced 2026-10-18: real OpenAI generation, edit, four-result variation, lineage, permission-off refusal and empty-allowlist refusal passed; a source-image provider refusal and a live research-reference **Sent with** check remain |
| [BUG-339](#bug-339--the-issue-to-pull-request-routine-has-a-template-and-no-runner) | Low | Tasks / routines | Open remainder — reduced 2026-10-18 ([FIXED-950](FIXED_ITEMS.md#fixed-950--the-issue-to-pull-request-routine-can-now-be-scheduled-as-a-build-task-bug-339-reduced)): the template schedules a governed Build task from Settings → GitHub; RR-40 live evidence against a consented repository remains; 2026-10-19 the pull request receipt ([FIXED-974](FIXED_ITEMS.md#fixed-974--a-pull-request-raiker-opened-was-known-only-from-the-create-response-br-12)) and the task's repository binding ([FIXED-976](FIXED_ITEMS.md#fixed-976--a-scheduled-build-task-ran-in-whatever-repository-build-was-pointed-at-br-02)) the run will read back are in place |
| [BUG-348](#bug-348--the-design-canvas-is-edited-by-keyboard-and-inspector-only-and-five-dw-requirements-are-still-partial) | Medium | Design / composition | Open remainder — reduced 2026-10-20 ([FIXED-998](FIXED_ITEMS.md#fixed-998--a-layer-could-only-be-moved-with-the-arrow-keys-dw-02-bug-348) to [FIXED-1010](FIXED_ITEMS.md#fixed-1010--after-a-restart-the-design-agent-said-no-chat-model-was-connected)): pointer editing, imports, components, notes, vector PDF and proposal receipts ship; 2026-11-15 selecting inside a group on the canvas ([FIXED-1457](FIXED_ITEMS.md#fixed-1457--a-layer-inside-a-group-could-not-be-selected-on-the-canvas-bug-348-dw-02)); presentation and Word export since 2026-11-17 (FIXED-1486, FIXED-1493); brand-guide import and system-level components remain |
| [BUG-355](#bug-355--goals-ship-without-intake-from-chat-validator-backed-criteria-or-a-restart-scenario) | Medium | Goals / personal agent | Open remainder of PA-D01 — 2026-11-15 a goal starts from a Build answer ([FIXED-1456](FIXED_ITEMS.md#fixed-1456--a-goal-could-be-started-from-chat-but-not-from-build-bug-355)); the first slice shipped 2026-10-20 ([FIXED-1039](FIXED_ITEMS.md#fixed-1039--an-outcome-could-live-only-in-a-chat-transcript-there-was-no-durable-goal-goal-01-pa-d01) to [FIXED-1048](FIXED_ITEMS.md#fixed-1048--a-goal-had-no-budget-across-its-steps-goal-10-pa-d01)) |
| [BUG-356](#bug-356--execution-profiles-govern-goal-steps-only-and-cover-one-data-class) | Medium | Execution profiles / models / data handling | Open remainder of PA-D02 — 2026-11-15 Chat and Build are held to the profile and a custom endpoint on this machine is local ([FIXED-1454](FIXED_ITEMS.md#fixed-1454--a-custom-endpoint-on-this-machine-counted-as-hosted-bug-356), [FIXED-1455](FIXED_ITEMS.md#fixed-1455--execution-profiles-bounded-goal-steps-and-nothing-else-bug-356)); the first slice shipped 2026-10-20 ([FIXED-1049](FIXED_ITEMS.md#fixed-1049--there-was-nowhere-to-say-where-a-goals-work-may-run-prof-01-pa-d02) to [FIXED-1051](FIXED_ITEMS.md#fixed-1051--changing-the-boundary-would-have-applied-silently-to-work-in-flight-prof-03-pa-d02)) |
| [BUG-359](#bug-359--remote-access-is-verified-live-on-linux-only-and-has-five-known-limits) | Low | Host / remote access | Open remainder of BUG-347/BUG-358 — remote access shipped 2026-10-26 ([FIXED-1266](FIXED_ITEMS.md#fixed-1266--a-proxy-that-sent-no-forwarding-header-was-still-read-as-local-bug-347-review) to [FIXED-1273](FIXED_ITEMS.md#fixed-1273--security-settings-showed-their-defaults-as-the-accounts-state-while-loading-found-live)); live runs on Linux only; 2026-11-15 four of the five limits and the cosmetic notes closed ([FIXED-1446](FIXED_ITEMS.md#fixed-1446--the-lock-screen-on-another-device-said-on-this-computer-bug-359) to [FIXED-1451](FIXED_ITEMS.md#fixed-1451--every-request-through-a-reverse-proxy-shared-one-rate-limit-bucket-bug-359)) |

The open defects below retain their original reproductions and remediation contracts. Closed defect evidence is in [`FIXED_ITEMS.md`](FIXED_ITEMS.md); previously removed topic-review rationale remains in Git history.

---


## BUG-360 — Legacy answers copied from stale history have no memory provenance

**Severity: High. Area: Memory privacy. Status: Code closed 2026-11-17; one
owner re-run remains.**

**2026-11-17 — reconciled** ([FIXED-1492](FIXED_ITEMS.md#fixed-1492--bug-360-stayed-open-after-its-legacy-barrier-shipped)).
The provenance graph and the conservative legacy barrier asked for below
shipped in `c2e7871` on 2026-11-10 with tests and were never recorded: once any
memory is forgotten, corrected, archived, expired or purged, a conversation
whose memory context predates complete provenance is withheld from ambient
recall, clean history stays available and transcripts are never erased. What
remains is one run of the retained reproducer (`output/beta-memory-final`, the
owner's Windows workspace) against this build, read back in a new chat.

FIXED-1387 excludes source conversations and answers linked by `turn_recalls`.
An older diagnostic workspace still reproduces a third answer that had already
copied a forgotten fact from ambient history before this fix. That answer has
no direct memory recall row; historical `context_gathered` events record source
types, not the contributing session IDs. Reusing it can revive the copied fact.
The fresh-workspace T-04 slice passes, but does not qualify this legacy case.

Needed: safe handling of untracked historical context and transitive provenance
for newly recalled conversations, with a regression that preserves unrelated
owner history and prevents copied facts from returning. Do not silently erase
transcripts or label full forgetting qualified. Reproducer retained in
`output/beta-memory-final`; failed Playwright read-back retained in the run log.
Deleting the affected conversations through the owner UI is an explicit
workaround, not an automatic migration or acceptance result.

## BUG-194 — The governed shell has an OS boundary, but no interactive, background or remote execution

**Severity: Low (was Medium, was High). Area: shell / sandbox / recovery.
Status: Open — reduced three times.**

**2026-08-28 verification.** Docker is installed but its daemon is unavailable
on this host, and Podman is not installed. Raiker therefore continues to refuse
container-network execution rather than claim unverified direct-DNS/direct-TCP
bypass, active-stream revocation, or copy-on-write credential-delivery proof.
The container proof and a production signing anchor remain open.

**2026-10-19 recheck.** Docker Desktop 4.88.1 answered `docker version` and
the local Ollama service answered `ollama list`; Podman is still not installed.
That removes the stopped-daemon blocker from this host, but it does not close
the defect: the repository still has no live proof that an approved container
allows only the declared egress, refuses a bypass, revokes an active stream,
or delivers credentials through the copy-on-write/delta-quarantine path. The
production signing anchor is also still absent. The product therefore remains
correct to keep `filtered_network` and credential delivery unadvertised.

**2026-08-21 update.** Foreground SSH and Daytona now enter the same
`CommandService` lifecycle through a canonical length-prefixed envelope, exact
SSH host-key pin, Daytona cost reservation and fixed remote supervisor path;
neither falls back to the host. Container egress has normalized domain/port
policy, public-address pinning, HMAC-scoped grants, revocation state and a real
CONNECT proxy. Credential work has a disposable workspace/Git snapshot,
failure-closed scanner, discard-only quarantine API and review UI. Runner trust
distinguishes publisher-verified, package-relative and developer-unverified
postures, and placeholder supervisor digests were removed.

The item remains open for unproved parts: this host had no Docker/Podman daemon
for live direct-DNS/direct-TCP bypass, active-stream revocation or credential
copy-on-write delivery/merge tests, and no production signing anchor. Windows
PTY and restart reattachment remain explicitly unsupported. Configuration
never turns any of these capabilities on.

**What changed, 2026-08-15.** A governed command now runs inside a real
operating-system boundary, and what that boundary enforces is **measured rather
than declared**. Closed as [FIXED-195](FIXED_ITEMS.md).

**What changed, 2026-08-17.** The two rows this entry called the smallest are
closed as [FIXED-229](FIXED_ITEMS.md), and they were built the way the entry said
they had to be — as components, together, with the enforcer.

The 2026-08-16 review declined to advance them on the grounds that background
execution needs "a supervisor that outlives the turn together with the
agent-facing tool that makes a background run observable; shipping either half
alone is worse than refusing." That reasoning was right and is what this round
followed. Both halves shipped in one change:

* **The enforcer.** Every background run holds a lease. A thread renews it only
  while the process it is watching is alive and this runtime is up, so a lease
  that keeps moving forward *is* the evidence of a live run and a lease that
  stops is evidence of the opposite — including on a hard kill, where no handler
  of ours runs at all. `reconcile_leases` terminates and finalises any run whose
  lease lapsed, with a receipt naming `command_background_lease_expired`. A
  foreground run holds no lease and is never swept, so a missing lease is never
  read as an expired one. A background run is also bounded by a hard two-hour
  ceiling, because a run with no deadline is a run whose lease renews forever and
  the reclaim path would never fire.
* **The observing half.** `background_run` — `list`, `poll`, `log`, `wait`,
  `kill`, `input` — owner-scoped on every action, reading the durable run row and
  the already-redacted output chunks. It starts nothing and grants nothing: a run
  it can see is one the session's command grant already authorised.

**The tool is not called `process`, and that matters.** The original entry named
it `process`. That name already routes to the `process_execution` capability —
arbitrary host process control, which the runtime classifies as critical and the
policy holds for approval. Registering an observation tool under it would have
attached a read verdict to host process control. The collision surfaced as a
hard `policy actions cannot have conflicting verdicts: process` failure rather
than a silent widening, which is the invariant working.

**PTY and raw input are closed on POSIX and stay open on Windows.** `openpty`
gives the child a controlling terminal and `background_run action=input` types
into it; the proof is that the *program* read the bytes, not that the terminal
echoed them. Windows is unchanged and the reason is unchanged: `CreatePseudoConsole`
builds its console objects in the caller's context, unreachable from an
AppContainer token, and `PROC_THREAD_ATTRIBUTE_PSEUDOCONSOLE` is documented as
incompatible with the handle-list attribute the boundary requires.
`pty_supported()` reports the platform's real answer, and input to a run without
a terminal is refused as `command_input_requires_pty` rather than written to a
pipe where the bytes would arrive and the effect would not.

**What changed, 2026-08-17 (second pass).** The two rows this entry had left as
the largest components are closed as [FIXED-238](FIXED_ITEMS.md) and
[FIXED-239](FIXED_ITEMS.md), and they were built the way the entry said they had
to be — together, because each alone is worse than neither.

* **Restart reattachment.** A background run is started inside a detached
  supervisor that is a module of the Raiker package, so it is packaged by
  construction. It holds the child in its own session, the deadline that bounds
  it, the redactor, and an append-only journal, and it is reached over an
  `AF_UNIX` socket speaking the authenticated frames the protocol codec already
  had cross-language vectors for. The socket path and the instance key live
  encrypted in `command_runs.encrypted_backend_handle`, so **reattachment is an
  authentication rather than a pid lookup** — which is precisely the objection
  this entry raised against building it on a pid file. Every case the runtime
  cannot prove — no handle, a locked vault, a socket that is gone, a socket that
  fails the key — still produces the honest `lost` receipt.
* **Persistent environment.** The container's name is a function of owner,
  session and profile rather than of the run, so a session's second command
  lands in the boundary its first one left behind. Persistence shipped with its
  reset, because an environment that accumulates state and can never be cleared
  is worse than one that never persists.

**Still observed.** Select `native_sandbox` and request network, credential, SSH
or Daytona execution and the backend fails closed with the corresponding named
reason; the native sandbox additionally still refuses background, PTY and
persistence, because its capability set comes from the host probe and none has
been measured inside an AppContainer — and per-run AppContainer profiles stay
deliberate, since the container SID is a pure function of the name. On
**Windows**, restart reattachment is refused by name
(`command_supervisor_platform_unsupported`) and a background run is still
reconciled to `lost` across a restart.

**Root cause, per item.** Each of these is a component rather than a flag, which
is why none of them was half-built:

| Remaining item | Why it is not built |
|---|---|
| ~~**Background start/poll/wait/log/kill**~~ | **Closed 2026-08-17** as [FIXED-229](FIXED_ITEMS.md#fixed-229--a-governed-command-could-not-outlive-its-turn-and-nothing-could-be-typed-into-one) on the `local_native` backend, with the lease, the reclaim path and the `background_run` tool shipped together. Not claimed for `native_sandbox`, whose capabilities come from the host probe. |
| ~~**PTY and raw input**~~ | **Closed on POSIX 2026-08-17** as [FIXED-229](FIXED_ITEMS.md#fixed-229--a-governed-command-could-not-outlive-its-turn-and-nothing-could-be-typed-into-one). Windows unchanged: `CreatePseudoConsole` builds its console objects in the caller's context; they are not reachable from an AppContainer token without an explicit capability, and `PROC_THREAD_ATTRIBUTE_PSEUDOCONSOLE` is documented as incompatible with the handle-list attribute the boundary requires. A PTY that only works outside the sandbox is not the control the row describes. |
| ~~**Restart reattachment**~~ | **Closed on POSIX 2026-08-17** as [FIXED-238](FIXED_ITEMS.md#fixed-238--a-background-run-could-not-survive-the-restart-of-the-runtime-that-started-it), with the detached supervisor, the authenticated `AF_UNIX` control channel and the encrypted restart-safe handle shipped together. Windows unchanged and refused by name: a named pipe is reachable by name from any session on the machine, so the equivalent needs its own design and its own proof rather than the same code with a different transport. |
| ~~**Persistent environment**~~ | **Closed for the container backend 2026-08-17** as [FIXED-239](FIXED_ITEMS.md#fixed-239--the-command-container-was-rebuilt-around-every-command-so-nothing-could-persist), together with the owner's reset and reset-and-clear-cache controls. Per-run AppContainer profiles are still created and deleted around each command, deliberately: a predictable container name is a hole, because the container SID is a pure function of the name. |
| **Filtered domain egress** | The AppContainer loopback exemption needs elevation, and a Linux proxy-only namespace is a separate netns build. Refused with a named reason on every backend rather than partially claimed. |
| **Credential delivery and delta quarantine; SSH; Daytona** | Unchanged. None is a local subscription client or external coding assistant control; all three remain storage contracts and selectable-but-refused profiles. |
| ~~**Container session supervisor**~~ | **Closed 2026-08-17** as part of [FIXED-239](FIXED_ITEMS.md#fixed-239--the-command-container-was-rebuilt-around-every-command-so-nothing-could-persist): the session's container is created once and reused, liveness is asked of the runtime rather than assumed, and the backend is held for the life of the service so there is somewhere to remember it. |
| **Signature verification of the runner** | The runner's SHA-256 is recorded at build time, checked before use, and carried into the receipt. That detects corruption and casual replacement; it is **not** protection against an attacker with write access to the install directory, who could replace Raiker itself. Authenticode chain verification is not implemented. |

**Required fix.** For each remaining row: Windows PTY and Windows restart
reattachment once the ConPTY/AppContainer and named-pipe-authorisation questions
are settled by a spike; an authenticated domain proxy with DNS/address checking
and active revocation; purpose-bound credential delivery plus two-pass delta
quarantine; and SSH/Daytona supervisor adapters. Prove every backend
independently and preserve the no-fallback and honest-`lost` rules.

**Required user-interface outcome.** Further met. Runtime shows the exact probed
boundary and its six measured observations, and Build shows the boundary a
command ran in plus failure navigation. Background and PTY are agent-facing
controls rather than interface ones — an agent starts and observes a background
run through `run_command`/`background_run`, and the run appears in the same
owner-visible command list, with the same receipt, as a foreground one. Each
environment card now lists the capabilities that boundary really has, built from
the backend's own `CommandFeatures` rather than from configuration, and carries
the **Reset environment** and **Reset and clear cache** controls where — and
only where — the boundary persists. **Filtered network remains absent** rather
than disabled: an absent control is the honest projection of an unbuilt
capability, where a disabled one implies it is a setting away. No row may turn
green from configuration or specification alone.

## Verified working (no action needed)

Recorded so the fixes above are read against the right baseline. Re-verified end
to end on **2026-08-08** against hosted Anthropic (see
[the live manual test plan](TESTING.md) for the full round):

first-run bootstrap and owner sign-in; **all 14 routes and 22 hub tabs with 0
console errors**; connecting a hosted provider from the web app and pinning a
model from the live catalogue; **all ten Anthropic models answering a live turn**;
a real streamed turn with sanitised Markdown (headings, lists, GFM tables,
fenced code); conversation memory within a chat and isolation between chats;
per-chat and provider all-time cost; recent-chat list; chat search over titles
and message text; the four task types (immediate, scheduled, daily routine,
background agent) with parent nesting, priority, counters and stop; the approval
lifecycle end to end — proposal, unified diff, **Approve and execute once**, the
file on disk, and the resumed turn; the file inspector for a generated Markdown
file and for a generated PDF; **Export conversation… in HTML, Markdown and PDF**
plus **Print / Save as PDF**; markdown → PDF through `create_document`; document
and image attachments reaching the model with source citations; MCP server
create / connect / discover / **call from Chat** under the owner's decision mode,
with the result marked untrusted; Build repository connect, code-map build and
`code_map_search`; `update_plan` checklists and `spawn_subagent`; capability
step-up (reason required, Confirm disabled until supplied); the deferred domains
CCTV, finance, medical and home security offering no row at all; Observability's
seven tabs on real data; Settings' sections; theme cycling system → light → dark;
the notification centre and Mark all read; the STOP switch; and adaptive
navigation at 375 / 768 / 1024 / 1440 px with no horizontal overflow, correct
`aria-expanded`, and focus returned to the trigger.

---

## BUG-248 — Twenty-seven live specs still sign in inside a test body

**Severity: Low. Area: live test harness. Status: Open remainder — raised
2026-08-30 while closing [BUG-229](FIXED_ITEMS.md#fixed-324--thirty-seven-live-specs-each-carried-their-own-sign-in),
reduced from twenty-seven to twenty the same day
([FIXED-328](FIXED_ITEMS.md#fixed-328--one-owner-for-the-whole-live-suite)),
to **twelve** on 2026-09-04, to eleven on 2026-09-21 and to **nine** on
2026-09-28, then recounted as **ten** on 2026-09-29 under the stricter
test-body definition below.**

**2026-10-18, later — the seven type a key, so they are owner-run.** Each of
the seven fills a provider key from `RAIKER_LIVE_*_KEY` into the Models dialog.
An agent session must not enter a real provider key, so each conversion is
re-run by the owner with those variables set, or after the specs are taught to
reuse a connection the owner made through Models.

**2026-10-18 — provider access is no longer the reason to defer the seven.**
OpenAI, OpenRouter, Anthropic and Ollama each completed a real turn from this
host while closing [FIXED-944](FIXED_ITEMS.md#fixed-944--all-four-providers-answer-the-owner-identity-question-with-the-chosen-name).
The seven provider scenarios are still converted only one at a time and re-run,
as this entry requires. The same round also found that `signInAsOwner` rejected
the current exact **Welcome** heading; [FIXED-946](FIXED_ITEMS.md#fixed-946--the-live-sign-in-helper-rejected-the-current-welcome-heading)
repairs that shared precondition without changing the inline-sign-in count.

**2026-10-19 live recheck.** In a fresh isolated workspace, the supplied
Anthropic key was entered through Models (never written to a spec or log) and
`anthropic-key-live.spec.ts` passed its real catalogue round. This is provider
access evidence only; it does not convert the remaining inline sign-ins or
close the ten-spec remainder, which still requires each scenario to be
converted and re-run with its own real provider.

**2026-09-29 — four more, and two product defects behind them.**
`composer-parity-and-turn-honesty-live`, `fts5-mem03-bug194-live`,
`mem04-bug194-observations-live` and `bug-37-39-40-41-live` sign in through
`signInAsOwner`. Each signed in on its first run and then failed on the product
having moved — Memory's recall posture now on *Recall & indexing* with the picker
on Settings → Memory engine, Observations on *Suggestions*, the terminal button
named *Show the governed terminal*, Tasks opening on its composer, message search
an explicit **Search message text**, density under a disclosure — and each was
brought up to the product rather than relaxed. Two of the failures were the
product, not the spec, and are fixed:

* the retention step passed on one run and timed out on the next because an
  approval card covered Settings' **Save changes**
  ([FIXED-632](FIXED_ITEMS.md#fixed-632--an-approval-card-covered-settings-save-changes));
* choosing *Comfortable* closed the disclosure it was chosen in
  ([FIXED-633](FIXED_ITEMS.md#fixed-633--choosing-the-default-density-closed-the-panel-it-was-chosen-in)).

`checkModelReady` now takes the first outcome it finds: an exhausted account
says so twice, as a chip and as the outcome line. That is how the round found
the provided key's credit balance exhausted part-way through, confirmed against
the provider directly. Every step of the four was run live after its edit;
`fts5`'s second test could not be re-run end to end after that point, so its
corrected search step was driven on its own against the transcript its earlier
turn had written, and passed.

**The count, recounted.** This entry counted sign-ins inside a test body.
Counting every live spec that signs in without the shared helper gives ten after
this pass: `review-first-run-honesty`, `wizard-workbench-composer` and
`workbench` must keep their own, and `add-01-container-providers`,
`add-03-machine-identity-providers`, `bug-29-34`, `bug-36-38-42-43`,
`bug-69-model-readiness`, `governed-shell-provider-matrix` and
`review-provider-matrix` each need OpenRouter, OpenAI, Gemini or Ollama. Those
providers are now reachable here except for Gemini, so these scenarios can be
converted and re-run in later one-spec passes; the rule below still says they
are not converted blind.

**2026-09-28 — two more, and the one reverted on 2026-09-04 among them.**
`review-readiness-probe-live` and `c17-b14-recall-and-inline-diff-live`, run
against the second 2026-09-28 round's workspace with a key that answers. Both
signed in through the shared helper on the first run and then failed on the
product having moved, never on the sign-in:

* `review-readiness-probe` waited for a **Hosted** tab the Models redesign
  removed. It now reaches the card through `hostedProviderCard`, and asserts
  what its title claims — that **Test** settles on an outcome for the pinned
  model — through `checkModelReady` rather than only logging the card's text.
* C17's memory import is on *Recall & indexing* now, and a record shows on
  *Memories*. B14 met the same Build drift `bug-242-build-restore-mem-09-live`
  records — the project behind `+`, a model chosen for the turn, and **Run**
  rather than **Send** — and a reset workspace with no project, so it creates
  one first.

All three tests then passed live
([the second 2026-09-28 round](TESTING.md)).

**2026-09-04 — eight more, each re-run against a *used* workspace.**
`guide-surface`, `review-chat-surface`, `containment-surface`, `visual-refresh`,
`knowledge-map-work`, `reference-graph`, `bug-69-local-model-library` and
`bug-69-huggingface`. Re-running each against a workspace that already had an
owner, a scan and a connection is what made the conversions evidence rather than
substitutions: three of the eight failed *after* the sign-in, for reasons that
were nothing to do with it, and each of those is a defect this round fixed rather
than an assertion it relaxed —

* `containment-surface` documented its seeding as a shell block for a person to
  run by hand, so a round that did not run it met a red assertion about a list
  that was empty *because the product was behaving correctly*. It now performs
  its own precondition and skips with the reason when it cannot.
* `bug-69-local-model-library` asserted `getByText("Raiker Live GGUF")` against
  the whole page. Its own scan puts that name into every model picker on the
  screen, so the assertion passed exactly once — on a workspace where nothing had
  been scanned before — and then failed as a strict-mode violation naming four
  elements. Scoped to the inventory the test is about.
* `bug-69-huggingface` answered "no network to huggingface.co" with a
  three-minute timeout on a click, and blamed the click. It now states the
  precondition after the sign-in and the search have both actually happened, so
  what it still verifies on such a host is real.

**One conversion was reverted rather than committed unverified.**
`c17-b14-recall-and-inline-diff-live` needs a provider that answers, and this
round's key does not ([BUG-273](FIXED_ITEMS.md#fixed-541--three-scenarios-blocked-on-a-key-for-six-rounds-and-on-three-stale-selectors-for-one-more)).
The rule this entry states — *a blind bulk edit would replace verified sign-ins
with unverified ones* — applies to a careful edit that cannot be re-run just as
much as to a blind one.

**Observed.** Thirty-seven live specs delegate to `signInAsOwner`. Twenty-seven
others sign in *inline* in a test body, and those copies are the ones BUG-229
described: several still key on the empty-workspace greeting.

**Seven are done, each re-run as it was converted** — `all-pages`,
`all-pages-theme`, `observability`, `default-ollama`, `memory-knowledge-context`,
`memory-semantic` and `memory-vector-index`. That found three pieces of drift
nothing else would have, including a spec still driving a Vite dev server on port
5174; they are recorded in FIXED-328. **Ten are left** after the 2026-09-29
recount, and the reason they are left is unchanged.

**Why they were left.** They vary in a way the function-shaped ones did not —
different bases, different landing routes, some navigating to the route under
test *before* signing in. And `page.goto` with only the hash changed does not
re-render this app (recorded in `real-work-chat-build-live.spec.ts`), so
replacing "go to Models, sign in there" with "sign in on the workbench, then go
to Models" is a behaviour change per spec rather than a substitution. A blind
bulk edit would replace twenty-seven verified sign-ins with unverified ones.

**Three of them must keep their own.** `review-first-run-honesty-live`,
`wizard-workbench-composer-live` and `workbench-live` sign in *as the thing under
test*; sharing the helper there would hide the behaviour they exist to check.

**Proposed fix.** One spec at a time, each re-run as it is converted — which is
how the evidence behind its FIXED entry is refreshed rather than invalidated.

**Required user-interface outcome.** None; this is harness-only.

---

## BUG-287 — The image provider round trip is unverified against a real provider

> **2026-10-03 — and now references.** [FIXED-733](FIXED_ITEMS.md#fixed-733--research-could-only-reach-a-picture-by-being-pasted-into-the-prompt)
> lets a consented research reference travel with a prompt as its own audited
> argument, composed after the prompt by the executor. It is proven to the
> provider's request body with a stubbed transport, not against a real
> provider, and the research turn that makes a reference needs a search
> provider this host cannot reach either. The live round that closes this entry
> should send one reference and read it back in the inspector's **Sent with**.

> **2026-09-15 — what the round trip now has to prove changed.**
> [FIXED-542](FIXED_ITEMS.md#fixed-542--every-side-effect-capability-now-says-what-it-would-cost-and-one-of-them-had-no-gate-at-all)
> found that `image_generation` had no key in `CAPABILITY_GATE_MAP`, so the
> owner's switch reached no gate: the action was approval-required by policy and
> nothing else. The row is there now, which means a live round has a second thing
> to measure — that turning **Image generation** off actually refuses a
> generation, not only that a key produces an image.

**Severity: Medium. Area: Design / image runtime / live evidence. Raised while
closing [BUG-277](FIXED_ITEMS.md#fixed-388--a-valid-key-was-answered-with-check-your-network),
2026-09-13.**

**Observed.** Before 2026-10-18 the lineage runtime and canvas were verified only
with controlled transports because the host refused provider egress. That limit
is gone. A real OpenAI `gpt-image-1` round generated a cobalt-blue mug, edited it
to an emerald-green mug with a gold rim, and returned all four requested
variations. The canvas showed six assets, two versions for the edited chain,
**Edited from** lineage and the four assets under **From the same request**.

**What *was* exercised against the running server.** The governed route, the
owner-scoped subject resolution, the count bound and its zero case, lineage
recorded on refusals, `project_id` carried from the composer through to the
stored row, and the canvas composing real rows read back through `GET /api/images`.
The multipart wire format is proven against a real socket — a live HTTP server
parses the body with Python's own MIME parser and the image comes back byte for
byte (`tests/test_multipart_egress.py`).

**What is not known.** The real-provider shape is now known for OpenAI generation,
edit and four-result variation. Two contracts remain unverified: how a provider
refusal reads when the *source image itself* is refused, and whether a consented
research reference reaches the real provider and appears in the inspector's
**Sent with** list. Design currently edits generated assets; it does not expose
an arbitrary source-image upload that could honestly manufacture the first case.

**Proposed fix.** Add or identify the governed source-image path and exercise a
real provider refusal against it. Separately, create one consented research
reference with a reachable search provider, send it with a real image request,
and read it back under **Sent with**. Keep both as evidence tasks: the successful
real OpenAI round must not be repeated merely to prove already-observed shapes.

**2026-10-18 — real-provider evidence.** The owner entered the image-capable key
through Models. With **Image generation** off, Design disabled **Generate** and
named the gate. With it on and no allowed provider host, the attempt became a
recorded refusal naming the empty allowlist. After `api.openai.com` was allowed,
generation, edit, lineage and four variations completed and were inspected in
the running UI. The same pass fixed [FIXED-945](FIXED_ITEMS.md#fixed-945--design-offered-image-models-from-unconnected-providers),
found because the picker also offered an unconnected Gemini profile.

**2026-10-20 — the source-image path exists.** [FIXED-1002](FIXED_ITEMS.md#fixed-1002--the-owners-own-picture-or-logo-could-not-be-brought-into-design-dw-04-bug-348)
lets the owner import their own picture as an `import` asset under Images, and
an edit of it goes through the same governed executor as any edit. That is the
path a source-image refusal can be exercised on. This round's host had an
Anthropic key only, which has no image model, so neither remaining contract was
observed.

**Interface outcome that has to be true before this closes.** The two remaining
contracts above are observed through a real provider and shown in the inspector.

---

## BUG-339 — The issue-to-pull-request routine has a template and no runner

**Severity: Low. Area: Tasks / routines. Status: Open — found 2026-10-12
building ADD-27 GH-55.**

**Observed.** `raiker/github/routines.py` names the routine's steps and, given
its delegation, which would run and which would ask — read-only by default,
writes only under a delegation re-validated first, never merge. Scheduled
routines (`raiker/runtime/executors/scheduled.py`) run a bounded **read-only**
subagent, so nothing can yet carry the plan's write steps out unattended.

**Effect.** The issue-to-PR routine of PA-S07 / RR-40 is an owner-driven flow
today, not a scheduled one.

**Proposed fix.** A routine kind that runs a governed agent turn (not a
subagent) under the routine's delegation reference, with the plan's decisions as
its ceiling; live evidence is RR-40 against a consented repository.

**2026-10-18 — narrower than it reads.** A scheduled **Task** already runs a
governed agent turn (`raiker/tasks/scheduler.py`), and the authority router
already lets an AI-proposed repository write run unprompted only under a
covering, re-validated delegation (`_repository_delegation` in
`raiker/runtime/authority/router.py`); anything uncovered parks for approval.
What is missing is the binding: creating that Task from the issue-to-PR template
with the plan's steps as its instructions and `NEVER_IN_ROUTINE` as a refusal,
plus RR-40's live run, which needs a connected model and a consented GitHub
repository on this host.

**2026-10-18, later — the binding ships.** [FIXED-950](FIXED_ITEMS.md#fixed-950--the-issue-to-pull-request-routine-can-now-be-scheduled-as-a-build-task-bug-339-reduced)
adds `POST /api/github/routines/issue-to-pr` (a read-only plan plus the Build
task's instructions) and Settings → GitHub → *Issue to pull request*, which
schedules that task through Tasks. **What remains is RR-40:** one scheduled run
against a consented repository with a connected model and a delegation, read
back as a branch, a commit and a pull request receipt, with a merge never
attempted unprompted.

**2026-10-19 live recheck.** `bug-339-issue-to-pr-routine-live.spec.ts`
passed 1/1 against the isolated running service: the plan named the branch,
push and pull-request steps as owner approvals, named merge as never allowed,
and kept scheduling disabled without a selected consented repository. RR-40
therefore remains open; no external repository was changed in this run.

---

## BUG-348 — The Design canvas is edited by keyboard and inspector only, and five DW requirements are still partial

**Severity: Medium. Area: Design / composition. Status: Open remainder — found
2026-10-19 while closing DW-D02 to DW-D06 ([FIXED-979](FIXED_ITEMS.md#fixed-979--a-design-was-one-picture-never-a-document-of-layers-dw-01-dw-02)
to [FIXED-996](FIXED_ITEMS.md#fixed-996--a-conflicting-edits-explanation-vanished-in-the-reload-it-caused));
reduced 2026-10-20 by [FIXED-998](FIXED_ITEMS.md#fixed-998--a-layer-could-only-be-moved-with-the-arrow-keys-dw-02-bug-348)
to [FIXED-1010](FIXED_ITEMS.md#fixed-1010--after-a-restart-the-design-agent-said-no-chat-model-was-connected).**

**Observed.** The structured canvas, versions, systems, agent proposals,
checks, exports and the Build handoff ship and pass live. The 2026-10-20 round
added pointer drag, resize and rotate handles, multi-select, align, distribute,
snapping with guides, owner picture import, tokens-file and picture-palette
system import, document components, notes, a vector PDF and durable proposal
receipts, and passed 7/7 live. What is still a gap against
[the Design workspace](DESIGN_WORKSPACE_SPEC.md):

| Requirement | What exists | What is missing |
|---|---|---|
| DW-06 system sources and components | Tokens files (CSS, JSON), a picture's colours, typed values, a brand guide PDF's stated colours and fonts (2026-11-18, [FIXED-1512](FIXED_ITEMS.md#fixed-1512--a-brand-guide-could-not-fill-a-design-system-bug-348-dw-06)); components kept in their document | Components shared through a design system across documents; colours a guide shows only as swatches |
| DW-11 formats | PNG, raster PDF, vector PDF, SVG, JSON, a PowerPoint deck of every frame (2026-11-16, [FIXED-1486](FIXED_ITEMS.md#fixed-1486--a-design-could-not-be-shown-as-a-presentation-bug-348-dw-11)) and a Word document with each frame's text as editable paragraphs (2026-11-17, [FIXED-1493](FIXED_ITEMS.md#fixed-1493--a-design-could-not-be-handed-over-as-a-document-bug-348-dw-11)) | Shapes and images as editable slide shapes (text is editable since 2026-11-18, [FIXED-1511](FIXED_ITEMS.md#fixed-1511--a-decks-words-were-painted-into-its-slides-bug-348-dw-11)); vector PDF text beyond Windows-1252 (counted and written as `?`) |

The canvas also draws text in the browser's font while PNG and both PDFs use the
host's raster font (recorded with each export), so a line can break in a
slightly different place on screen than in the file; Check measures with the
export font. T-11 and T-12 still need the five model-driven runs the Testing
protocol requires.

**Proposed fix.** One slice per row, each with its own live evidence (canvas
selection inside groups shipped 2026-11-15 as FIXED-1457, the slide deck
2026-11-16 as FIXED-1486): a brand-guide reader through the existing document
attachment extraction, then system-level components.

**Required user-interface outcome.** The remaining rows are reachable from the
Documents workspace and absent until they are.

## BUG-355 — Goals ship without intake from Chat, validator-backed criteria or a restart scenario

**Severity: Medium. Area: Goals / personal agent. Status: Open remainder of
PA-D01 — the first slice shipped 2026-10-20 ([FIXED-1039](FIXED_ITEMS.md#fixed-1039--an-outcome-could-live-only-in-a-chat-transcript-there-was-no-durable-goal-goal-01-pa-d01)
to [FIXED-1048](FIXED_ITEMS.md#fixed-1048--a-goal-had-no-budget-across-its-steps-goal-10-pa-d01)).**

**Observed.** Durable goals, their lifecycle, coordinator, evidence, Stop,
Pause/Resume and budgets pass unit and live tests. Against
[the personal-agent specification](PERSONAL_AUTONOMOUS_AGENT_SPEC.md) these
remain:

| Requirement | What exists | What is missing |
|---|---|---|
| Outcome intake | **Work → Goals** form; from Chat, **Make this a goal** and goals noticed in conversation fill it in ([FIXED-1252](FIXED_ITEMS.md#fixed-1252--the-same-aim-across-conversations-was-never-offered-as-a-goal-qui-f03)) | Asking only for materially missing facts (a Build answer's **Make this a goal** shipped 2026-11-15, FIXED-1456) |
| Criteria validators | *Met when its steps finish*, *You confirm it*, and *Met when Build's checks pass* — every linked Build step's turn `completed_verified` (2026-11-16, [FIXED-1480](FIXED_ITEMS.md#fixed-1480--a-goal-criterion-could-not-be-met-by-builds-own-verified-checks-bug-355)) | A destination read-back (a sent message or saved event read back) as evidence |
| Leases and recovery | Each step is a task with the task's own claim generation and lease; an interrupted dispatch fails after two minutes rather than re-filing; the host-restart scenario runs in CI (FIXED-1331, 2026-11-08) | A goal-level lease for concurrent coordinators across hosts |
| Pause | Files nothing new and parks unclaimed steps; a running step finishes its current turn | A pause that reaches a running step's next safe boundary without stopping it |

**Proposed fix.** One slice per row, each with its own live evidence: a
*Make this a goal* action in Chat that prefills intake, then a Build-verified
validator reading the step's turn outcome, then the restart scenario through
`scripts/build_restart_fault.py`'s pattern, then a safe-boundary pause.

**Required user-interface outcome.** Each row is reachable from the surface it
belongs to and absent until it works.

## BUG-356 — Execution profiles govern goal steps only, and cover one data class

**Severity: Medium. Area: Execution profiles / models / data handling. Status:
Open remainder of PA-D02 — the first slice shipped 2026-10-20 ([FIXED-1049](FIXED_ITEMS.md#fixed-1049--there-was-nowhere-to-say-where-a-goals-work-may-run-prof-01-pa-d02)
to [FIXED-1051](FIXED_ITEMS.md#fixed-1051--changing-the-boundary-would-have-applied-silently-to-work-in-flight-prof-03-pa-d02)).**

**Observed.** A profile is enforced on every goal step, before it is filed and
before it runs, across the owner's whole fallback chain, and withholds personal
memory from a hosted step where it says so. It does not yet reach:

* ~~**Scheduled tasks**~~ — closed 2026-11-16: a scheduled run is held to the
  profile ([FIXED-1477](FIXED_ITEMS.md#fixed-1477--a-scheduled-task-ran-outside-the-active-execution-profile-bug-356)),
  a refused turn reads *Not sent* with **Open Settings**
  ([FIXED-1475](FIXED_ITEMS.md#fixed-1475--a-turn-raiker-refused-before-sending-read-as-a-failure-bug-356))
  and names *Anthropic (hosted)*
  ([FIXED-1476](FIXED_ITEMS.md#fixed-1476--a-profile-refusal-named-the-provider-by-its-id)).
* **Hosts.** Steps run on this host; a profile cannot yet name a private
  always-on host or a remote executor (PA-D07).
* **Other data classes.** Attachments, research references and selected files
  are not yet steps' inputs, so there is nothing to withhold; when they are,
  the profile needs a field per class.
* **Egress and retention constraints** per provider.

**Proposed fix.** Extend enforcement to every prompt route through the
gateway's model selection (the same chain check), classify a custom endpoint by
its saved route (`raiker/models/endpoint_policy.py`), then add host and
data-class fields as PA-D05/PA-D07 give steps those inputs.

**Required user-interface outcome.** Settings → Execution profiles states what
each profile governs; a refused Chat or Build turn names the profile and offers
the Settings route, exactly as a goal step does.

## BUG-359 — Remote access is verified live on Linux only and has five known limits

**Severity: Low. Area: Host / remote access. Status: Open remainder — found
2026-10-26 closing BUG-347 and BUG-358
([REMOTE_ACCESS.md](../architecture/REMOTE_ACCESS.md)).**

**Observed.** Remote access — the three modes, mandatory two-step sign-in,
suspension, fresh MFA, signed-in devices, apply/restart/roll back/turn off —
passed its unit, contract and live tests (RT-SEC-01 to RT-SEC-12) on Linux.
What remains:

1. **Windows and macOS are covered by CI unit tests only** (job *Remote
   access*: real TCP and TLS servers, `SO_EXCLUSIVEADDRUSE`, socket path
   length). No live browser round has run on either.
2. **Restart from Settings needs a service manager.** A host not registered
   with `systemd --user` or `launchd` (and every Windows host) exits on
   Restart; the owner opens Raiker again. Settings says so.
3. ~~A changed TLS certificate needs a restart~~ — closed 2026-11-15
   ([FIXED-1449](FIXED_ITEMS.md#fixed-1449--a-renewed-tls-certificate-was-served-only-after-a-restart-bug-359)).
4. ~~Every request through a reverse proxy shares one rate-limit bucket~~ —
   closed 2026-11-15 for signed-in sessions
   ([FIXED-1451](FIXED_ITEMS.md#fixed-1451--every-request-through-a-reverse-proxy-shared-one-rate-limit-bucket-bug-359)).
5. ~~A certificate path in a check message can show as `[REDACTED_SECRET]`~~ —
   closed 2026-11-15
   ([FIXED-1450](FIXED_ITEMS.md#fixed-1450--a-certificate-path-in-a-remote-access-check-could-read-as-redacted_secret-bug-359)).

The three cosmetic notes from the final live round (the remote lock screen's
*On this computer*, the suspension notice that stayed after MFA, the *On* state
left of the other values) closed 2026-11-15 as FIXED-1446 to FIXED-1448. The
remote lock screen and the certificate reload were verified by unit tests, not
by a live round from a second device.

The IPv6 private-address path (`fc00::/7`) is unit-tested and was not run
live; mobile apps that will sign in remotely are later work and need the same
password-and-code rule.

**Proposed fix.** Run RT-SEC-04 to RT-SEC-12 on a Windows and a macOS host,
including a sign-in from a second device and a certificate renewal while
running.

**Required user-interface outcome.** None beyond today's: Settings → Security →
Remote access already says when a restart is needed, and Details shows the
check that failed.

## 2026-10-19 verification follow-up — five Windows full-suite failures

The focused regression set, documentation contracts, Ruff, mypy, and web checks passed. The complete local Python suite reached 100% but reported five failures on this Windows host:

- `tests/test_bug_308_code_placement.py::TestTheCommandServiceNeverRunsHostCodeUnasked::test_an_ordinary_command_needs_nothing_new` (`pwd` ended in `command_launch_failed`) — the test no longer exists under that name; Windows has no `pwd` executable, and a command now needs the enforced native sandbox, so this is an environment case
- ~~`tests/test_command_workspace_is_not_global.py::test_no_workspace_still_means_the_process_directory`~~ — fixed 2026-11-17 ([FIXED-1497](FIXED_ITEMS.md#fixed-1497--a-command-policy-test-depended-on-where-the-suite-was-started-2026-10-19-windows-failures)): the run was started from a folder containing the temporary directory
- `tests/test_git_push_path.py::TestProposalFailsClosed::test_not_a_repository` (returned `push_egress_denied` instead of `not_a_git_repository`)
- `tests/test_git_write_path.py::TestBranchProposal::test_a_non_repository_fails_closed` (returned no `error` object)
- `tests/test_notification_quiet_hours.py::test_the_os_command_obeys_the_stored_desktop_decision` (configured `true` notifier returned `failed` instead of `sent`)

2026-11-16: the push and branch proposal failures were one defect — a plain
folder inside another repository was judged as that repository — fixed in
[FIXED-1484](FIXED_ITEMS.md#fixed-1484--a-folder-inside-another-repository-was-treated-as-a-repository-2026-10-19-windows-failures).
The notifier failure is the Windows host having no `true` command (an
environment assumption in the test), fixed 2026-11-17
([FIXED-1496](FIXED_ITEMS.md#fixed-1496--a-notification-test-used-a-command-windows-does-not-have-2026-10-19-windows-failures)).
All five are now explained; a Windows full-suite re-run should confirm. The rest are not closed by this pass. They need follow-up investigation to determine which are Windows-environment assumptions and which are regressions in command, Git proposal, or notification behavior.

## 2026-10-21 Quiet UI round 2 — what is still open

Round 2 shipped [FIXED-1080](FIXED_ITEMS.md#fixed-1080--home-offered-five-threads-to-continue-instead-of-the-one-with-its-next-step-qui-h01)
to [FIXED-1100](FIXED_ITEMS.md#fixed-1100--a-long-conversation-rendered-every-turn-qui-g04);
the layout round shipped [FIXED-1101](FIXED_ITEMS.md#fixed-1101--the-shell-was-wider-and-looser-than-the-layout-system-qui-l01-qui-l14)
to [FIXED-1123](FIXED_ITEMS.md#fixed-1123--chats-readiness-steps-disappeared-with-the-models-overview-qui-l08).
These parts of the same items are not done:

* **QUI-G06 — about 170 other error messages** still give a status code, or
  *Could not X*, without what it affected and a next step (eleven more moved
  2026-11-14, [FIXED-1445](FIXED_ITEMS.md#fixed-1445--ten-more-error-messages-gave-a-status-code-and-no-next-step-qui-g06),
  twenty on 2026-11-15, [FIXED-1461](FIXED_ITEMS.md#fixed-1461--twenty-more-error-messages-gave-a-status-code-and-no-next-step-qui-g06),
  and twenty-two on 2026-11-16, [FIXED-1483](FIXED_ITEMS.md#fixed-1483--twenty-two-more-error-messages-gave-no-effect-or-next-step-qui-g06);
  ten and nine on 2026-11-25, [FIXED-1543](FIXED_ITEMS.md#fixed-1543--ten-more-errors-said-could-not-and-stopped) and
  [FIXED-1544](FIXED_ITEMS.md#fixed-1544--nine-more-errors-said-could-not-and-stopped)).
  QUI-G01's budgets all fit and are a failing check since 2026-11-15
  ([FIXED-1460](FIXED_ITEMS.md#fixed-1460--tasks-ran-9-px-past-one-screen-and-the-size-budgets-were-only-a-report-qui-g01)). The pattern and the
  helper are in `web/src/lib/errorCopy.ts`; the ones on Stop, steer, continuing,
  export, upload, file lookup and saving a task are done.
* **QUI-L11 — the moves out of Diagnostics.** Overview as issue cards and
  Recovery shipped 2026-10-25 ([FIXED-1170](FIXED_ITEMS.md#fixed-1170--diagnostics-opened-on-seven-tiles-reading-ready-and-0-qui-l11),
  [FIXED-1171](FIXED_ITEMS.md#fixed-1171--restoring-a-checkpoint-was-the-dominant-button-and-named-little-qui-l11)).
  Recovery reached from the affected task shipped 2026-11-17
  ([FIXED-1498](FIXED_ITEMS.md#fixed-1498--recovery-could-not-be-reached-from-the-task-that-changed-files-qui-l11)).
  Sessions moved to Work › Threads and each project's Evidence lists its
  activity and opens its own Recovery on 2026-11-18
  ([FIXED-1509](FIXED_ITEMS.md#fixed-1509--sessions-lived-in-diagnostics-instead-of-work--threads-qui-l11),
  [FIXED-1510](FIXED_ITEMS.md#fixed-1510--a-project-had-no-activity-of-its-own-and-its-recovery-link-opened-everything-qui-l11));
  a task's activity is its **History** (BUG-299). Still open: live work on Home
  only (Diagnostics › Work in action remains).
* **Older live specs still drive the pages the layout round replaced.** About
  70 specs under `web/e2e/*-live.spec.ts` (written before 2026-10-21) open
  Models by its old tabs, Extensions tabs, Permissions rows that opened in
  place, and the Settings sections that moved. The old addresses forward, but
  the steps inside them (open a row in place, a provider card on the page)
  no longer exist. `quiet-ui-layout-live`, `all-pages-live`,
  `quiet-ui-accessibility-live`, `quiet-ui-home-chat-live` and the shared
  helpers (`hosted-provider.ts`) are updated; the rest need the same before
  they are run again (related to BUG-248).
* **QUI-W02 and QUI-H02 — the companion.** Its pick in Hello and its picture on
  a first-day Home wait for the companion's art (QUI-V05).
* **QUI-C04 — *More*** — decided 2026-11-17: the composer's **Tools** menu is
  *More*. **Schedule it** and **Run in background** are already there and answer
  style is in Settings › General; a second menu would add a control and nothing
  it could do. Research depth is the one item not built, and it waits for a
  research mode that has depths to choose between. The profile chip on both
  composers shipped 2026-10-22 ([FIXED-1130](FIXED_ITEMS.md#fixed-1130--a-conversation-could-not-say-how-careful-raiker-should-be-qui-p02)).

## Quiet UI permissions and approvals — open items (document closed 2026-11-08)

The approvals round of Quiet UI plan 02 shipped
[FIXED-1125](FIXED_ITEMS.md#fixed-1125--an-unanswered-approval-waited-a-day-and-the-wait-could-not-be-set-qui-p06)
to [FIXED-1135](FIXED_ITEMS.md#fixed-1135--nothing-checked-that-a-model-could-not-draw-an-approval-card-qui-p05-acceptance),
Allow with limits, Within limits, suggestions, connection presets and
permissions shown everywhere without a reload shipped
[FIXED-1360](FIXED_ITEMS.md#fixed-1360--an-approval-could-only-be-allowed-once-or-forever-qui-p03-qui-p05)
to [FIXED-1365](FIXED_ITEMS.md#fixed-1365--approvals-hid-allow-for-this-task-when-accepting-only-records-found-this-round),
and the document was deleted. Still open from it:

* **Allow with limits in Permissions' own detail pane.** The plan puts the
  choice beside *Ask me*, *Allow*, *Automatic* and *Never*. A rule is shaped by
  an action (its tool, risk and targets), and a Permissions row is a capability
  that covers many tools, so rules are made where an action is in front of the
  owner: **Allow for this task…** on an approval, or a suggestion on
  Approvals. This follows Hermes, whose *Always allow…* sits on the approval
  card. Permissions links to where rules are listed (Memory › Controls,
  Settings › Security), but does not make one.
* **A rule naming an email recipient is shown redacted.** The API's privacy
  redactor rewrites addresses in every response, so a typed recipient reads as
  `[REDACTED_EMAIL]` in rule lists; sites, repositories and channels read
  intact. Showing the owner their own rule's recipients needs an owner-only
  exception to the redactor, decided against its threat model.
* **Presets cover catalogue connections.** GitHub writes keep their repository
  delegations (GH-50); Gmail, Calendar and Outlook only read; MCP servers keep
  per-tool acceptance.

## 2026-10-26 storage upgrade — what is still open

- **SQLite 3.54.1 is not available inside SQLCipher yet.** The owner asked for SQLite 3.54.1 and SQLCipher 4.19.0. SQLCipher is a fork of SQLite and its SQLite version is its own baseline: 4.19.0, the newest release, and SQLCipher's main branch are both on **3.53.4**, which is what Raiker now runs ([FIXED-1249](FIXED_ITEMS.md#fixed-1249--sqlcipher-was-4120-from-a-third-party-fork)). Merging SQLite 3.54.1 into SQLCipher's encryption code ourselves would ship an unreviewed fork of the cipher, so it was not done. Close this when a SQLCipher release moves its baseline to 3.54 and `sqlcipher3` publishes wheels for it: raise the floors in `pyproject.toml`, the CI step and `scripts/packaging_smoke_test.py`.
- ~~**The desktop packaging workflow has not run with memory security on *auto*.**~~ Closed 2026-11-25: run 45522500393 on `main` passed on every target (Windows x64 and Arm, Linux x64 and arm64, macOS arm64, the WSL2 runner) and the release acceptance matrix. `desktop-package.yml` runs only when desktop or packaging paths change, and its two `off` overrides are removed ([FIXED-1248](FIXED_ITEMS.md#fixed-1248--sqlcipher-memory-security-could-still-be-switched-off)). The installers' smoke tests will resolve *auto* on the next desktop change; a runner whose probe fails runs unlocked and says so, so no failure is expected, but it is unverified.
- **Forty locked packages have newer releases.** Only the setuptools advisory was taken ([FIXED-1251](FIXED_ITEMS.md#fixed-1251--the-locked-build-set-carried-a-setuptools-advisory)). The rest, FastAPI 0.141 → 0.162 and Starlette 1.6 → 1.10 among them, are a dependency refresh to do as its own change with the full suite and a live pass.

## Agent tool inventory — open items (document closed 2026-10-26)

`docs/plans/AGENT_TOOL_INVENTORY.md` was worked in three rounds on 2026-10-25 and 2026-10-26 and then removed: every item is shipped, already in Raiker, or carried here. Shipped: [FIXED-1189](FIXED_ITEMS.md#fixed-1189--grep-searched-literal-text-only-with-no-context-lines-tool-02) to [FIXED-1236](FIXED_ITEMS.md#fixed-1236--builds-plan-posture-sent-planning_mode-always-and-nothing-read-it-tool-151). The capability matrix the inventory built, the input to the tools refactor, is now in [RAIKER_TOOL_AND_PLUGIN_CATALOG.md](../architecture/RAIKER_TOOL_AND_PLUGIN_CATALOG.md#tool-capability-matrix). Each row below keeps the inventory's *Proposed Raiker capability* as written; it is a backlog idea, not a decision, and still needs its own design, threat model and approval ([THREAT_MODEL.md](../architecture/THREAT_MODEL.md)).

**Already in Raiker, so not carried:** TOOL-12 and TOOL-95 (`tool_search` defers tool schemas), TOOL-25 (local `git_branch`, `git_commit`, `git_push`), TOOL-41 (`create_task` with a schedule, asked first), TOOL-98 (one shell tool), TOOL-106 (`create_document` writes .docx, .xlsx and .pdf), TOOL-107 (chart answer blocks), TOOL-109, TOOL-116 (image generation in Design), TOOL-117 (read aloud and dictation), TOOL-118, TOOL-121, TOOL-122 (see TOOL-93), TOOL-128 and TOOL-153 (a paired messaging channel), TOOL-150 (scheduled tasks; see TOOL-44 and TOOL-45), TOOL-152 (backups in Settings). **Decided by the owner, so closed:** TOOL-91's provenance rule. On 2026-10-25 the owner ruled that `web_fetch` refuses no URL and alerts on flagged ones ([FIXED-1221](FIXED_ITEMS.md#fixed-1221--web_fetch-refused-a-site-the-owner-had-flagged-instead-of-reading-it-with-an-alert)). **Not applicable:** the rest of TOOL-46, which is about a cloud session.

### Waits for the tools refactor

These reshape the tool set itself; doing them one by one would be undone by the refactor.

| Item | Inventory tool | Proposed Raiker capability |
|---|---|---|
| TOOL-99 | Text editor (`text_editor_20250728`, `_20250124`), client | Merge `write_file`, `edit_file`, `apply_patch` into one editor tool with commands (the `insert_line` and `cell` parts shipped). |
| TOOL-102 | Tool definition properties | The refactor's tool manifest carries these: strict schemas, examples, deferral and caller limits per tool |
| TOOL-110 | `terminal`: `terminal`, `process_manage` | One execution tool with a *where* argument chosen from the owner's configured backends |
| TOOL-111 | `file`: `read_file`, `write_file`, `patch`, `search_files` | Hermes does it with four tools; a reference point for consolidating Raiker's six |
| TOOL-130 | Approvals, checkpoints, toolset profiles | **Named toolsets per surface and posture** as the refactor's unit: Chat, Build, Design, a routine and a subagent each get a declared set |
| TOOL-96 | MCP connector (`mcp_toolset`, beta), server | Keep MCP in the broker; adopt the per-tool allow and defer settings in each connection's manifest |

### Needs its own threat model before any code

Each reaches outside the broker's current reach: a browser, the desktop, payments, credentials handed to code, or a second policy process.

| Item | Inventory tool | Proposed Raiker capability |
|---|---|---|
| TOOL-100 | Computer use (`computer_toolset_20260801`; betas `computer_20251124`, `computer_20250124`), client | A governed desktop-control toolset for the desktop shell, every action shown live and stoppable, off unless the owner turns it on |
| TOOL-101 | Browser use (`browser_toolset_20260801`), client | A governed browser toolset (see the matrix: all three agents have one) |
| TOOL-108 | Claude in Chrome, Cowork (Claude apps) | The browser toolset (TOOL-101) first in the desktop shell's own window, not the owner's profile |
| TOOL-113 | `browser`: `browser_exec`, `browser_cdp`, `browser_dialog`, `browser_vault` | Browser toolset (matrix row); credentials from the vault filled by the broker, never shown to the model |
| TOOL-141 | Browser subagent | The browser toolset as its own subagent, the main turn seeing only its summary |
| TOOL-142 | Sentinel | A second, model-free policy check on every egress and connector write, outside the agent's process |
| TOOL-143 | Approval scopes | *For this task* and *for the next hour* as approval scopes |
| TOOL-144 | Surrogate credentials | Surrogate tokens for sandboxed code, swapped by the broker |
| TOOL-145 | Purchases | Out of scope until a payments threat model exists; critical, asked every time |
| TOOL-93 | Programmatic tool calling (`allowed_callers`) | Let a sandboxed script call read-only Raiker tools through the broker, each call still gated and audited |
| TOOL-92 | Code execution (`code_execution_20260521`, `_20260120`, `_20250825`), server | A disposable analysis sandbox that takes the owner's attached files and returns files, not only output |
| TOOL-140 | Secure VM | A per-owner workspace the owner can open and watch, the same one the agent works in |

### Needs infrastructure Raiker does not run

A push service, an inbound webhook endpoint, a cloud repository host or a second conversation runner.

| Item | Inventory tool | Proposed Raiker capability |
|---|---|---|
| TOOL-44 | `watch_url`, `unwatch_url` | Inbound webhooks for routines, signed and owner-approved per source |
| TOOL-45 | `PushNotification`, `ReadNotifications` | A mobile push channel for *Approval needed* and *Task failed*, under the same quiet hours (DEC-21a) |
| TOOL-40 | `create_session`, `send_message`, `interrupt_session`, `archive_session`, `unarchive_session`, `get_session`, `list_sessions`, `list_events`, `get_event`, `set_session_title`, `set_session_tags` | One conversation starting and steering another (a routine delegating to a fresh thread), owner-visible in Threads |
| TOOL-43 | `subscribe_pr_activity`, `unsubscribe_pr_activity` | Build follows its own pull request and fixes CI or answers review, within its permissions |
| TOOL-42 | `send_later` | A reminder that continues the same conversation, shown in Tasks |
| TOOL-06 | `ScheduleWakeup` | A self-scheduled continuation of a turn, shown in Tasks and stoppable |
| TOOL-31 | `create_repository`, `fork_repository` | `create_repository` and `fork_repository` on GitHub, asked first and critical. |

### Needs a connector or catalogue Raiker does not have yet

Each is a new connector, a plugin catalogue, or a provider tool to align with.

| Item | Inventory tool | Proposed Raiker capability |
|---|---|---|
| TOOL-63 | `Figma` (design context, screenshots, variables, Code Connect, `use_figma`, diagrams, …) | A Figma connector for Design: read a frame as a reference, export a design |
| TOOL-64 | `Canva` (create, edit, export, brand kits, …) | A Canva connector for Design exports |
| TOOL-65 | `DesignSync` | Keep `app.css` tokens and an external design system in step |
| TOOL-71 | `ListPlugins`, `SearchPlugins`, `SuggestPluginInstall` | Suggest a plugin from the catalogue; installing stays the owner's |
| TOOL-70 | `Skill`, `ListSkills`, `SearchSkills`, `SuggestSkills` | Suggest a skill that is not installed yet (searching installed skills shipped, FIXED-1217). |
| TOOL-73 | `ListMcpResourcesTool`, `ReadMcpResourceTool`, `ReadMcpResourceDirTool` | MCP resources in Connections › Advanced, read-only |
| TOOL-94 | Advisor (`advisor_20260301`, beta), server | Align `consult_advisor` with the provider tool where the provider offers it |
| TOOL-112 | `web`: `web_search`, `web_extract`; `x_search` | Source-specific search as connector tools, not core |
| TOOL-127 | Messaging toolsets: `discord`, `discord_admin`, `feishu_doc_read`, `feishu_drive_*` | Per-platform tools as connector manifests, not core tools |
| TOOL-146 | Connectors and skills | Show each connection's read and write grants separately |
| TOOL-80 | Google Workspace | Google Workspace beyond today's `gmail_read` and `gcal_read`: Drive, Docs and Sheets reads, and drafts, labels and calendar writes, each write asked first. |
| TOOL-81 | Messaging and work | Slack beyond `slack_read`, plus Asana, Linear, ClickUp, Atlassian, monday.com and Notion, as manifest-driven connectors. |
| TOOL-82 | Sales, finance and commerce | Sales, finance and commerce services (Apollo.io, HubSpot, QuickBooks, Xero, Stripe, PayPal) as manifest-driven connectors; anything that spends is critical. |
| TOOL-83 | Consumer and travel | Consumer and travel services (job search, booking, flights) as manifest-driven connectors. |

### A product feature of its own

Each is a surface or a loop larger than one tool, with its own design to settle.

| Item | Inventory tool | Proposed Raiker capability |
|---|---|---|
| TOOL-05 | `Monitor` | `watch`: a bounded, owner-visible watch on a background command or a feed, ending on a stated condition |
| TOOL-07 | `Agent`, `SendMessage`, `ListAgents` | Message a running subagent; list subagents; a fork that inherits the turn's context |
| TOOL-10 | `EnterWorktree`, `ExitWorktree` | Model-requested worktree for an experiment, discarded unless kept |
| TOOL-04 | `TaskCreate`, `TaskUpdate`, `TaskGet`, `TaskList`, `TaskStop` | An owner per plan item and stopping a running item (`blocked_by` shipped, FIXED-1202). |
| TOOL-47 | `SendUserFile` | `create_document` already attaches; a *render now* hint for images and HTML |
| TOOL-60 | `Artifact` (publish, read, list, open, pin, delete, quickstart), `ArtifactComments`, `ArtifactData` | The Library (QUI-F15) as a place for pages Raiker makes, with comments, private by default |
| TOOL-61 | `Claude_Docs` (`batch`, `create`, `read`, `update`, `query`, `export`, `delete`, `guide`) | Documents in the Library that a turn can edit section by section, with history |
| TOOL-62 | `pdf-viewer` (`display_pdf`, `interact`, `list_pdfs`) | PDF annotation and form filling in Design or Chat, asked before a signed file leaves |
| TOOL-66 | `ReportFindings` | Build's patch review (`review_patch`) as typed findings the transcript draws |
| TOOL-74 | `ShowOnboardingRolePicker` | A role choice in the setup conversation (QUI-W02) that pre-selects starters and connectors |
| TOOL-75 | `Artifact` `quickstart` and types | Templates in Design and the Library |
| TOOL-97 | Memory (`memory_20250818`), client | A scheduled consolidation pass over Memory (merge duplicates, retire stale facts) that proposes its changes in Suggestions |
| TOOL-105 | Research (Claude apps) | A research mode in Chat: a bounded plan of searches, shown as it runs, ending in a cited document. `web_search` depth `extended` (FIXED-1235) is its first step. |
| TOOL-115 | `vision`: `vision_analyze`; `video`: `video_analyze` | `video_analyze` for an attached clip |
| TOOL-119 | `memory`: `memory`; `session_search`: `session_search`; `context_engine` | A *save this?* nudge after a long task, landing in Suggestions; summaries on `conversation_search` hits |
| TOOL-120 | `skills`: `skills_list`, `skill_view`, `skill_manage` | The model drafts a skill from a finished task, proposed to the owner, never installed by itself |
| TOOL-123 | `delegation`: `delegate_task` | Asynchronous subagents with a toolset chosen per task and a typed result |
| TOOL-125 | `kanban`: `kanban_show`, `kanban_list`, `kanban_create`, `kanban_complete`, `kanban_block`, `kanban_unblock`, `kanban_link`, `kanban_comment`, `kanban_heartbeat`, `kanban_request_review`, `kanban_request_changes`, `kanban_attach`, `kanban_attach_url`, `kanban_attachments` | Task tools for the model: comment, block on another task, attach a file, ask for review; a heartbeat on a long task |
| TOOL-129 | `desktop_ui`: `read_terminal`, `close_terminal`, `desktop_preview`, `drive_preview`, `annotate_preview`, `read_window_below`, `focus_pane`, `gui_tour`, `show_tip`, `set_theme`; `onboarding`: `setup_beat`; `project`: `desktop_project` | A guided tour (`gui_tour`); help sources and contextual parts shipped (FIXED-1215, FIXED-1225). |
| TOOL-147 | Memory and observers | A *verifier* that checks a turn's claimed result (tests run, file written) before the turn reports done |
| TOOL-148 | Subagent fan-out | Parallel Build subagents, each in a worktree, under one approval budget |
| TOOL-149 | Custom tools, documents, images | Model-written tools proposed as skills (TOOL-120) |

### Blocked on a provider or a host

Raiker's side is ready to take them; something outside it is not.

| Item | Inventory tool | Proposed Raiker capability |
|---|---|---|
| TOOL-02 | `Read`, `Write`, `Edit`, `Glob`, `Grep` | Images in `read_file`: a tool result is text for every provider adapter, so each adapter has to carry an image part in a tool result first. |
| TOOL-20 | `actions_list`, `actions_get`, `get_job_logs` | Raw CI job logs: GitHub redirects a log request to a storage host outside the connector egress rule, and the token must not follow a redirect (BUG-350). `checks` and `run_jobs` give annotations and failed steps instead. |
| TOOL-28 | `issue_read`, `issue_write`, `list_issues`, `search_issues`, `add_issue_comment`, `update_issue_comment`, `sub_issue_write`, `list_issue_types`, `list_issue_fields`, `get_label` | Writing sub-issues; reading them shipped (FIXED-1232). |

### Found while working the inventory, not yet fixed

* **A live web search is unproven on the test host.** Its proxy refuses
  `duckduckgo.com` by its own network policy (403), so the proxy route for
  search is proven by the unit suite only; a read of `github.com` through the
  same proxy works (RT-TOOL-20). Re-run RT-TOOL-20 with a search on a host
  whose network allows DuckDuckGo.
* **Web reads are refused on a proxy host that blocks DNS over HTTPS.** By the
  owner's decision of 2026-10-26 a proxied name must be looked up through the
  proxy first ([FIXED-1239](FIXED_ITEMS.md#fixed-1239--a-proxied-name-was-reached-without-checking-where-it-leads-ssrf)).
  The test host's proxy refuses `cloudflare-dns.com` and `dns.google`, so a name
  it cannot resolve directly is refused as unverified (RT-TOOL-23); names it
  resolves itself are read on the pinned route.
* **The threat feeds are unproven live.** The test host cannot reach
  `urlhaus.abuse.ch` or `openphish.com`, so the feeds' download is proven with
  fixtures only and Settings shows *Could not reach the feed* there. Run
  RT-TOOL-20 on a host that can reach them and read a URLhaus-listed host.
* **`tests/test_lock_screen_recovery.py` fails intermittently under parallel
  load.** Twice in one round one of its tests failed in a three-shard parallel
  run and passed alone and in every rerun (the restore and same-origin cases).
  2026-11-15: three concurrent runs of the file (16 tests each) passed; not
  reproduced here or on CI. Kept as a watch item.
* **`tests/test_tool_broker.py::test_run_command_returns_feedback_only_for_exact_active_session_grant`
  and `tests/test_api_approvals.py::TestApprovalsResolve::test_approved_shell_executes_once_with_bounded_evidence`
  fail in a container that cannot enforce the native sandbox.** Triaged
  2026-11-14: they are not load-sensitive. In this cloud container they fail
  every time with `native_sandbox_not_enforced` (and `native_sandbox_artifact_missing`
  before `scripts/build_native_runner.py` is run), alone and under six-way
  parallel load; CI's runners enforce the sandbox and pass them. The lock-screen
  and background-execution tests passed six times in parallel here. A skip
  marker that names the unenforced sandbox would make a local run read
  truthfully; it is not added, because a skipped security test is easy to miss.

## 2026-10-25 Quiet UI polish round — what is still open

**Moved to beta.2 (2026-11-08, UX-1).** Every row in this section and the two
Quiet UI sections below is carried to beta.2. The user-visible ones are listed
as known issues in [the beta guide](../guide/beta.md#known-issues); the rest are
test or CI hygiene with no effect on the product.

The round of 2026-10-25 shipped
[FIXED-1168](FIXED_ITEMS.md#fixed-1168--the-app-mark-was-the-eye-orb-qui-w01-qui-v03-qui-v04)
to [FIXED-1187](FIXED_ITEMS.md#fixed-1187--the-readiness-strip-and-a-footer-line-disagreed-closed-as-not-reproducing).
Found or left open in it:

* **QUI-V05 — the companion.** The open ring and palette are in; the companion
  waits for its art, and with it the pick in Hello (QUI-W02) and the picture on
  a first-day Home (QUI-H02).
* **Older live specs and this round's changes.** Live specs written before
  2026-10-25 that click **Re-measure boundary** or **Reset environment** in
  Settings › Advanced › Runtime now need to open that environment's *Details*;
  specs that look for *Recall & indexing* use the old tab name (the address
  still forwards); and specs that sort an empty Approvals queue find no sort.
  The mocked suite and `quiet-ui-polish-live` are updated (related to
  BUG-248).
* ~~**A Python test is sensitive to a loaded machine.**~~ Closed 2026-11-25:
  three more runs on the Windows test PC passed; not reproduced since 2026-11-14.
  `test_background_execution.py::test_a_foreground_run_holds_no_lease_and_is_never_swept`
  failed once in a four-worker local run and passes alone; CI runs each shard
  serially. 2026-11-14: it passed six times in parallel once the native runner
  was built; its earlier local failures were `native_sandbox_artifact_missing`.

## Quiet UI features and improvements — open items (document closed 2026-10-26)

`docs/plans/quiet-ui/06_FEATURES_AND_IMPROVEMENTS.md` was worked in two rounds
and then removed: every item is shipped, or carried here. The first round
(2026-10-24) shipped
[FIXED-1150](FIXED_ITEMS.md#fixed-1150--nothing-outside-chat-said-that-work-was-running-qui-f04)
to [FIXED-1167](FIXED_ITEMS.md#fixed-1167--two-long-transcript-tests-ran-at-their-time-limit-quality-found-this-round);
the second (2026-10-26) shipped goals noticed in conversation, named accounts,
the Library with 04's **Pin to project**, undo windows, project limits, routine
results to a channel, corrections made by editing and the task receipt
([FIXED-1252](FIXED_ITEMS.md#fixed-1252--the-same-aim-across-conversations-was-never-offered-as-a-goal-qui-f03)
to [FIXED-1263](FIXED_ITEMS.md#fixed-1263--key-figures-read-1200-where-1200-was-meant-found-this-round)).
QUI-F08 and QUI-F23 shipped earlier as 02, QUI-P06
and [03, QUI-H04](QUIET_UI_PLAN.md#status-2).

* **QUI-F14 — a companion on the desktop.** Planned as *Later*: an opt-in, off
  by default, small transparent window that reacts only to *needs your
  decision* and *done*. It waits for the companion's art
  ([08](QUIET_UI_PLAN.md#status-3)).
* ~~**Goals are noticed by shared word forms, not by meaning.**~~ Closed
  2026-11-16 where the owner's embedding model may run
  ([FIXED-1481](FIXED_ITEMS.md#fixed-1481--a-goal-said-in-other-words-was-not-noticed)).
  Kept for the record: Inflections now
  match ([FIXED-1440](FIXED_ITEMS.md#fixed-1440--goals-were-noticed-only-when-the-same-words-recurred));
  synonyms ("trip" and "holiday") do not, and two unrelated requests that
  share three uncommon words can still match. **Not now** keeps a wrong offer
  from returning. Matching by meaning would use the built-in embedding model
  where the owner has allowed it.
* ~~**Older live specs answer native prompts.**~~ Closed 2026-11-16: the
  leave guard asks in Raiker's dialog
  ([FIXED-1479](FIXED_ITEMS.md#fixed-1479--leaving-settings-with-unsaved-changes-asked-in-the-browsers-confirm-box)).
  Kept for the record: 2026-11-15: the app's last
  `window.prompt` calls moved to Raiker's own dialog
  ([FIXED-1468](FIXED_ITEMS.md#fixed-1468--the-app-still-asked-for-text-in-the-browsers-own-prompt-box))
  and `project-error-recovery` fills it. Settings' leave guard is still a
  synchronous native confirm, so `round-2026-10-05-readiness-decisions` keeps
  answering it; `qui-a08-diagrams-and-fixes` and `bug-305-306-2026-09-20`
  dismiss any native dialog as a safety net. Moving the leave guard to the
  in-app dialog needs navigation to wait on an async answer.
* ~~**One approvals test is load-sensitive.**~~ Closed 2026-11-25: on the
  Windows test PC it fails every time, alone, with
  `target_not_executed:native_sandbox_artifact_missing` until
  `scripts/build_native_runner.py` is run — the host, not load (as the
  2026-11-14 triage of the same test found); CI builds the runner and passes it.
  `tests/test_api_approvals.py::TestApprovalsResolve::test_approved_shell_executes_once_with_bounded_evidence`
  failed once in a full local shard under load and passes alone and in its
  file. Not reproduced in CI.

## Quiet UI visual answers — open items (document closed 2026-11-08)

The visual answers of Quiet UI plan 04 shipped
[FIXED-1136](FIXED_ITEMS.md#fixed-1136--a-turn-could-not-say-these-are-the-headline-numbers-qui-a04)
to [FIXED-1149](FIXED_ITEMS.md#fixed-1149--a-chart-in-a-transcript-bubble-was-too-small-to-read-and-its-legend-had-no-colours-04-screenshot-review),
Pin in [FIXED-1255](FIXED_ITEMS.md#fixed-1255--an-answer-block-could-not-be-pinned-to-a-project-04-pin-to-project)
and diagrams (QUI-A08, without a diagram library) in
[FIXED-1348](FIXED_ITEMS.md#fixed-1348--a-flow-or-a-structure-could-only-be-described-in-words-qui-a08),
and the document was deleted. Still open from it:

* **The three-block limit and the answer style are guidance to the model.**
  Found live: on *Visual where it helps*, Haiku 4.5 once split key figures into
  three blocks (five blocks in one answer) before the instruction said to keep
  them in one, and on *Mostly text* once drew a comparison until the instruction
  said it overrides the general guidance. Above three blocks the answer offers
  **Create document**. Nothing enforces either rule in the runtime, because the
  runtime cannot tell whether the owner asked for a report or for a table.
* ~~A corrected-block retry streams twice~~ — closed 2026-11-15
  ([FIXED-1465](FIXED_ITEMS.md#fixed-1465--a-corrected-block-retry-showed-the-answer-twice));
  verified by unit tests, not live (no local model in this sandbox).
* **Diagrams on the final layout, live.** The round's key ran out of credit
  before RT-DGM-02 to RT-DGM-04 could be re-run on the rerouted layout; the
  same stored answers were re-drawn and inspected instead. Five model-driven
  runs on fresh state are still owed.

## Decision statements added 2026-10-05

**Basis:** repository snapshot `2898b247c9e02d537c6f61e866ed670578e49b42`.
These statements supply missing implementation direction. **Recommended** means
a proposed choice, not an owner approval or a verified fix. The original BUG
entries retain their status and acceptance evidence.

### BUG-226 and BUG-228 — Do not create alternate execution contracts
**Retired from this ledger 2026-10-18** ([FIXED-951](FIXED_ITEMS.md#fixed-951--three-open-entries-were-decided-boundaries-or-superseded-work-not-defects-bug-226-bug-228-bug-234));
the boundary they describe is kept in [KNOWN_LIMITS.md](../architecture/KNOWN_LIMITS.md#boundaries-raiker-chose).

**Decision — retained deferral for hooks; recommended convergence for UI.**
Keep `mcp_tool` and `agent` hook types unsupported until each has bounded,
non-escalating authority, its own resource budget, recursion limits and
execution-time revalidation. For contributed UI, follow the one MCP Apps
contract instead of implementing a second `panels.json` renderer. BUG-228 may
close as superseded once the replacement scope is accepted and its obsolete
promises are reconciled — both done 2026-10-18.

**Reason and acceptance.** A hook must not call a tool the originating turn
cannot call. Two contributed-UI models duplicate permission, isolation and
accessibility work. Test denial/revocation and recursion for hooks, and
per-app grants, message validation, iframe isolation and keyboard access for UI.
A sandboxed iframe still runs third-party code; the product must describe its
boundary accurately rather than claim that no browser code runs.
References: [hook type contract](../../raiker/hooks/contracts.py),
[MCP Apps in KNOWN_LIMITS](../architecture/KNOWN_LIMITS.md#boundaries-raiker-chose),
[DEC-23](TESTING.md).

## Personal-agent direction — 2026-10-07

The owner accepted the [personal-agent architecture](PERSONAL_AUTONOMOUS_AGENT_SPEC.md),
inspired by reference personal agent, external hosted assistant, reference platform and reference personal agent. New durable goals,
context, proactivity, outcome verification and reviewed learning work is owned
by [PAA-01–PAA-11](PERSONAL_AUTONOMOUS_AGENT_SPEC.md). Existing items in
this ledger keep their status, dependencies and evidence; accepting the target
does not close a defect or mark an ADD shipped. Browser ADD-23, off-machine
ADD-11, memory ADD-25 and self-improvement ADD-05/06 retain their own boundaries.

Personal-agent release claims require the relevant PA-S scenarios and existing
CR evidence gates. Preserve capability defaults, quiet-hours DEC-21a, accepted
Git OAuth scope, model choice and coding quality. New observations go to the
proper defect/evidence ledger; do not duplicate the PAA backlog here.


## QUI-G06 — Remaining error recovery audit

**Updated 2026-11-06.** The fifteen Memory action messages are implemented in
[07 Quick fixes and quality](QUIET_UI_PLAN.md#2026-11-06--qui-g06-memory-error-recovery).
Two error paths have running-host browser evidence in
[WEB_APP_LIVE_TEST.md](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-06-qui-g06-memory-recovery).
The other thirteen still need individual live fault-injection evidence.
The broader error-copy audit, optimistic-action rollback, page-size gates and
five-person usability study remain open in that plan. No beta acceptance
gate is closed by this limited error-message slice.

### QUI-G06 model-management slice — remaining evidence

The 15 model-management recovery implementations are recorded in
[07 Quick fixes and quality](QUIET_UI_PLAN.md#2026-11-06--qui-g06-model-recovery)
and [FIXED-1287](FIXED_ITEMS.md#fixed-1287--model-management-errors-were-hidden-misleading-or-had-no-recovery-step-qui-g06).
Browser fault-injection cases cover library read/scan and Activity retry,
cancel, inspection and record cleanup. The other nine paths still need
individual running-host fault-injection evidence. Synthetic Activity rows in
these checks do not close real download, installer or provider acceptance.
The remaining cross-app error audit and QUI-G01/G04/G07 stay open.

### QUI-G06 connection slice — remaining acceptance evidence

The 15 connection-recovery implementations are recorded in
[07 Quick fixes and quality](QUIET_UI_PLAN.md#2026-11-06--qui-g06-connection-recovery)
and [FIXED-1288](FIXED_ITEMS.md#fixed-1288--connection-failures-claimed-rollback-or-lost-their-recovery-message-qui-g06).
The browser run uses explicit endpoint failures and declared Advanced-server
fixtures. It does not prove real credential-provider recovery, a live server's
stop/resume lifecycle, or a write whose provider committed before its response
was lost. Those require owner-authorized provider/server acceptance fixtures.
The broader error audit, optimistic rollback, size gates and five-person study
remain open; no beta acceptance gate is closed by this slice.

## Models simplification — remaining release evidence

The owner-requested UI refinement is recorded in
[01 Layout system and pages](QUIET_UI_PLAN.md#2026-11-06--owner-requested-models-simplification)
and [FIXED-1291](FIXED_ITEMS.md#fixed-1291--models-dialogs-were-crowded-and-model-settings-showed-every-task-at-once).
Linux running-host checks cover the layout and navigation. Declared model and
Hugging Face read fixtures exercise details, picker and long-name layout
without credentials, downloads or inference. A separate owner-authorized UI
run passed key/workspace entry, catalogue selection, readiness and real Chat
answers for Anthropic, OpenRouter and OpenAI; see the
[provider results](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-06-real-provider-ui-validation).
Managed-engine/download, provider failure/timeout recovery, complete beta
journeys and Windows/macOS installer acceptance still need evidence. Those gates and
the existing usability/screen-reader qualification remain open in
[BETA_RELEASE_PLAN.md](BETA_RELEASE_PLAN.md) and [TESTING.md](TESTING.md).


## Shared UI refinement — remaining acceptance evidence

The owner-requested shared pass applies to every page through the primitives
listed in [08 Brand and visual system](QUIET_UI_PLAN.md#2026-11-06--shared-ui-refinement-across-pages-and-subpages).
The Linux Chromium catalogue covers navigation and named nested settings/Add
pages in light and dark themes. It is a layout/read review, not qualification
of every populated detail state, provider operation or full beta journey.
Native Windows/macOS appearance, screen readers, the five-person study and
QUI-V05 companion art remain open. Existing page-size budgets, provider failure
and managed-download acceptance retain their separate evidence gates.

## QUI-G06 Projects recovery — remaining acceptance evidence

The fifteen Projects recovery implementations and the related Limits panel fixes
are recorded in
[07 Quick fixes and quality](QUIET_UI_PLAN.md#2026-11-06--qui-g06-projects-recovery)
and [FIXED-1299](FIXED_ITEMS.md#fixed-1299--projects-failures-hid-missing-content-or-offered-no-safe-recovery-qui-g06).
Running-host browser cases inject explicit HTTP failures; they cannot establish
what a real provider or disk write does when it commits and its response is lost.
Native Windows/macOS visual checks, screen readers and the five-person usability
study remain open. The wider QUI-G06 audit, optimistic-action rollback and page
size gates retain their existing status. See the
[Live Test docs](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-06-qui-g06-projects-recovery)
for this round's exact results and limitations.

## QUI-G06 Approvals, Library and Sessions recovery — remaining evidence

The fifteen implementations are recorded in
[07 Quick fixes and quality](QUIET_UI_PLAN.md#2026-11-06--qui-g06-approvals-library-and-sessions-recovery)
and [FIXED-1302](FIXED_ITEMS.md#fixed-1302--approvals-library-and-sessions-errors-hid-uncertain-writes-qui-g06).
Running-host cases cover queue, History, detail and decision failures on a real
model-raised approval, Library read and unpin, and Sessions read, detail and
bulk delete. Answering a question, proposing an edit, continuing a turn, the
critical step-up, held-send undo, download and pin move have component evidence
only. Injected failures cannot show a write that committed before its answer was
lost. Native Windows/macOS rendering, screen readers and the five-person study
remain open, as do the other QUI-G06 views (Goals, Messaging, Skills, Design,
Rewind and the GitHub repository connector).

## Composer agent personas for `@`

**2026-11-19 — built in Chat** ([FIXED-1515](FIXED_ITEMS.md#fixed-1515--composer-personas-adr-0005-slices-13));
still open: **⋯ › Save as persona** from a turn, a persona's default model chosen
in its form (the record and the turn already honour one), and the chip in Build
and Design.

**2026-11-17 — the design is accepted** in
[ADR-0005](../adr/ADR-0005-composer-personas.md): a persona is owner-authored
instructions, an optional default model and an optional tool ceiling, applied
as one more narrowing override (it can never widen a turn); `@` lists personas
and files in two groups and a chosen persona is a chip, not prompt text; the
transcript records the persona and a hash of its instructions. Not built; the
ADR names three build slices.

**Decided 2026-11-07, not built.** The owner chose that `@` in the composer
routes a prompt to a named specialist agent (for example `@DataAnalyst`,
`@Copywriter`), as part of the composer control deck in
[03](QUIET_UI_PLAN.md#2026-11-07--composer-control-deck).
Raiker has no persona concept today; `@` mentions a file from the code map.
Before building, a design must say: what a persona is (instructions, tools,
default model), how it maps onto execution profiles and Permissions so it can
only narrow authority, where personas are created and listed, how `@` keeps
file mentions reachable, and what the transcript records about which persona
answered. The execution-state slice (morphing send, follow-up pills while running, a step
drawer, Continue from last step) shipped 2026-11-07
([FIXED-1306](FIXED_ITEMS.md#fixed-1306--a-running-turn-had-a-second-stop-button-a-separate-steer-field-and-no-step-view-qui-c03-qui-c04)).
The editor layer (in-composer code blocks, ghost text, `{variable}` injectors)
is planned in the same section and not started. Its open design questions are
what ghost text may suggest without a model call, and where a `{variable}` gets
its value.

## Windows builds are signed with a self-signed beta certificate (IN-3)

Owner's decision, 2026-11-07: sign Windows with an OpenSSL self-signed
certificate until a CA-issued one exists
([FIXED-1321](FIXED_ITEMS.md#fixed-1321--windows-and-linux-builds-could-not-be-signed-without-an-apple-identity-and-nothing-checked-the-signer-in-3)).
Windows still shows *Unknown publisher*, and the runner's trust stays
`package_relative_integrity`, because `runner_publisher.py` requires a chain
Windows trusts. Let's Encrypt cannot help: it issues only TLS certificates.
To close: obtain a code-signing certificate (SignPath Foundation for open
source, Azure Artifact Signing, or an OV certificate), replace the
`WINDOWS_AUTHENTICODE_*` secrets, set `self_signed: false` and the new
thumbprint in `desktop/signing/identities.json`, and add the publisher and
leaf public-key SHA-256 to `WINDOWS_PUBLISHER_PINS`. macOS stays unsigned until
an Apple Developer ID exists.

## Raiker's own prompt is about 9,500 tokens before the owner types anything

Measured 2026-11-07: one Chat question to a local model was 9,459 prompt
tokens. FIXED-1319 sized auto contexts at up to 32,768 so a GPU-served model
answers, and auto no longer plans a context below 12,288 tokens
([FIXED-1356](FIXED_ITEMS.md#fixed-1356--auto-could-plan-a-local-context-no-turn-fits-in)):
a machine that cannot fit that is told the model does not fit. 2026-11-14: a model whose window is 16,384 tokens or less carries a compact
twelve-tool core, about 2,600 schema tokens instead of 5,500
([FIXED-1436](FIXED_ITEMS.md#fixed-1436--small-local-models-spent-most-of-their-window-on-tool-schemas)).
2026-11-15: such a window also gets short standing instructions and half the
Memory Brief (Chat 1,017 → 276 tokens, Build 930 → 257, Design 1,248 → 507;
[FIXED-1464](FIXED_ITEMS.md#fixed-1464--a-small-window-model-spent-a-sixth-of-its-window-on-raikers-standing-instructions)).
2026-11-17: the identity and clock blocks have a short form too (clock 133 → 49
tokens, identity 117 → 57;
[FIXED-1495](FIXED_ITEMS.md#fixed-1495--a-small-window-model-still-received-the-full-identity-and-clock-blocks)).
Still open: measure a whole real turn's prompt on a small local model (no
local model runs in this sandbox).

## AMD (Vulkan) owner-machine run (MD-2) — moved to beta.2

The NVIDIA CUDA run passed on 2026-11-07 (RT-GPU-01, RT-GPU-02). Still
required: the same two checks on an AMD GPU with the Vulkan build.

## Untested hosted profiles have documented, unmeasured output limits

2026-11-08: Anthropic, OpenAI, OpenRouter, Ollama and LM Studio were measured
with the owner's keys and set (FIXED-1344). 2026-11-14: Gemini, DeepSeek, Groq,
Mistral, xAI and Cerebras declare 8,192 and Together, Fireworks, NVIDIA NIM and
Hugging Face 4,096
([FIXED-1435](FIXED_ITEMS.md#fixed-1435--ten-hosted-profiles-still-stopped-answers-at-1024-tokens)),
from each provider's published limits; none was measured with a key. The
generic OpenAI-compatible profiles keep the 1,024 fallback, since their server
is the owner's. Measure each with a key, and check that none rejects
`max_tokens` the way OpenAI's reasoning models do.

## Live browser sign-in needs the owner's registered clients (PL-1, PL-3)

The sign-in is built and tested against a fake token server (FIXED-1346). A
live run per provider needs a client registered to the owner's account, once:

* **Google:** a Google Cloud project with the Gmail and Calendar APIs, an
  External consent screen with the owner as a test user, and a *Desktop app*
  OAuth client.
* **Microsoft:** an Entra app for personal and work accounts, the *Mobile and
  desktop* redirect `http://localhost/api/connector-oauth/callback`, and Graph
  `Mail.Read` and `Calendars.Read`.
* **GitHub:** the App created from **Create my GitHub App on GitHub**, with
  Device Flow enabled and installed on the repositories Raiker may use.

Then, for each: sign in from Connections, enable the connector's gate with
*allow*, read in Chat, revoke at the provider, and confirm that the next read
fails closed as `connector_reauth_required`.

## QUI-G06 recovery follow-through after 2026-11-09

Skills, Goals, Rewind and the GitHub settings recovery copy is implemented in
[FIXED-1366](FIXED_ITEMS.md#fixed-1366--skills-goals-rewind-and-github-errors-lacked-safe-recovery-qui-g06).
Messaging and Design images now have their recovery implementation in
[FIXED-1367](FIXED_ITEMS.md#fixed-1367--messaging-discarded-setup-drafts-and-design-claimed-uncertain-writes-changed-nothing-qui-g06).
Design Documents and research still need their separate error audit. Lost-response writes that
commit before disconnect, real GitHub authentication failures, and every Goal
lifecycle refusal still need dedicated running-host evidence. Do not treat
response-failure injection as proof of those scenarios.

2026-11-09 provider live check: UI entry succeeded for all three supplied keys;
OpenAI and OpenRouter completed real turns. 2026-11-14: a funded Anthropic
connection (identity-linked key and workspace ID typed into Models) answered
real Chat and Build turns, and **Stop safely** ended a running tool turn as
*Stopped at your request* (`web-access-turn-control-live`, see
[the run record](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-14-third-round-permissions-harness-web-reads-and-work-lists)).

## Beta recovery evidence after 2026-11-09 follow-through

The Messaging and Design image implementation slice is complete in
[FIXED-1367](FIXED_ITEMS.md#fixed-1367--messaging-discarded-setup-drafts-and-design-claimed-uncertain-writes-changed-nothing-qui-g06).
Four running-host injected-error cases and 51 component tests were exercised
on this Linux PC. Individual live mutation cases (routing, held-send/review,
image version restore and purge), committed-write response loss, Design research
and Documents still need evidence or audit. Native signed-installer, other-OS
and GPU requirements in the beta plan are not closed by these checks.

## Linux beta sign-off after the 2026-11-09 installed-candidate run

An unsigned `0.0.0` candidate built from runtime base `fa1187ef` is installed
on this Ubuntu 24.04 Codespaces host. Frozen and installed host smoke checks,
packaged and installed-window onboarding, native enforcement and live goal
restart passed; see the [run record](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-09-installed-linux-test-candidate).
This does not close beta publication: the 30-minute metadata-only egress
recording, remaining seven real-model journeys, exact-candidate signed update
and rollback acceptance, and owner sign-off remain open. The issue-to-PR
journey needs an explicitly authorized test repository and permission to create
its issue and draft PR. Do not relabel the unsigned test installation as an
approved beta release.

### Linux run follow-up: repository creation and RPM packaging

The owner authorized an empty private `sharRahul/raiker-test-sandbox` for the
issue-to-PR journey. Creation was attempted through GraphQL and REST, but the
current GitHub integration returned `403 Resource not accessible by integration`.
No repository, issue or PR was created. The owner must create the empty
repository and grant the integration access, or enable repository creation.

Ubuntu `.deb` installation and installed-window tests passed. The all-format
build produced AppImage and `.deb`, then `rpmbuild` exited without a numeric
exit code under `xzmt` compression on this Codespaces host. Its cause is not
proved, and RPM acceptance remains open; this does not invalidate the tested
Ubuntu installation. An attempted separate RPM retry lacked the build wrapper's
target environment and produced no RPM. Do not record the all-format build as
passing. The two successful artifacts and hashes are retained in
`output/linux-beta/packages/`.

## Linux hardening follow-through — 2026-11-09

See the [workstream and journey record](BETA_RELEASE_PLAN.md#appendix-b--linux-qualification-record-2026-11-09). Linux Apply
parent-handle races and loss of backups after failed rollback are fixed
(FIXED-1370/1371). Windows/macOS promotion handles and TaskTree file-tool
handles remain open. Fresh-profile unsolicited threat-feed downloads are
fixed (FIXED-1372); full installed-candidate egress qualification remains open.

Whisper model pinning is complete (FIXED-1373). Voice V1 remains blocked by
Linux/macOS whisper-server artifacts, optional runtime distribution notices, and actual
packaged speech validation. Do not promote the catalogue's model pins into
a cross-platform voice-acceptance claim.

RPM's old FPM compressor failure reproduced; its compression is now bounded
(FIXED-1374). All-format build and RPM payload/installation results must be
recorded separately. Live GitHub revocation and issue-to-PR remain blocked:
the authorized test repository returns 404 to this session. Other supported
connector sign-in/revocation runs require registered owner clients/accounts.
The source UI checks (onboarding and keyboard/zoom) do not close the full
T-01/T-14 journeys or their owner-evaluator requirements.

The all-format wrapper subsequently passed with the compressor correction;
all three artifact checksums and the RPM payload digests verify. Native RPM
installation on Fedora remains untested. The corrected-source trace covered
1,805.76 seconds, but its verifier remains **not approved** (181-second
connection-activity span and external destinations during the navigation
sweep). Attribute those calls and define auditable recording boundaries for
idle periods before closing local-only egress; retain the failed report.

FIXED-1375 additionally prevents an unconnected ChatGPT status read from
starting Codex App Server. The failed egress captures remain failed; rerun
against the exact frozen candidate after this change. RPM extracted-host smoke
and onboarding passed; one separate Setup window test crashed its renderer
before passing in isolation. Preserve that first failure and investigate if
it repeats; native Fedora acceptance remains untested.

## Actions dispatch access — manual candidate workaround verified

The earlier connected integration's workflow dispatch returned **403 Resource not accessible by
integration**. The owner manually started Release `42650624663` for runtime
`6c211b60`, version `0.9.0`, beta, `require-except-macos`, publish disabled.
It passed; independent checks verify all ten installer manifests/hashes,
six Linux GPG signatures, signed channel/provenance, SBOM/lock bindings and
evidence outputs. This candidate is no longer blocked on creation. The connected integration remains limited, but the Windows owner-PC run on 2026-11-09 successfully dispatched Desktop package through authenticated `gh` (run `42715117417` for `f1c8d1ce`). Direct CLI dispatch is available; an owner start is no longer a general blocker. Beta feature/owner-machine gates
are separate from artifact creation.
[Verified candidate and receipts](BETA_RELEASE_PLAN.md#verified-non-published-signed-candidate).

The full installed-shell capture also found Electron startup resolver traffic
that the host-only trace missed. FIXED-1376 disables automatic DoH and
non-loopback shell resource requests; 36 unit and 13 UI tests pass. Chromium's
non-sending IPv6 UDP route probe remains explicitly recorded. A fresh candidate
with this shell correction needs its own CI, package and egress evidence.
[Follow-through](BETA_RELEASE_PLAN.md#electron-network-process-follow-through).

The corrected installed unsigned shell/host profile now has a passing
1,862-second scoped audit with no unexpected destinations. MM-5 remains
partial pending useful models, managed speech, enabled integrations and a
full-feature signed-artifact owner-machine recording. Earlier failed captures
are retained. [Audit scope and receipts](BETA_RELEASE_PLAN.md#completed-installed-shell-audit-and-ci-artifact-verification).

## Personal-beta scope after owner clarification

Personal use is limited to the supported scope of five users, PC first;
phone/iPad app access is future work. Production signing/publisher anchors,
public distribution and a multi-evaluator rollout study are not private
personal-beta prerequisites. Existing authentication, isolation, Apply/recovery,
limits and integrity requirements remain.
[Owner decision](BETA_RELEASE_PLAN.md#appendix-a--owner-scope-2026-11-09).

Piper and its per-voice licence/JSON-sidecar blockers are removed (FIXED-1378).
Kokoro int8 serves Lite/Balanced. Real direct synthesis and frozen-worker
loopback/auth/WAV tests passed. An opt-in personal build bundles the exact
hash-locked runtime and retained notices; public redistribution approval is
separate. Full managed speech/microphone round trip and Linux Whisper engine
packaging remain engineering checks. Earlier candidate/audit receipts name
`6c211b60`; they precede this runtime change.

## Windows beta recovery follow-through — 2026-11-09 evening

The Windows browser round found and fixed a late model-library read erasing a
newer scan error (FIXED-1380), and redirected CP1252 CLI help crashing
(FIXED-1379). Existing broad recovery, provider and installer gates remain.
Full Windows mypy now passes all 1,285 files after FIXED-1382. This is type-check portability evidence; Windows pinned-handle promotion and the existing sandbox security gates remain open.

## ChatGPT subscription — owner-signed-in turn not yet qualified

**Severity: Medium. Area: Models / ChatGPT subscription. Status: Open — found
2026-11-14 while fixing [FIXED-1390](FIXED_ITEMS.md#fixed-1390--chatgpt-sign-in-opened-a-browser-on-the-server-and-could-not-complete)
to [FIXED-1393](FIXED_ITEMS.md#fixed-1393--chatgpt-turns-timed-out-leaked-codex-processes-and-lost-the-limit-windows).**

The real codex-cli 0.169 App Server issued a device code and a browser
authorize page through Raiker, and the protocol fixes are covered against a
schema-faithful fake. Completing a sign-in, adopting the plan, listing the
signed-in catalogue, running a turn through Raiker's `text_json` tool mode and
recording `account/rateLimits/updated` all need the owner's own ChatGPT
subscription and were not run. Also unverified: the Windows `codex.ps1`
launcher path and the npm-prefix search on macOS and Windows.

**Required evidence.** On the owner's PC: Sign in with ChatGPT (browser and
code), choose a model, send one Chat turn and one tool-using Build turn, read
the limit windows on the card, Switch account, Sign out.

## Quiet UI consistency — what the 2026-11-14 sweeps did not change

[FIXED-1391](FIXED_ITEMS.md#fixed-1391--navigable-pages-disagreed-in-shape-order-and-detail)
and the surface sweep fixes
([FIXED-1396](FIXED_ITEMS.md#fixed-1396--the-content-area-drew-a-focus-frame-after-navigation)
to [FIXED-1413](FIXED_ITEMS.md#fixed-1413--on-a-phone-builds-mode-menu-ran-off-screen-and-settings-opened-on-its-navigation))
closed the irregularities found by `web/e2e/surface-sweep-live.spec.ts`
(95 pop-ups and 56 pages, light and dark at 1440 px, light at 390 px).
Closed by the second 2026-11-14 round: the Models default contradiction, the
notice dock, Goals' title, the Approvals toolbar, the Build Terminal panel and
the Threads row actions
([FIXED-1414](FIXED_ITEMS.md#fixed-1414--models-said-no-default-model-is-chosen-beside-chat-default)
to [FIXED-1420](FIXED_ITEMS.md#fixed-1420--threads-rows-showed-task-detail-and-evidence-as-captions)).
Design's picture detail took the same quiet line on 2026-11-15
([FIXED-1462](FIXED_ITEMS.md#fixed-1462--designs-picture-detail-kept-a-five-row-table-of-its-own)).
Still open from these sweeps: nothing found.

The Settings card copies and the phone notice dock were closed on the third
2026-11-14 round
([FIXED-1443](FIXED_ITEMS.md#fixed-1443--eight-settings-sections-still-drew-their-own-card),
[FIXED-1437](FIXED_ITEMS.md#fixed-1437--on-a-phone-a-notice-could-cover-the-composer-while-the-owner-typed)).

## Voice — listening on Linux and macOS not yet qualified

[FIXED-1424](FIXED_ITEMS.md#fixed-1424--voice-install-test-and-preview-did-not-work)
added Raiker's built-in listener (`raiker/voice/stt_worker.py`, whisper.cpp
through `pywhispercpp`) for machines with no verified `whisper-server`, and
made Install add the hash-locked voice runtime to a source run. This
sandbox refuses `huggingface.co`, so the Whisper model could not be
downloaded and no spoken round trip was heard back on Linux; the worker's
route, resampling and failure codes are covered by tests with a stand-in
recogniser only.

**Required evidence.** On a Linux or macOS machine with network access:
Settings › Voice › Balanced › Install (runtime, Whisper small, Kokoro), then
**Test** reports *Spoke and heard it back* with a word-match figure, and a
push-to-talk turn in Chat transcribes and answers aloud. Also open: the
packaged desktop build has not been rebuilt with `pywhispercpp` collected
(`--bundle-voice`), and `requirements/voice.txt` was extended with hashes read
from PyPI in this round, so the Windows voice workflow should be re-run.
*Re-run 2026-11-25:* **Personal Windows voice** passed on `main` (run
45518199280) with the hashed `requirements/voice.txt`.

## Built-in embedding model — what the first slice did not do

[FIXED-1425](FIXED_ITEMS.md#fixed-1425--raiker-had-no-embedding-model-of-its-own-so-semantic-recall-waited-on-a-button)
makes `nomic-embed-text` (through the owner's local Ollama) Raiker's default
embedding space and keeps it current in the background. Still open:

* **"Always installed" without Ollama.** Raiker's managed llama.cpp can serve
  the same model (`llama-server --embedding` on `nomic-embed-text-v1.5`
  GGUF, Q8_0 ~146 MB). It needs a catalogue entry with a SHA-256 and size read
  from the publisher, which this sandbox could not reach; until then a
  machine without Ollama keeps the lexical fallback. Bundling the file in
  the installer is not recommended (it adds ~146 MB per platform); a
  first-run background download is.
* **Not qualified live.** No Ollama host was reachable here; the worker's
  pass is covered by tests with stand-ins.
* ~~Status on screen — Diagnostics~~ — closed 2026-11-15
  ([FIXED-1463](FIXED_ITEMS.md#fixed-1463--diagnostics-did-not-say-when-recall-had-fallen-back-to-matching-words)).
* **What else it can do in the background** (not built): rank deferred tool
  schemas by similarity to the turn, which would cut Raiker's ~9,500-token
  prompt; related-file suggestions in Build; near-duplicate memory
  detection by meaning shipped 2026-11-15 ([FIXED-1466](FIXED_ITEMS.md#fixed-1466--a-proposed-memory-that-repeated-an-approved-one-in-other-words-looked-new));
  thread search by meaning shipped 2026-11-17
  ([FIXED-1494](FIXED_ITEMS.md#fixed-1494--chat-search-found-only-conversations-that-used-the-same-words);
  not yet qualified with a real embedding model); Library search by meaning;
  routing a task to a project by similarity. Each is a separate change.

## 2026-11-15 round — found, not fixed

* ~~**OpenAI and OpenRouter could not be reached from this sandbox.**~~
  Closed 2026-11-16: on an environment that allows both hosts RT-1115-08
  passed ([run record](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-16-raikermd-refusals-and-the-leave-guard)). Both keys
  were entered through **Add model** and saved (`PUT …/connection` 200), but
  the session's network policy refuses `api.openai.com` and `openrouter.ai`, so
  the model dialog read *Provider unreachable* and RT-1115-08 could not pass.
  Re-run RT-1115-08 (`fixed-1446-1468-round-live.spec.ts`) on a host whose
  network allows both.
* ~~**A refused Chat turn reads as a failure.**~~ Closed 2026-11-16
  ([FIXED-1475](FIXED_ITEMS.md#fixed-1475--a-turn-raiker-refused-before-sending-read-as-a-failure-bug-356)). An execution-profile refusal
  (FIXED-1455) shows *Not done — The turn failed before it finished* above the
  correct explanation, with no **Open Settings** link, and names the provider
  by id. The stream's final event is `execution_profile_refused`; ChatView and
  BuildView should draw it the way a goal step's refusal is drawn.
* ~~**The project overview's counts can stay on *Loading…*.**~~ Closed
  2026-11-16 ([FIXED-1478](FIXED_ITEMS.md#fixed-1478--a-projects-overview-could-sit-on-loading--count)). In RT-1115-05's
  capture, a project just opened read *Loading file count…*, *Loading task
  count…* and *Loading image count…* beside resolved Chats and Checkpoints.
  It may be a capture taken mid-load; check whether those reads settle and say
  so when they fail.
* ~~**Settings' leave guard is still the browser's confirm**~~ — closed
  2026-11-16 ([FIXED-1479](FIXED_ITEMS.md#fixed-1479--leaving-settings-with-unsaved-changes-asked-in-the-browsers-confirm-box)).

## 2026-11-16 round — found, not fixed

* ~~**The first Chat turn after connecting a provider can read *This model
  connection must be checked again*.**~~ Closed 2026-11-17
  ([FIXED-1487](FIXED_ITEMS.md#fixed-1487--the-first-turn-after-connecting-a-provider-or-choosing-a-model-was-refused));
  choosing the model was the second invalidation. Saving a connection invalidates its
  readiness; the composer's check that follows can land after the first send,
  which the server then refuses as stale. Sending again answers. Seen on
  RT-1114-01 in both the 2026-11-15 and 2026-11-16 rounds. Fix: have the send
  wait on (or re-run) the readiness check the connection save started, instead
  of reading the invalidated row.
* ~~**A refused first turn's profile save returns 403.**~~ Closed 2026-11-17
  ([FIXED-1488](FIXED_ITEMS.md#fixed-1488--a-refused-first-turn-still-tried-to-save-its-conversation-profile)):
  the client no longer sends it; 403 is kept for a missing session by the
  existing convention. A new conversation
  whose first turn is refused before it is stored still tries to save its
  conversation profile, and `PUT /api/sessions/{id}/profile` answers 403
  `unknown_session:…` (an unknown session should be 404, and the client should
  not send it). Harmless — the error is swallowed — but it is noise in the log.
* ~~**Two live specs still assert the old Permissions layout**~~ Closed
  2026-11-17 ([FIXED-1489](FIXED_ITEMS.md#fixed-1489--two-live-specs-still-asserted-the-permissions-and-settings-layouts-qui-l06-replaced)).
* **This container cannot enforce the native sandbox**, so about forty Python
  tests that run real shell, plugin and MCP stdio processes fail here with
  `native_sandbox_required` and pass on CI's runners (unchanged from the
  2026-11-14 triage above). Build's **Run** is disabled on such a host.
* **Design slides are pictures.** The Design deck (FIXED-1486) is one
  picture per slide; editable shapes remain under BUG-348. DOCX shipped
  2026-11-17 with each frame's text as editable paragraphs (FIXED-1493).

## 2026-11-17 round — found, not fixed

* ~~**Design's inspector tabs scroll out of sight.**~~ Closed 2026-11-18
  ([FIXED-1505](FIXED_ITEMS.md#fixed-1505--designs-inspector-tabs-scrolled-out-of-sight)).
* **Thread and Library search by meaning are not qualified live.** (Library
  search shipped 2026-11-18, [FIXED-1507](FIXED_ITEMS.md#fixed-1507--the-library-could-not-be-searched);
  its words half passed RT-1118-05.) No Ollama host is
  reachable from this sandbox (`ollama.com` is refused by its network policy),
  so FIXED-1494 is covered by tests with a stand-in embedder only. Re-run with
  the built-in embedding model: search *the Japan holiday* with a chat about
  *Kyoto flights* and see *Related by meaning*.
* **A goal criterion read back from its destination** (BUG-355's last row) was
  planned for this round and not started: it needs a sent message or saved
  event to read back, which needs a connected mail or calendar account.
* **The five FIXED-1482 specs, re-run live: 8 passed, 7 failed, 10 did not
  run** (serial files stop at a failure). Their Permissions steps — what
  FIXED-1482 changed — pass. The failures are other drift in the same files:
  `b9` needs `RAIKER_LIVE_WORKSPACE` (the host's folder, for a repository it
  writes); `gcr` *pinning repeatedly* timed out filling the model search;
  `memory-restart-provider-composer` looks for a *Memory store* card with
  **Turn off**, a shared Chat/Build draft, and `article.provider-card` (the Models
  layout of 2026-10); `round-2026-09-04` looks for *Can I see this outside
  Raiker?* in Settings; `round-2026-09-15` for Personalisation's old
  *Interface text and formatting only…* line. Each needs a case-by-case rewrite
  like FIXED-1489; none is a product failure.

## 2026-11-18 round — found, not fixed

* **A goal's pause does not yet reach a running step's next safe boundary**
  (BUG-355's last row). Looked at this round: a step's turn honours *Stop* at
  the boundary before each model call (`turn_controls`), but there is no
  *paused* turn state to park it in and continue it from on Resume — the turn
  would have to end like an approval continuation and be re-entered. That is a
  runtime change of its own, so it was not started; Pause still files nothing
  new and lets a running turn finish.
* **Ollama was not reachable** (`ollama.com` refused by this sandbox's network
  policy), so the owner's "any available cloud model" through Ollama and every
  search-by-meaning path (Threads, Library, goal noticing) are still covered by
  stand-in embedders only.
* ~~**Older live specs from the FIXED-1482 re-run**~~ Checked 2026-11-25:
  `memory-restart-provider-composer` and `round-2026-09-15` were rewritten
  (FIXED-1489, RT-1125-05), the `gcr` *pinning repeatedly* case is gone,
  `round-2026-09-04`'s collector case passes with a stand-in (FIXED-1551) and
  `b9` skips without its workspace. Only `round-2026-09-04`'s MCP case still
  fails, on the home-folder interpreter limit below.
* **Merging adjacent key-figure blocks** (the *three-block limit is guidance*
  note above) was considered and not done: Library pins name a block by its
  index in the stored answer, so merging blocks at render time would move
  existing pins. It needs a pin migration first.
* **Tool preselection is lexical.** FIXED-1508 reveals a deferred tool the
  request names; ranking deferred schemas by meaning (to defer more of the core)
  still waits on a reachable embedding model.


## 2026-11-19 round — found, not fixed

Run record: [WEB_APP_LIVE_TEST](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-19-personas-local-ollama-search-by-meaning-and-native-decks).

* ~~**Search by meaning not qualified live.**~~ Closed 2026-11-19: with Ollama
  and `nomic-embed-text` on this host, Threads (RT-1119-04) and the Library
  (RT-1119-05) find *Kyoto* items for *Japan holiday*. It needs **Provider
  embeddings** turned on, not only set to Always allow (the first attempt
  answered 403 `disabled_by_capability_gate`). Goal noticing by meaning shares
  the embedder and was not re-run separately.
* **Ranking deferred tools by meaning — decided against for now.** Measured with
  nomic-embed-text: every deferred tool scores 0.46–0.66 with ~0.02 margins
  (*undo the last change* → `git_push`). Lexical preselection stays; revisit
  with a stronger local embedding model.
* **Chat search's 0.6 threshold is at the edge for nomic-embed-text.** The Kyoto
  chat scored 0.621 (query prefix on both sides); embedded with the
  `search_document:` prefix it would score 0.594. Candidates are embedded as
  queries today; moving them to the document prefix needs the threshold moved
  with it (FIXED-1525's relative rule is the likely shape).
* **Ollama Cloud models** need the owner's own `ollama signin`; only local
  models (`qwen2.5:0.5b`) were run.
* **Managed llama.cpp embedding entry** still needs its SHA-256 and size
  recorded from the publisher (huggingface.co is reachable from this host now).
* ~~**MCP Test on a uv-managed interpreter**~~ Fixed 2026-11-25
  ([FIXED-1557](FIXED_ITEMS.md#fixed-1557--an-interpreter-a-toolchain-manager-installed-could-not-run-in-the-sandbox)):
  one install below a recognised toolchain store is reachable read-only. It failed `mcp_command_not_found` (since
  2026-11-25 the failure says why: [FIXED-1545](FIXED_ITEMS.md#fixed-1545--an-mcp-program-in-the-home-folder-read-as-missing-with-no-reason)): the
  sandbox does not mount the home folder, by design. `round-2026-09-04`'s MCP
  case needs a host whose Python is outside the home folder.
* **`b9` live spec** still needs a git repository workspace (`RAIKER_LIVE_WORKSPACE`);
  since 2026-11-25 it skips by name without one ([FIXED-1551](FIXED_ITEMS.md#fixed-1551--the-otlp-live-case-failed-wherever-no-collector-was-running)).
* ~~**Three parallel Python shards exhausted this host's 7.6 GB `/tmp`**~~ Closed 2026-11-25:
  [Testing](TESTING.md#test-levels-and-release-decision) now says how to run shards locally (pytest
  temp folders) and failed by the hundred; run shards one at a time or with
  `--basetemp` on disk. CI's runners are unaffected.

## 2026-11-16 regular use — found, not fixed

Found using Raiker as an owner on Linux with real prompts
([regular-use journeys](TESTING.md#regular-use-journeys)); fixed items are
FIXED-1526 to FIXED-1529.

* ~~**`run_command`'s command grant has no screen.**~~ Closed 2026-11-25
  ([FIXED-1540](FIXED_ITEMS.md#fixed-1540--a-command-could-not-be-allowed-for-a-conversation-from-any-screen)): the approval card offers it. The grant is
  `PUT /api/sessions/{id}/command-grant` only. Since FIXED-1533 a turn without a
  grant is not offered `run_command`, so Build uses `shell` and asks per command;
  a standing grant for one conversation (*Allow `python3 -m unittest` here*) is
  still not reachable from the UI. RU-07 in the ready-to-use plan.
* ~~**Small models misread tables.**~~ Closed 2026-11-25
  ([FIXED-1538](FIXED_ITEMS.md#fixed-1538--first-run-did-not-say-which-models-suit-numbers-and-code)). Haiku 4.5 twice ranked a category by
  percentage when asked "in pounds" (leaving out Groceries, the third-largest
  rise), and once
  summed £100 + £40 + £10 as £200. This is the model, not the product; the
  first-run *Model* step should say which models suit numbers and code.
* ~~**A question was proposed as a project memory.**~~ Closed 2026-11-24
  ([FIXED-1535](FIXED_ITEMS.md#fixed-1535--a-question-was-proposed-as-a-project-memory)). After RU-J3, Memory ›
  Suggestions held *"This is our household budget in pounds. Which three
  categories grew…"* as a deferred `project` memory (confidence 0.9): the
  owner's whole question, not a fact. The observer should not propose a
  request as a memory.
* **Memory store is off on a fresh account.** FIXED-1531 makes that visible on
  the card; RU-11 in the ready-to-use plan makes keeping a memory one choice in
  first run, so the first *remember this* works.
* ~~**A project with no folder builds in Raiker's own data folder.**~~ Fixed
  2026-11-25 ([FIXED-1559](FIXED_ITEMS.md#fixed-1559--a-new-project-had-no-folder-outside-raikers-data)). *Reduced
  2026-11-25:* a project turn's command that names no folder now runs in the
  project ([FIXED-1549](FIXED_ITEMS.md#fixed-1549--a-projects-command-with-no-folder-ran-at-the-workspace-root));
  a name-only project's folder is still `.raiker/projects/<name>`. RU-J4's project
  was created from Projects with a name only; Build then worked in the
  workspace root, wrote `pricing.py` beside `.raiker/`, and **Apply to project**
  was blocked by `.raiker · protected path`. Creating a project for Build should
  ask for its folder, or make one (for example `~/Raiker Projects/<name>`).
  RU-21 in the ready-to-use plan.
* ~~**Build's outcome reads *Not verified* although the tests passed.**~~
  Fixed 2026-11-25 ([FIXED-1558](FIXED_ITEMS.md#fixed-1558--build-left-declared-checks-to-the-model)). The model
  ran `python3 -m unittest test_pricing -v`; the project's declared check is
  `python3 -m unittest -q`, so the outcome says the check did not run after the
  last change. Build should run the declared checks itself once the model has
  finished (asking, as any command does). RU-22.

## 2026-11-25 round — found, not fixed

* **A local Ollama model loads at its full context and spills to the CPU.** On
  the Windows test PC (RTX 4080 SUPER, 16 GB) Ollama 0.40.17 loaded
  `qwen3.5:9b` for a Chat turn at 262,144 tokens of context: 15 GB, split
  8 %/92 % CPU/GPU, and a one-sentence answer was still *Writing the answer…*
  after two minutes. Raiker talks to Ollama through its OpenAI-compatible
  `/v1` route, which takes no `num_ctx`, so Ollama's own default applied (no
  `OLLAMA_CONTEXT_LENGTH` is set). *Stop safely* then waits for that model call
  to finish, because the next safe boundary is after it. Raiker should ask for
  a context that fits (for example through Ollama's native `/api/chat` with
  `options.num_ctx` sized from the model and free VRAM), or say on the model's
  card that it will not fit and how to set `OLLAMA_CONTEXT_LENGTH`.
  *2026-11-25:* the server check now says so with the fix
  ([FIXED-1547](FIXED_ITEMS.md#fixed-1547--an-ollama-model-spilling-to-the-cpu-was-not-said));
  requesting a smaller context is still open. *Closed 2026-11-25:* Raiker now
  talks to Ollama through `/api/chat` with `options.num_ctx`
  ([FIXED-1556](FIXED_ITEMS.md#fixed-1556--ollama-loaded-every-model-at-its-full-context)).
* **On the Windows test PC, commands now run in WSL2; programs still cannot.**
  2026-11-25: the `RaikerSandbox` WSL2 distribution and the restricted accounts
  were already set up, but the source checkout had no Linux runner
  (`native_sandbox_wsl_runner_missing`) and the workspace still chose the
  account boundary. With the runner built in WSL Ubuntu
  (`cargo build --release -p raiker-command-runner --target x86_64-unknown-linux-musl`,
  installed with `scripts/build_native_runner.py --wsl --from <file>`) and WSL2
  chosen, Build's commands run sandboxed (RT-1125-14). *Programs fixed the same
  day* ([FIXED-1560](FIXED_ITEMS.md#fixed-1560--with-wsl2-chosen-mcp-servers-and-hooks-still-had-no-boundary-on-windows)):
  with WSL2 chosen, MCP servers and hooks run the distribution's own Python and
  Node in the same boundary (RT-1125-15). Still open: the restricted-account
  boundary itself, which the runner refuses
  (`native_sandbox_account_profile_isolation_unavailable`) until the four gaps
  in the [release blocker](#release-blocker-native-sandbox-migration-incomplete)
  close — per-account profile reset, explicit descendant ACLs, explicit allows
  below denied drive roots, and the loopback-port approximation (RU-03). Until
  then a Windows owner who needs Windows-only toolchains has no boundary for
  *commands*. MCP servers no longer wait on it: since
  [FIXED-1561](FIXED_ITEMS.md#fixed-1561--an-owner-could-not-add-a-local-mcp-server-and-none-could-drive-an-application)
  an owner-added server runs as the owner, as in Claude Code and Codex.
* **Ollama Cloud answered HTTP 402.** `gpt-oss:20b-cloud`, connected through
  **Add model › On this computer › Ollama**, refused the first turn with
  `provider_quota_exhausted:http_402`; Raiker said the account has no credit or
  quota left, which is correct. A cloud-model turn needs the owner's Ollama
  account to have quota.
* ~~**The OTLP collector live spec needs a collector.**~~ Closed 2026-11-25
  ([FIXED-1551](FIXED_ITEMS.md#fixed-1551--the-otlp-live-case-failed-wherever-no-collector-was-running)):
  the case starts its own stand-in collector. `round-2026-09-04`'s
  *a collector receives governed events* waits for *event(s) delivered* from
  `http://127.0.0.1:4318`; with nothing listening there it fails. Run it with a
  local OpenTelemetry collector.
* **Chat search's threshold is the embedding model's, not Raiker's.** Measured
  2026-11-25 with the `nomic-embed-text-v2-moe` Ollama model on the Windows test
  PC: *Japan holiday* scores 0.38 against *Kyoto flights…* and 0.51 against a
  Tokyo trip, unrelated chats 0.05–0.16 (query prefix on both sides; the
  document prefix lowers every score by about 0.1). Conversation search's fixed
  0.6 (`raiker/context/meaning_search.py`) therefore finds nothing with this
  model, while the built-in `nomic-embed-text` v1.5 scored the Kyoto chat 0.62.
  The Library's relative rule (FIXED-1525) has the right shape but its 0.52
  floor is v1.5's too. A per-model floor, or a floor read from the score spread,
  is needed before either search moves; not changed this round.

## 2026-11-26 round — found, not fixed

Run record: [WEB_APP_LIVE_TEST](../architecture/WEB_APP_LIVE_TEST.md#result--2026-11-26-conversation-exports-into-memory).
RU-06, RU-07's postures, RU-08's facts, RU-09's steps and RU-16 shipped this
round; what follows could not be finished in it.

* **RU-03 — the restricted-account boundary is still refused on Windows.** Its
  four gaps are native-runner work (per-account profile reset between tasks,
  explicit descendant ACLs, explicit allows below denied drive roots, and
  replacing the loopback-port approximation with a per-account firewall rule)
  and each needs an elevated, adversarial test on this PC before the refusal is
  lifted. Not attempted: lifting it without those tests would ship an
  unproven boundary. WSL2 remains the Windows default where it is set up.
* **RU-04 — macOS one-prompt account setup and the cross-platform Build turn.**
  No macOS machine was available. Linux now names the Bubblewrap package
  (FIXED-1570) but was not run on a Linux host this round; the Ubuntu 24.04
  Build turn is still to be recorded.
* **RU-05 — the MXC probe.** Windows' own process isolation needs Windows 11
  24H2 or later and an API Raiker does not call yet; the probe (is it present,
  does it contain the network) is unwritten. Not started.
* **RU-07 — the *Work in the sandbox* Build journey.** The posture ships, but
  the done-when journey (a Build turn that asks only for `git push`) needs a
  workspace with Raiker's WSL2 distribution set up; the throwaway workspace had
  none, so *Work in the sandbox* was correctly unavailable there.
* **RU-08 — model and disk-and-memory facts on Health.** The model fact is on
  Observability's attention list and the disk and memory checks are under
  *Machine checks*, but neither is a *Set up by first run* line with its page.
* **RU-09 — the ten-minute first answer.** Closed 2026-11-29: Linux in
  6 min 10 s and Windows in 1 min 50 s from the account.
