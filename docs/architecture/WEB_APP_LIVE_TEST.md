# Web App Live Test — model backends

## Result — 2026-11-28 Open RU regressions

**RT-RU-OPEN-01 passed in 1.2 minutes** on the Windows development PC, using
an isolated real host at loopback port 8878 and its encrypted store. The test
`web/e2e/ru-open-items-live.spec.ts` creates/unlocks the owner through the UI,
connects Anthropic through Models (including the workspace id), chooses Haiku
4.5 and receives the requested real answer. Credentials come from the run's
environment and are entered through the UI, never included in source or
captures. No API response or provider is mocked.

The owner then activates **Private local** in Settings, starts a new Chat on
the same hosted model and receives **Not sent** with its Settings recovery
link. Network observation confirms **zero** requests under `/api/sessions/`
for that refused first turn, and the address has no phantom session id. Unit
regressions independently cover Build's missing-repository preflight and
successful first-turn project filing.
Screenshot review also corrected the prospective destination label from
*Sent to Anthropic* to **Goes to Anthropic** (FIXED-1596); it describes where
the next message goes, without claiming the refused one was sent.

Memory's disabled-tools banner names **Ask before remembering** for facts and
project lessons. Host shows this development instance's unregistered startup
state and disables Restart. Desktop and phone captures in both themes were
visually inspected under `output/playwright/ru-open-items/`:
`real-answer.png`, `preflight-no-session.png`, `memory-{light,dark}-{1440,390}.png`,
`host-{light,dark}-{1440,390}.png` and their provenance manifest. There are no
page errors or horizontal document overflow after navigation transitions settle.
The first phone assertion ran during the drawer transition; the final run
waits for the responsive navigation state and animations, as other live specs do.

The full web suite passes **318 files / 3,001 tests**, one existing skip;
production build, Svelte check and ESLint pass. Ruff, Mypy and focused host,
tray, remote-access and preflight regressions pass. The runner needed the
installed Chrome and an elevated host/browser: sandbox temporary-path
rewriting prevented browser startup, and its loopback host was unreachable
from the elevated browser. Those failed launches are environment evidence,
not successful live runs. Windows supervised restart, logout/reboot delivery,
clean-machine first-run timing, full Apply/push, native-account containment,
command freeze/resume and portable migration are **not qualified by this run**.
See the [remaining RU work](../plans/TO_BE_FIXED.md#open-ru-qualification--review-2026-11-28).

The final production build also passes all **31 mocked Playwright scenarios**
in 23.0 seconds. Secret scanning reports no credentials; SAST reports only
reviewed, unexpired findings, and the API contract check passes.

## Result — 2026-11-28 Notes handoff

**RT-NOTES-01** (`web/e2e/notes-live.spec.ts`) runs on a real isolated host and
real Markdown files, with no API mocks. It verifies the default Notes folder,
creates two notes through the UI, saves and renders Markdown properties and
wikilinks, follows a link, checks backlinks and the local graph, and renames a
note while verifying that the referring file's link was rewritten.

An actual second API writer changes the file while the editor holds a draft.
Saving refuses the stale version; clicking another note retains the unsaved
draft and current address. **Use the newer version** adopts the actual file and
refreshes graph data. The journey also checks tag search, daily-note creation,
recoverable trash and the renamed **Notes folder** control. No new approval
prompt is introduced for note edits or Inbox ingestion.

Desktop/phone light/dark screenshots are in `output/playwright/notes/`:
`notes-{light,dark}-{1440,390}.png`, `notes-linked.png`, `notes-folder.png`,
with the capture manifest. They are visually inspected and checked for
horizontal overflow. The final run passed in 8.4 seconds, including graph
refresh and inline tag-link checks. Screenshot review also found that encoded
tag searches and spaced note names rendered as literal Markdown; the local-link
renderer now handles them, with unsafe-scheme rejection retained.

The focused Python run passed 65 Notes/memory/lesson/vault/temporal cases.
Component regressions cover rendering, versioned saves, conflict navigation
and unreadable-folder errors. The full web suite passed 317 files (2,996 tests,
one skipped); production build, Svelte check, ESLint and all 31 mocked Playwright
cases passed (19.2 seconds). Ruff, Mypy (1,358 files), SAST, secret scan,
19 documentation/generated-contract checks and all 12 Notes API response
contracts also passed. GitHub delivery is monitored for the pushed commit.

The first CI run exposed Python 3.11 TypedDict compatibility and missing tool
policy/inventory/source integration. Those paths were corrected, with 93 focused
policy, broker, source, delegation and contract-generation cases passing locally.
Notes tools now withhold under account and conversation Incognito; the new
regressions failed before that fix. No new edit/Inbox approval was introduced.
This Notes journey
does not qualify RU-12's real two-task lesson recall or the later full graph,
Canvas, Bases-style and agent-writing work.

## Result — 2026-11-27 Memory summary

**RT-MEM-SUMMARY-01 passed on the Windows development PC against an isolated
running host and its real encrypted store.** The final run passed in 9.2 seconds.
`web/e2e/ru-11-memory-summary-live.spec.ts` signs in, imports three reviewed facts,
checks topic and project scope, edits a fact on the landing page, forgets one
after confirmation, switches Use memory off, reloads to verify persistence,
and switches it back on. It follows the old Settings → Memory engine address
to Memory → Controls. No API response is mocked and no provider turn is claimed.

Screenshots were captured and visually inspected at 1440 and 390 px, light and
dark, under `output/playwright/ru-11/` (`summary-*-*.png`, `controls.png`, plus
`manifest.json`). The final captures wait for responsive navigation and its
drawer transition; earlier obscured images were replaced. There is no horizontal
overflow. The local setup operation has unit coverage for loopback enforcement,
hosted refusal, failed builds retaining selection and owner authority, plus a
real API response-contract check.

**Real embedding extension passed in 42.6 seconds.** After correcting the
sandbox's loopback visibility, the Windows host's real Ollama was reachable.
The default `nomic-embed-text` model was downloaded and checksum-verified by
Ollama. With `RAIKER_RU11_SEMANTIC_WORKSPACE` set to the disposable workspace,
the same spec uses `scripts/live_memory_summary_harness.py` to authorize the
fixture through public control services, then clicks the local setup action.
The page reports matches meaning. The real query **Which hot drink suits me?**
finds the Darjeeling fact with `vector` among its sources. The browser's Use
memory off/on switch withholds and then restores that actual search. The
`local-meaning-ready.png` capture was inspected. This extension uses real
embeddings and explicit fixture authorization; it does not claim a chat-model
answer or permission-free setup on a new account.

**Completion extension — RT-MEM-SUMMARY-01 passed end to end in 48.1 seconds.** The full real-host
journey now includes refused authorization and a genuinely unavailable loopback
endpoint before successful setup. Both failures are shown inline without a
false success claim. Fixture preparation authorizes only the disposable account
through public services; no model response or API route is mocked. The test
does not visit Permissions or Settings for the Memory operations (it separately
checks the old Settings address redirects).

Four real `qwen2.5-coder:7b` turns through Chat prove:

| Condition | Answer and saved evidence |
|---|---|
| Memory on | Answers Darjeeling; saved disclosure records brief/retrieval use |
| New conversation Incognito, reloaded before sending | Answers that it does not know; effective mode Off, Incognito true, no recalled memories |
| Global Use memory off, ordinary new chat | Withholds Darjeeling; saved mode Off and no recalled memories |
| Global Use memory restored, ordinary new chat | Answers Darjeeling again with saved recall evidence |

The final captures include `chat-memory-on.png`, `chat-incognito.png`,
`chat-global-memory-off.png`, `chat-memory-restored.png`,
`local-meaning-refused.png`, `local-meaning-unavailable.png`, and
`incognito-{light,dark}-{1440,390}.png` in `output/playwright/ru-11/`.
They were inspected for wrapping, legibility and horizontal overflow.
Screenshot review caught a goal offer referencing an earlier chat under
Incognito; the corrected backend and UI now suppress that offer, with failing-
then-passing regressions and a live absence assertion. The small `gemma3:1b`
attempt returned “I do not know” despite receiving memory and did not qualify
recall; the successful run uses Qwen and checks both answers and recall records.

RU-11 is complete. The independent Windows native hardware-probe exception and
existing command-runner exit 91 remain recorded in
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#windows-test-runner-qualification--2026-11-27);
neither broad Windows suite is counted as passing.

Validation: 54 focused memory Python tests, the local-meaning response contract,
Ruff, Mypy (1,342 files), Svelte check, ESLint, production build and documentation
contracts passed. The full web unit run passed 314 files (2,982 tests, one
skipped); focused tests were repeated for subsequent engine refresh changes.
The deterministic browser suite also passed all 31 cases (19.4 seconds).
Completion adds three Incognito component tests (full web total: 315 files,
2,985 passed, one skipped), account-isolation/strict-input/persistence and
execution-profile regressions, actual ambient and explicit tool withholding,
and nine goal-noticing tests. Both new API response contracts pass.
The final focused Python run passed 97 cases with the independently failing
Windows command qualification deselected; 20 documentation/generated-contract
and persistence cases also passed. Ruff, Mypy (1,343 files), Svelte check,
ESLint, build, SAST and secret scan passed on the final change.
The first GitHub Python check flagged the fixture's public `confirm` phrase as
S106; its exact finding was reviewed in `.github/sast-exceptions.json`, following
the existing live-fixture convention. No scanner or runtime gate was disabled.

## Result — 2026-11-27 Permissions and work-page refinement

**RT-PERMISSIONS-UI-01 passed against the real isolated Raiker account.**
The browser signed in, opened Permissions, expanded/collapsed Permission
summary from the keyboard, inspected the Shell commands detail and verified
that access precedes approval rules. Work history exposes the Chats tab.
The final detail recapture passed in 29.9 seconds at 1440 and 390 px, light and dark;
no permission was broadened by this case. Spec:
`web/e2e/permissions-refinement-live.spec.ts`.

**RT-APPROVAL-UI-01 passed again with a real local model** (55.6 seconds):
the synthetic copied-file proposal exposed Approve once, Don't do this and
Allow for this task at desktop/phone widths. The case declined it. No
consequential action was accepted. Spec: `approval-redesign-live.spec.ts`.

The deterministic browser suite also covers target disclosure with a branch,
execution boundary and exact evidence, keyboard opening/closing, and
responsive placement. Its first run caught an off-screen floating detail;
the replacement expands in the header and passes the viewport assertions.
Before/after inventory covers Permissions, Chat, Build, Design and Work in
both themes and widths. These use API fixtures and are not claimed as provider
qualification. Evidence is local under `output/playwright/`:
`permissions-before-*`, `permissions-after-*`, `permissions-work-details-*`,
`permissions-live-*` and `permissions-zoom-200.png`. Mobile captures close
navigation and wait for it to move off-screen before shooting.

All 313 unit-test files passed (2,975 tests, one skipped), as did the 31-case
deterministic browser suite, Svelte check, ESLint and production build. GitHub
verification passed for `82f0cf1d`: [CI](https://github.com/sharRahul/Raiker/actions/runs/46026675533),
[llama.cpp](https://github.com/sharRahul/Raiker/actions/runs/46026675468) and
[Data safety](https://github.com/sharRahul/Raiker/actions/runs/46026675493). Native-account, clean-machine and full repository Apply/push release
gates retain their status in the readiness and approval plans.

## Result — 2026-11-27 shared approval redesign

**RT-APPROVAL-PREP-01 passed against the real WSL2 runtime.** The synthetic
harness used the production machine-identity issuer/verifier, ToolBroker,
RuntimeAuthority, path authority, native driver, executors and command service;
none was mocked. It enabled file and command capabilities for its synthetic
owner, bound a project outside its data folder, prepared `pricing.py` and
`test_pricing.py`, then ran `python3 -m unittest -q`. All three tests passed;
the source had neither file and an absolute write outside the project required
approval. The command ran in `wsl_bubblewrap`, exit 0, receipt digest
`7cf666cceaa9ddf92c1c80547265d7a290d153684ba1efb5c4148a1da2cc0fd4`.
Local evidence: `output/approval-redesign-real-runtime.json` and `.log`.

The model-driven browser attempts with real Ollama `qwen3.5:9b` progressed
beyond copied-write approval, and their screenshots showed **Sandbox changes**
with the real project awaiting Apply. They exposed and reproduced an external
project/default-command-folder mismatch; that mapping now has inside/outside
regressions and the live runtime proof above. The model also emitted shell
operators and incorrect test modules. Those commands were refused or failed;
the existing consecutive-failure circuit breaker remained in force. No failed
receipt or prose claim was counted as a passing check.

**RT-WSL-BUILD-01 passed with real Ollama `qwen3.6:27b` in 3.1 minutes.**
The browser journey prepared both files, ran the exact declared check with
three passing tests and reported `completed_verified`. Source changes remained
pending Apply. Build read-back now resolves the owner's current task copy with
pinned I/O; unavailable evidence cannot produce a verified outcome.
**RU-07 remains open for the full repository/Apply/Git-push boundary.**
The initial fresh `qwen3.6:27b` attempt also revealed
that Permissions could label a capability mix sandbox while the shared policy
remained Manual; applying a posture now sets both and mismatches read as a
custom posture. See [FIXED-1578](../plans/FIXED_ITEMS.md#fixed-1578--preparation-and-approval-policy-disagreed-across-workflows)
and the [approval plan](../plans/APPROVAL_REDESIGN.md).

New browser case `web/e2e/approval-redesign-live.spec.ts` exercises the same
pending actions in Chat and the inbox at desktop/390 px, checks overflow,
captures screenshots and declines the synthetic proposal. **Passed in 43 seconds**;
the test accepts no consequential action. Screenshots were visually inspected:
`output/playwright/approval-redesign-chat-1440.png`,
`approval-redesign-chat-390.png`, `approval-redesign-inbox.png` and
`ru-07-wsl-build-last.png`. Logs: `output/approval-redesign-ui-mobile-verified.log`
and `output/approval-redesign-live-outcome.log`.

## Result — 2026-11-26 WSL2 Build posture

**RT-WSL-BUILD-01 failed; RU-07 stays open.** Windows build 26300.10075,
real Ollama `qwen3.5:9b`, enforced WSL2, isolated workspace. The owner selected
*Work in the sandbox*, enabled Build, created a project with
`python3 -m unittest -q` as its declared check, and requested a pricing module
and tests. The model made a real `write_file` call, which was parked as
**medium risk / Accept**. Nothing had run. The test accepted no approvals
and failed its no-prompt assertion (1.9 minutes). It did not reach tests or
Git push, so neither is qualified by this attempt.

The broker's ordinary approval path does not carry the persisted Allow mode
to RuntimeAuthority for these file writes. Its memory-specific standing
Allow bridge is not a sandbox posture. The required fix must prove disposable
copy confinement rather than remove medium-risk approval globally. Details
and the secondary refusal/path observations are in
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#windows-build-posture--found-live-2026-11-26).

An earlier attempt on `qwen2.5-coder:7b` printed tool-call JSON inside its
answer without making calls. Its prose claim that it created and tested files
was not accepted as evidence. The reproducible live spec is
`web/e2e/ru-07-wsl-build-live.spec.ts`; it deliberately retains the unmet
assertion. Local screenshots were visually inspected:
`output/playwright/ru-07-wsl-build.png` (real approval),
`ru-07-wsl-build-progress.png` (running turn) and
`ru-07-wsl-build-last.png`; log `output/ready-wsl-build-live.log`.

## Result — 2026-11-26 MXC containment evaluation

RT-MXC-01 ran the pinned Microsoft MXC SDK 1.1.0 against Raiker's actual
Windows self-test executable. The unsandboxed control could reach every
synthetic canary, the external TCP destination and the host listener. ProcessContainer passed all eleven
observations: relay, copy write, outside-write refusal, explicit grant below
a denied root, protected `.git`, protected `.raiker`, masked read, egress,
host loopback, own loopback and detached descendant reaping. No warnings;
exit code 0. The local raw report is `output/ready-mxc-attack-probe.json`.

The reproduction command, runtime discovery, supported Windows build
and production limits are in the
[MXC evaluation](NATIVE_SANDBOX_MIGRATION.md#windows-mxc-evaluation-2026-11-26).
This is a native containment evaluation, not browser or installer evidence.
It does not enable MXC in Raiker, change the default boundary, or qualify
RU-03's restricted accounts. See
[FIXED-1577](../plans/FIXED_ITEMS.md#fixed-1577--the-mxc-assessment-had-no-current-windows-measurement).

## Result — 2026-11-26 Windows readiness and workflow review

Source run on Windows build 26300.10075, isolated workspaces, Chromium at
1440 × 1000. This is not clean-machine or published-installer qualification.

| Case | Result | Evidence |
|---|---|---|
| RT-POSTURE-01/02 | Passed, including final enforcement refinement (48.6 s) | Ask first → Read-only → Ask first through the real permission routes; missing or failed proof disables the sandbox posture |
| RT-HEALTH-01/03 | Passed (43.5 s) | Model, disk/memory and first-run facts with their fix links |
| RT-FIRSTRUN-01/02 | Passed (7.0 s) | Separate fresh workspace: This machine facts and Read-only applied from Posture |
| RT-WIN-BOUNDARY-01 | WSL2 probe passed | relay, workspace_write, escape_write, masked_read, egress, descendant_reaped, seccomp and windows_interop all enforced |
| RT-WIN-BOUNDARY-02 | Production refused as required | Account status: four isolation gaps; logon denials absent on all four accounts |
| RT-WIN-BOUNDARY-03 | Native regression suite passed outside the tool sandbox | 57 runner unit tests, six protocol vectors and Windows integration suites; diagnostic descendant-ACL attack confirms the known leak |

Artifacts are local under `output/`: `ready-wsl-proof.json`,
`ready-native-windows.log`, `ready-final-live.log` and
`playwright/screenshots/working/ru-07-*.png`, `ru-08-this-machine-card.png`,
`ru-09-*.png`. Screenshots were visually inspected; these local captures are
not installer release evidence. The initial restricted-tool run could not
reach account ACLs or the host's loopback listener; it was superseded by the
unrestricted-tool run.

The review found [FIXED-1575](../plans/FIXED_ITEMS.md#fixed-1575--the-sandbox-posture-trusted-installation-instead-of-enforcement):
installation alone enabled the sandbox posture. The API now supplies native
probe enforcement, and both posture pickers require it. The six current
workflows were retained after [review](../plans/TESTING.md#github-workflow-review--2026-11-26);
two stale GitHub records with deleted YAML files were disabled.

Open: RU-03's native account containment fixes and elevated attack
qualification, RU-05's production MXC adapter, RU-07's real WSL2 Build journey
asking only for `git push`, and RU-09's first useful answer in under ten
minutes on clean Windows and Linux machines. The existing development PC
cannot stand in for the clean-machine requirement. MXC's current
[README](https://github.com/microsoft/mxc) describes an SDK and executor,
not a Raiker adapter. The later isolated
[MXC evaluation](#result--2026-11-26-mxc-containment-evaluation) supplies the
previously missing measurement. Its current telemetry policy also needs
review before adoption. No plan document was deleted:
each still owns requirements or open evidence gates.

> A repeatable procedure + results matrix for exercising the Raiker web app
> against a real model backend. One round was run against **hosted Anthropic
> (Haiku 4.5)**; the same steps apply to every other backend (see the matrix).
> **Never commit an API key.** A test round either enters it through Raiker's
> encrypted Models UI or reads it from the owner's environment for that run;
> credentials never belong in a spec, command, log or screenshot.

> **Captures (2026-11-16).** Screenshots and evidence files are not kept in the
> repository; live runs write them to the git-ignored `output/playwright/`. Paths
> under `docs/plans/screenshots/` and `docs/plans/evidence/` in older results name
> files that were removed on the owner's instruction and are kept as history.

## What this verifies

The full served web stack end to end: `raiker-web` (FastAPI + the built SPA) →
owner session mint → governed read endpoints → a **streamed prompt turn** →
the model provider → the audit event log. It also exercises the two features in
PR #106: the **user-owned fallback sequence** and **prompt caching + normalised
cache-hit metrics**.


## Result — 2026-11-26 (Conversation exports into Memory)

Same host. Spec: `web/e2e/ru-16-conversation-import-live.spec.ts`, **1/1** after
pointing it at Memory → Controls, where the import lives. Captures
`ru-16-chatgpt-conversations.png` and `ru-16-claude-conversations.png` were
inspected; the second showed Memory's *matches words, not meaning* beside
Health's *Search by meaning — Done*, which is FIXED-1573.

| Case | Check | Result |
|---|---|---|
| RT-IMPORT-01 | **Review import** with a ChatGPT `conversations.json` lists *From ChatGPT, “Weekly meal plan” (2026-01-01): I am vegetarian; plan my week of dinners.*; with a Claude one, *From Claude, “Run club” (2026-02-10): I run 10k on Sundays; build me a training plan.*; the import button is offered and nothing is written before it | ✅ |

## Result — 2026-11-26 (Permissions families sweep)

Against the throwaway host of *Health: this machine*. Spec:
`web/e2e/ru-06-permissions-sweep-live.spec.ts`, **2/2** (1440 and 390 pixels).
This runtime lists eight of the ten families; *Money* and *Devices and home*
have no permission here and are not shown, which the spec allows. Sixteen
captures in `output/playwright/screenshots/working/ru-06/` were inspected.

| Case | Check | Result |
|---|---|---|
| RT-PERM-SWEEP-01 | Each listed family opens on its one-line summary and at least one row; every row has a label that is not a capability id; nothing overflows horizontally; no console error — at 1440 and 390 px | ✅ — a touch screen's sticky `:hover` on the family rail was guarded with `@media (hover: hover)` on the way |

## Result — 2026-11-26 (First run: this machine and posture)

A second host on a workspace nothing had touched (`raiker-web --workspace
<fresh> --port 8767 --no-browser`, `RAIKER_LIVE_FIRST_RUN_BASE`). Spec:
`web/e2e/ru-09-first-run-live.spec.ts`, **1/1**. Captures `ru-09-this-machine.png`
and `ru-09-posture.png` were inspected; the status word was then moved beside
each label (CSS only, not recaptured).

| Case | Check | Result |
|---|---|---|
| RT-FIRSTRUN-01 | *What this computer can run* ends with **Set up on this machine**: Command sandbox *Needs setup*, Backups *Recommended*, Search by meaning *Done*, Always-on host *Optional*, each not-done one with **Set up**, and *What is left stays listed on Health.* | ✅ |
| RT-FIRSTRUN-02 | *Here is how I'll work for you.* offers the three postures with **Ask first** checked and **Work in the sandbox** disabled (no sandbox yet); choosing **Read-only** and **Continue** applies it — Permissions then reads *Now: Read-only.* | ✅ |

## Result — 2026-11-26 (Permissions postures)

Same fresh workspace and host as *Health: this machine*. Spec:
`web/e2e/ru-07-postures-live.spec.ts`, **1/1**; it resets to *Ask first* first,
so a rerun does not depend on what an earlier run left. Captures
`ru-07-postures.png` and `ru-07-read-only.png` were inspected.

| Case | Check | Result |
|---|---|---|
| RT-POSTURE-01 | **Permissions → Overview** shows *How much Raiker asks*, *Now: Ask first.*, and **Work in the sandbox** disabled with *Needs the command sandbox set up and enforced first* (no sandbox on a fresh workspace) | ✅ |
| RT-POSTURE-02 | **Read-only** lists *This changes 21 permissions: 21 to “Never”.*; **Apply** sets them one by one and the panel reads *Now: Read-only.*; **Ask first** then restores them (*Now: Ask first.*) | ✅ after two spec fixes (an escaped pattern, and a name match that also hit the sandbox note) |

## Result — 2026-11-25 (Health: this machine)

Against a fresh throwaway workspace on the Windows test PC (`raiker-web
--workspace <scratch> --port 8765 --no-browser`, no model or key). Spec:
`web/e2e/ru-08-health-live.spec.ts`, **1/1** after FIXED-1565; the first runs
failed because *Health, in detail* closed itself after being opened, which is
how that bug was found. The capture `ru-08-this-machine-card.png` was inspected.

| Case | Check | Result |
|---|---|---|
| RT-HEALTH-02 | (2026-11-26, FIXED-1566) Below the machine checks, **Set up by first run** lists Command sandbox, Backups, Search by meaning, Voice, Updates and Always-on host, none *not read*; on the fresh workspace the sandbox reads *needs a fix* with **Open Command sandbox** and Backups *No backup has been made.* with **Open Backups** | ✅ |
| RT-HEALTH-03 | (2026-11-26, FIXED-1574) **Set up by first run** opens with **Model** and **Disk and memory**; on a fresh Linux workspace with no provider, Model reads *needs a fix* with **Open Models**, and Disk and memory reads *check* with the free-storage remedy and **Open This machine** (`web/e2e/ru-08-health-live.spec.ts`) | ✅ |
| RT-HEALTH-01 | Observability → *Health, in detail* opens on **This machine**: *Every mandatory requirement is met.*, then each check (graphics, credential protection, runtimes, installation, operating system, architecture, memory, processor, free storage, network) with its detail and, for anything not `ok`, its fix; the disclosure stays open | ✅ after FIXED-1565 |

## Result — 2026-11-25 (Permissions families, first-run model note, local and cloud Ollama)

Windows 11 test PC (RTX 4080 SUPER 16 GB), a source host
`python -m raiker.api.serve --port 8799` on a fresh workspace with the SPA built
from this round's `main`, driven in the desktop app's built-in browser; a second
fresh host on port 8765 for the Playwright live specs. Ollama 0.40.17 was running
locally with its own signed-in cloud models. Provider keys were not entered by
the agent: the owner enters them through **Add model** (BUG-287/290).

| # | Case | Covers | Result |
|---|---|---|---|
| RT-1125-01 | **Permissions** opens on the ten families; *Commands* lists 7 rows with its line *Run programs, tests and scheduled routines in the command sandbox.*; **Advanced** holds the approval mode, *Not decided here (11)* and *How your permissions apply* | FIXED-1537 | Passed |
| RT-1125-02 | **Add model › On this computer › Ollama**, `GPT oss:20B Cloud` switched on and selected (*Ready · confirmed just now*); a budget question in Chat | — | Blocked by the provider: `provider_quota_exhausted:http_402`, said as *the account has no credit or quota left* |
| RT-1125-03 | First run's **Model** step, **Other options**: *For sums, tables and code, choose a larger model…* sits under the recommendation, above the providers | FIXED-1538 | Passed (after moving it above the list) |
| RT-1125-04 | Local `qwen3.5:9b` chosen in first run; a one-line Chat turn; **Stop safely** | FIXED-1547 | Found: Ollama loaded 262,144 tokens of context, 8 % on the CPU, still writing after 2 min; Stop ended the turn at the next boundary with *Stopped at your request…* and **Continue from last step** |
| RT-1125-05 | `removal-review-permissions-2026-09-14-live.spec.ts` and `round-2026-09-15-typed-and-authority-live.spec.ts` on a fresh host | FIXED-1537, FIXED-1528 drift | Passed, 10 of 10 after the specs moved to *Commands* and checked the Build acknowledgement |
| RT-1125-06 | `round-2026-09-04-priority-live.spec.ts` | — | 2 of 3 passed; the OTLP case needs a collector on `127.0.0.1:4318` ([open](../plans/TO_BE_FIXED.md#2026-11-25-round--found-not-fixed)) |
| RT-1125-08 | Local `gemma3:1b` switched on in **Select models…**, chosen for the turn; *Rahul's dentist is Dr. Okafor* | FIXED-1539, FIXED-1548 | Passed: the answer carried *Remember: “Rahul's dentist is Dr. Okafor”* with **Keep** → *Kept. Open Memory*. Found: the model's invented *Dr. Okafor is known for … attention to detail* was offered too; **Not this** removed it, and since FIXED-1548 only the owner's words are offered |
| RT-1125-09 | `round-2026-09-04-priority-live.spec.ts` on a fresh host on port 8765, with the spec's stand-in collector | FIXED-1551, FIXED-1555 | Passed: *Local collector: 5 event(s) delivered.* and the stand-in received them; the heading gap was fixed from this capture. The MCP case still fails on the home-folder interpreter (`mcp_command_not_found`, known) |
| RT-1125-10 | `raiker doctor` on the Windows test PC | FIXED-1552 | Passed: ten lines, *Ready: every mandatory requirement is met.*, exit 0 |
| RT-1125-11 | `ru-21-project-folder-live.spec.ts`: **Create project** on a host started with `RAIKER_PROJECTS_HOME` in the round's scratch folder | FIXED-1559 | Passed: the card reads *attached folder* with the folder `Pricing …` made under `Raiker Projects`; the hint's gap above the tabs was fixed from the capture |
| RT-1125-12 | Raiker's Ollama provider streaming *Say hello in three words.* to local `qwen3.5:9b`, then Ollama's `/api/ps` | FIXED-1556 | Passed: loaded at 8,192 tokens, 100 % on the GPU, 4.7 s (RT-1125-04 had 262,144 tokens, 8 % on the CPU, minutes). With a 200- or 2,000-token answer budget the model spent it all thinking and wrote no answer (`finish: length`), which Raiker reports as *ran out of output tokens* |
| RT-1125-13 | `round-2026-09-04-priority-live.spec.ts`, MCP case, after FIXED-1557 | FIXED-1557 | Not passed on this PC, for another reason: *Could not test “echo” (HTTP 403, native_sandbox_required)*: the Windows sandbox account is not set up here (one owner UAC prompt, RU-03). The interpreter is `C:\Python313`, outside the home folder |
| RT-1125-14 | Windows test PC: **Settings › command sandbox** set to WSL2, then the governed relay runs an approved `shell` call (`echo relayed`) | — | Passed after installing the Linux runner built in WSL Ubuntu (`x86_64-unknown-linux-musl`, SHA-256 `44b0c7a0…`, identical to the runner already in the `RaikerSandbox` distribution): Raiker's probe reads *available*, every observation enforced (relay, workspace and escape write, masked read, egress, seccomp, descendant reaping, Windows interop); the approval reads *executed*. Programs (MCP stdio servers, hooks) still refuse: they run Windows interpreters and only the restricted-account boundary can hold those, which stays off by design until its four isolation gaps are closed |
| RT-1125-15 | `round-2026-09-04-priority-live.spec.ts`, MCP case, with WSL2 chosen and the distribution's `python3` 3.12 and `node` 18 installed | FIXED-1560 | Passed: the generated echo server ran in the `RaikerSandbox` distribution under Bubblewrap and the card listed what each of its tools takes |
| RT-1125-16 | `mcp-host-server-live.spec.ts`: **Add a server on this computer** with `python` and a local server script, then **Test**, on the Windows test PC with the account sandbox still off | FIXED-1561 | Passed: *connected · 1 tool(s)*, the server reported *Runs as 1niki* (it runs as the owner), and its tool waits for acceptance. Found on the way: the built environment had no `USERNAME`, so `getpass` failed and the handshake read `mcp_list_tools_failed`; owner servers now get the host variables. An `npx -y @playwright/mcp` run was not attempted: the round does not download and run packages |
| RT-1125-07 | Mocked end-to-end suite (`npm run test:e2e:mocked`) after each UI change | all | Passed, 28 of 28 |

Not re-run live this round: the command grant on an approval card (FIXED-1540),
which needs a model that calls tools; it is covered by component tests.

## Result — 2026-11-16 (Regular-use journeys on Linux)

Raiker used the way its owner uses it: ordinary requests, the product's own
screens, no marker words (the prompt rules are in
[TESTING.md § Regular-use journeys](../plans/TESTING.md#regular-use-journeys)).
An Ubuntu VM (Python 3.14 system, no `python` or `pytest` installed), a source
host `raiker-web --port 8765` on a workspace reset with
`scripts/reset_live_workspace.py`, the sandbox runner from the repository's own
Desktop package build (run 43661795988, `wsl-linux-runner`, digest recorded
beside it). The probe measured **every observation enforced** under
Bubblewrap (relay, workspace write, escape write, masked read, egress, seccomp,
descendant reaping). Anthropic Haiku 4.5 was connected through **Add model**
with its workspace ID; keys came from the round's environment and were never
written to a spec, log or capture. Spec: `web/e2e/regular-use-live.spec.ts`.

**Final run: 5 of 5 passed on a fresh workspace, in one run (3.7 min).** Earlier
runs that found the defects below are part of the record.

| # | Journey | Result | What the owner saw |
|---|---|---|---|
| RU-J1 | First run: Anthropic through Add model; a four-day Kyoto plan | Passed | Day 1–4, costs in yen, what to book; the model researched the web first |
| RU-J2 | The latest Python release and what affects a Django app, with the official notes | Passed | A Python 3.x release and python.org links |
| RU-J3 | A household-budget CSV in Chat | Passed | The two largest rises named; the turn completes. The model's figures varied by run (once +£90 for +£120) — recorded as the model's arithmetic |
| RU-J4 | Build: create `pricing.py` and its tests, run them; change the rule; run again | Passed | After *Set up for Build* (with its command acknowledgement), each change accepted; `python` → told it is not installed → `python3` → *All 3 tests passed* in the sandbox |
| RU-J5 | *Remember … Dr. Okafor, usually on Thursdays*, then a new chat | Passed | The card said Memory store was off and named it; after turning it on and asking again, both memories stored; the new chat answered Dr. Okafor on Thursdays |

**Found during the runs, fixed.** A complete answer read *Not done* after a
read the model recovered from (FIXED-1527); an attached document sent the model
looking for a file (FIXED-1526); *Set up for Build* did not include commands, so
Build could never run tests (FIXED-1528); the receipt read *1 repository read
read* (FIXED-1529); a missing `python` read as a sandbox limitation (FIXED-1530);
allowing a memory with Memory store off saved nothing behind an unreadable
sentence (FIXED-1531); Web was auto-paused mid-turn as a "tool substitution"
(FIXED-1532); `run_command` was offered without the grant it needs
(FIXED-1533); every research turn raised a Web "security anomaly" notice
(FIXED-1534).

**Found, not fixed.** A project with no folder builds in Raiker's data folder,
so **Apply to project** is blocked; Build's outcome reads *Not verified* when
the model runs the tests with a different command than the declared check; a
question was proposed as a project memory; `run_command`'s grant has no screen;
small models misread tables — all in
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-11-16-regular-use--found-not-fixed).

**Captures.** `output/playwright/regular-use/` — `j1-trip-plan`,
`j2-web-answer`, `j3-budget`, `j4-set-up-for-build`, `j4a-first-build`,
`j4b-rule-changed`, `j5a-memory-store-off`, `j5a-remember`, `j5b-recalled`.

## Result — 2026-11-19 (Personas, local Ollama, search by meaning and native decks)

A Linux workspace served by `raiker-web --port 8765` (`scripts/reset_live_workspace.py`
at the start of the round, then restarted without a reset after each backend
change, with `RAIKER_HOOK_EGRESS_ALLOWLIST=127.0.0.1:*` for the hook case),
built from this round's SPA and backend, driven by Playwright on Chromium at
1440×1000. Anthropic was connected through **Add model** with an
identity-linked key and its workspace ID; OpenAI and OpenRouter keys were
typed into **Add model** in RT-1119-10. Ollama ran locally with
`nomic-embed-text` and `qwen2.5:0.5b` (Ollama Cloud models need the owner's
own Ollama sign-in and were not run). Keys were read from the round's
environment and never written to a spec, log or capture.
Spec: `web/e2e/fixed-1515-round-live.spec.ts`. Result: **10 of 10 passed**
(after the fixes below; each case re-run after its fix).

| # | Scenario | Verification | Result |
|---|---|---|---|
| RT-1119-01 | A persona added in **Settings › Personalisation › Personas** is offered first under `@`, sent as a chip; the Haiku 4.5 answer follows it and reads *Raiker as @Name*; after an edit, the older answer says *ran with an earlier version* | FIXED-1515 | Passed |
| RT-1119-02 | A persona that keeps only Memory: a request to search the web makes at most one tool lookup, no web tool runs, the answer says it could not, and the receipt reads Haiku 4.5 | FIXED-1515, FIXED-1521, FIXED-1522 | Passed |
| RT-1119-03 | **Models › On this computer › Ollama**, `qwen2.5:0.5b` switched on; a Chat turn on it answers *LOCAL_OK* | — | Passed |
| RT-1119-04 | **Provider embeddings** turned on and Always allow, Memory's index built with `nomic-embed-text`; Work › Threads, *Japan holiday*, **Search message text** finds the *Kyoto flights* chats, *Related by meaning* | FIXED-1494, FIXED-1523, FIXED-1524 | Passed |
| RT-1119-05 | **Search the Library** for *Japan holiday* finds *Poster for the Kyoto cherry blossom trip*, *Related by meaning* | FIXED-1507, FIXED-1525 | Passed |
| RT-1119-06 | **Export › Slides (PowerPoint)** of a design with a rounded rectangle, an ellipse and text: the deck holds no flattened frame picture | FIXED-1516 | Passed |
| RT-1119-07 | A vector PDF of *Ζωή Привет Łódź* records `text_encoding: unicode`, 0 characters replaced | FIXED-1517 | Passed |
| RT-1119-08 | A brand guide PDF with two captioned swatches and no colour words: *Read 2 values*, `deep-sea=#1144aa`, `coral=#ff7042` | FIXED-1518 | Passed |
| RT-1119-09 | Design › Documents **Create** with the request refused at the network: *The design was not created. Nothing was changed. Raiker did not answer…*, never *That change was refused.* | FIXED-1519 | Passed |
| RT-1119-10 | OpenAI and OpenRouter connect through **Add model**; a GPT-4o mini turn answers | — | Passed |

**Older specs rewritten and re-run this round.** `round-2026-09-15-typed-and-authority`
8/8; `round-2026-09-04-priority` 3/4 (the MCP case needs an interpreter outside the
home folder, see TO_BE_FIXED); `memory-restart-provider-composer` 3/3;
`gcr-provider-validation-and-workspace` 3 passed, 1 skipped (the identity-linked
refusal cannot arise on a connection saved with its workspace).

**Found during the run, fixed.** Picking the Default model was replaced a second
later by the surface's remembered model, so persona turns ran on GPT-4o mini
(FIXED-1522); `tool_search` offered tools a persona withholds and the model
looked one up dozens of times (FIXED-1521); Personalisation said it never
changes Raiker's instructions, beside the new Personas card (FIXED-1523);
Threads said *5 conversations mention* for matches found only by meaning
(FIXED-1524); a short Library title related by meaning scored 0.586 against a
fixed 0.6 (FIXED-1525).

**Found, not fixed.** See
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-11-19-round--found-not-fixed).

**Captures.** `output/playwright/2026-11-19-round/` — `01-personas-settings`,
`01b-persona-chip`, `01c-raiker-as-persona`, `01d-earlier-version`,
`02-ceiling-turn`, `03-ollama-row`, `03-ollama-answers`, `04-threads-by-meaning`,
`05-library-by-meaning`, `06-native-deck-export`, `07-unicode-design`,
`08-brand-guide-swatches`, `09-design-failure-copy`, `10-providers`,
`10b-openai-answers`, plus the rewritten specs' `memory-permission-after-restart`,
`models-after-restart`, `composer-large-paste-attachment` and `memory-write-found`.

## Result — 2026-11-18 (Library search, editable slides and brand guides)

A Linux workspace served by `raiker-web --port 8765` (`scripts/reset_live_workspace.py`
at the start of the round), built from this round's SPA and backend, driven by
Playwright on Chromium at 1440×1000. Anthropic was connected through **Add
model** with an identity-linked key and its workspace ID typed into the UI;
OpenAI and OpenRouter keys were typed into **Add model** in RT-1118-09. Keys were
read from the round's environment and never written to a spec, log or capture.
Ollama was not tested: this sandbox's network refuses `ollama.com`, so no
embedding model was reachable and search by meaning was not qualified live.
Spec: `web/e2e/fixed-1503-round-live.spec.ts`. Result: **9 of 9 passed**
(RT-1118-01 to -06 on the first full run; RT-1118-07's two spec selectors were
corrected and RT-1118-07 to -09 re-run; RT-1118-06 re-run after FIXED-1514).

| # | Scenario | Verification | Result |
|---|---|---|---|
| RT-1118-01 | Anthropic connects with its workspace through **Add model**; a Haiku 4.5 Chat turn answers *ROUND_1118_OK* on its first attempt | — | Passed |
| RT-1118-02 | Design › Documents, a design with a text layer, **Export** chosen: all six inspector tabs are visible inside the inspector | FIXED-1505 | Passed |
| RT-1118-03 | **Export › Slides (PowerPoint), all frames** lists the export and the download is a `presentationml` file; a generated deck opened in LibreOffice shows its words as text boxes over the picture | FIXED-1511 | Passed |
| RT-1118-04 | **System › Import from a tokens file or a brand guide** with a PDF: *Read 3 values*, `ocean-blue=#1144aa`, `sunset=#ff7043`, `heading=Playfair Display` | FIXED-1512 | Passed |
| RT-1118-05 | **Search the Library** finds the design by a word of its title; *zebra quantum* reads *Nothing in the Library matches “zebra quantum”.* | FIXED-1507 | Passed |
| RT-1118-06 | `#/sessions?session=…` opens the record in Work › Threads with **← All threads**; Diagnostics has no Sessions tab; `#/observe?tab=sessions` lands on Threads | FIXED-1509, FIXED-1514 | Passed |
| RT-1118-07 | A project with a conversation: **Evidence** lists its **Activity** | FIXED-1510 | Passed |
| RT-1118-08 | A real turn whose request names *diff files* records `tools_preselected` | FIXED-1508 | Passed |
| RT-1118-09 | OpenAI and OpenRouter connect through **Add model**; a GPT-4o mini turn answers | — | Passed |

**Found during the run, fixed.** The record in Threads drew a second copy of
the conversation list above it and read *1 turns* (FIXED-1514).

**Found, not fixed.** None in the scenarios above; the open items are in
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-11-18-round--found-not-fixed).

**Captures.** `output/playwright/2026-11-18-round/` — `01-anthropic-connected`,
`01b-chat-answers`, `02-design-inspector-tabs`, `03-design-deck-export`,
`03b-deck-in-libreoffice`, `04-brand-guide-import`, `05-library-search`,
`05b-library-search-none`, `06-session-record-in-threads`, `07-project-activity`,
`08-preselected-turn`, `09-providers`, `09b-openai-answers`.

## Result — 2026-11-17 (First turn, memories in Context and Word export)

A Linux workspace served by `raiker-web --port 8765` (`scripts/reset_live_workspace.py`
at the start of the round), built from this round's SPA and backend. Anthropic
was connected through **Add model** with an identity-linked key and its
workspace ID typed into the UI (RT-1114-01, **passed on its first attempt**);
OpenAI and OpenRouter keys were typed into **Add model** in RT-1117-07. Keys
were read from the round's environment and never written to a spec, log or
capture. Ollama was not tested: this sandbox's network refuses `ollama.com`.
Spec: `web/e2e/fixed-1487-round-live.spec.ts`. Result: **7 of 7 passed** (one
full run; RT-1117-02, -03 and -04 re-run after the polish below).

| # | Scenario | Verification | Result |
|---|---|---|---|
| RT-1117-01 | Choosing Haiku 4.5 (which invalidates readiness) and sending at once: the turn answers *FIRST_TRY_OK*, never *must be checked again* | FIXED-1487 | Passed |
| RT-1117-02 | A memory imported through Memory; a real Haiku 4.5 turn answers from it; **Context › Memories** lists it once with **Open Memory** | FIXED-1491, FIXED-1502 | Passed |
| RT-1117-03 | A design with a text layer; **Export › Document (Word), all frames** lists the export and the download is a `wordprocessingml` file | FIXED-1493, FIXED-1501 | Passed |
| RT-1117-04 | Designs list answers HTTP 500: the message says what failed, what it affected and **Try again**; **Create** waits; Try again clears it | FIXED-1490, FIXED-1500 | Passed |
| RT-1117-05 | Settings › Account: **Display name** says *Shown as … until you choose one* | FIXED-1499 | Passed |
| RT-1117-06 | Work › Threads finds a chat by words; a task run in the background from Chat finishes and offers **Recovery** for its own conversation, which opens Recovery filtered | FIXED-1494 (words half), FIXED-1498 | Passed |
| RT-1117-07 | OpenAI and OpenRouter connect through **Add model**, are ready, and a GPT-4o mini Chat turn answers | — | Passed |

Also run live this round: `release-readiness-2026-09-13` and
`removal-review-permissions-2026-09-14`, rewritten for the rail (FIXED-1489),
**10 of 10 passed**. The five specs FIXED-1482 moved to the rail helpers were
re-run for the first time: 8 passed, 7 failed, 10 did not run — every
Permissions step passed; the failures are older layout and fixture drift listed
in [TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-11-17-round--found-not-fixed).

**Found during the run, fixed.** The Context panel named a memory's scope
*account* (FIXED-1502); the export format picker cut off *(Word)* (FIXED-1501);
a failed Designs read left an empty size picker and **Create** enabled
(FIXED-1500); the Display name field gave no hint of the name in use
(FIXED-1499).

**Found, not fixed.** Design's inspector tab strip scrolls *Inspect* out of
sight when Export is chosen; thread search by meaning could not be qualified
without a reachable embedding model. See
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-11-17-round--found-not-fixed).

**Captures.** `output/playwright/2026-11-17-round/` — `01-first-turn-answers`,
`02-context-memories`, `03-design-word-export`, `04-designs-read-failed`,
`05-account-display-name`, `06-threads-search`, `06b-task-recovery-link`,
`07-openai-answers`. Inspected at original resolution; no key, token or
workspace ID is visible.

## Result — 2026-11-16 (RAIKER.md, refusals and the leave guard)

A Linux workspace served by `raiker-web --port 8765` on a fresh workspace
(`scripts/reset_live_workspace.py`), built from this round's SPA and backend.
Anthropic was connected through **Add model** with an identity-linked key and
its workspace ID typed into the UI from the round's environment (RT-1114-01,
passed on its second attempt; see *Found*). This session's environment was
moved to one that allows `api.openai.com` and `openrouter.ai`, and **RT-1115-08
now passes**: OpenAI and OpenRouter keys typed into **Add model** connect and
pass **Test** (blocked by the network last round). No key, token or workspace
ID appears in a spec, log or capture. Spec:
`web/e2e/fixed-1472-raiker-md-round-live.spec.ts`. Result: **5 of 5 passed**
(RT-1116-01 and RT-1116-03 re-run after the polish below).

| # | Scenario | Verification | Result |
|---|---|---|---|
| RT-1116-01 | A project's RAIKER.md: **Use RAIKER.md in Build** approves nothing; a nested `docs/RAIKER.md` is never shown; **Review and use** → *In use*; a real Haiku 4.5 Build turn ends with the file's marker word; the file changes on disk and the next Build turn reads **Not sent** with **Review RAIKER.md**, the context inspector names the changed file, and **Approve this revision** returns it to *In use* | FIXED-1472, FIXED-1474, FIXED-1475 | Passed |
| RT-1116-02 | Settings › Personalisation › Global RAIKER.md: **Create starter file** shows the account's path, then **Review and use** → *In use* | FIXED-1473 | Passed |
| RT-1116-03 | With *Private local* active, a Haiku 4.5 Chat turn reads **Not sent** · *…does not allow Anthropic (hosted)…* with **Open Settings**, and no *The turn failed before it finished* | FIXED-1475, FIXED-1476 | Passed |
| RT-1116-04 | An unsaved Settings edit: leaving asks **Leave Settings without saving?** in Raiker's dialog; Cancel stays, **Leave without saving** goes; no native dialog fires | FIXED-1479 | Passed |
| RT-1116-05 | A project's overview counts settle; none is left on *Loading … count…* | FIXED-1478 | Passed |
| RT-1115-08 | OpenAI and OpenRouter connect through **Add model** and are ready | — | Passed (was blocked by the network) |

**Found during the run, fixed.** The first RT-1116-01 run ended its Build turn
with *The connection to Raiker ended before this turn produced anything*: the new
`instruction_files_loaded` event was not in the event catalogue, so the stream
raised (now catalogued, with a regression test). The captures then showed
**Not sent** · *Not sent: …* written twice and a **Show text** toggle beside
text already shown; both were removed before the final runs.

**Found, not fixed.** The first Chat turn straight after connecting Anthropic
read *This model connection must be checked again* (a readiness row invalidated
by the connection save was read before the check that followed it landed); the
same turn sent again answered. In a container whose command sandbox cannot be
confirmed, Build's **Run** is disabled and the spec switches to **Plan**. See
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-11-16-round--found-not-fixed).

**Captures.** `output/playwright/2026-11-16-round/` — `01-raiker-md-needs-review`,
`01b-raiker-md-in-use`, `01c-build-followed-raiker-md`, `01d-changed-file-not-sent`,
`02-global-raiker-md-starter`, `02b-global-raiker-md-in-use`,
`03-chat-refusal-not-sent`, `04-leave-settings-dialog`,
`05-project-counts-settled`. Inspected at original resolution; no key, token or
workspace ID is visible.
## Result — 2026-11-15 (Desktop window: first-run Model step and Design composer)

The Linux desktop shell (`desktop/`, Electron 44 under `xvfb-run`) against a
fresh `raiker-web --port 8765` workspace, built from this change's SPA. The
OpenAI, Anthropic and OpenRouter connections and model lists, the model
selection and its readiness check were answered inside the window
(`page.route`), so no key was used and nothing was charged; first-run setup
itself was saved by the real host. Spec:
`desktop/e2e/setup-model-step-live.spec.ts`. Result: **2 of 2 passed**.

| # | Scenario | Verification | Result |
|---|---|---|---|
| DESK-1115-01 | Model step with three connected providers: *Choose a default model to continue to Privacy* and a disabled **Continue**, no **Decide later**; after choosing Haiku 4.5, **Continue** is enabled, opens Privacy, and the host's setup reads back `stage: privacy`, `anthropic-hosted`, `claude-haiku-4-5-20251001` | FIXED-1470 | Passed |
| DESK-1115-02 | Design composer: one image model is plain text (no combobox); with two, the focused select draws no outline and the pill draws one | FIXED-1471 | Passed |

**Captures** (run directory, not committed): `setup-model-1-before-choice`,
`setup-model-2-after-choice`, `setup-model-3-privacy`,
`design-composer-1-single-model`, `design-composer-2-one-ring`. Inspected at
original resolution.

## Result — 2026-11-15 (Workspace key, execution profiles, remote access and budgets)

A Linux workspace served by `raiker-web --port 8765` on a fresh workspace
(`scripts/reset_live_workspace.py`), built from this round's SPA and backend.
Anthropic was connected through **Add model** with an identity-linked key and
its workspace ID typed into the UI from the round's environment (RT-1114-01
passed on its second attempt; the first stopped at the setup sheet). OpenAI and
OpenRouter keys were typed into **Add model** too; this session's network
refuses both providers' hosts, so they could not be checked (RT-1115-08,
blocked by the environment). No key, token or workspace ID appears in a spec,
log or capture. Spec: `web/e2e/fixed-1446-1468-round-live.spec.ts`. Result:
**8 of 8 passed**, RT-1115-08 blocked. The host was restarted on the same
workspace after RT-1115-02 and opened on the rotated key.

| # | Scenario | Verification | Result |
|---|---|---|---|
| RT-1115-01 | Settings › Security: every card's values start within 1 px of each other; the workspace key sits under *Encryption and the vault* | FIXED-1448, FIXED-1453 | Passed |
| RT-1115-02 | **Rotate** with the password: *Rotated and verified*, a new fingerprint, *1 sealed secret was re-sealed*, the old key kept for 1 backup, and Backups marks that backup *Made with a retired key* | FIXED-1452, FIXED-1453 | Passed |
| RT-1115-03 | With *Private local* active, a Haiku 4.5 Chat turn is not sent and names the profile; with *Cloud-first* active the same kind of turn answers | FIXED-1455 | Passed |
| RT-1115-04 | A real Haiku 4.5 Build turn offers **Make this a goal**; the Goals form opens *Filled in from “Build · …”* | FIXED-1456 | Passed |
| RT-1115-05 | **Attach a folder** asks in Raiker's own dialog (**Attach** disabled until a path is typed); no native dialog fires | FIXED-1468 | Passed |
| RT-1115-06 | Diagnostics lists *Recall is matching words only* with **Open Permissions** | FIXED-1463 | Passed |
| RT-1115-07 | Tasks' counts share the toolbar; Settings › Notifications at 1280×800 is ≤ 1,200 px with the categories in columns | FIXED-1458, FIXED-1460 | Passed |
| RT-1115-08 | OpenAI and OpenRouter connect and pass **Test** | — | Blocked (sandbox network refuses both hosts) |
| RT-1115-09 | After a real Haiku 4.5 Build turn in a project with a long name, every left-hand composer control and **Send** share one row (owner-reported) | FIXED-1469 | Passed |

**Also run live.** `all-pages-live` *size budgets (QUI-G01)*, now a failing
check: 0 of 78 measurements over budget (the first run this round found Tasks
at 909 px and, after the Workspace key card was added, Security at 1,251 px;
both fixed). `bug-239-unset-gate-honesty-live` 1/1 and
`round-2026-10-02-memory-live` *by goal* on the rewritten Permissions steps.

**Found during the run.** Tasks' composer dock was sized to the full content
height under Work's tab strip (FIXED-1460). Recorded, not fixed: a refused Chat
turn's header reads as a failure, and a project overview briefly showed
*Loading … count…* (see [TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-11-15-round--found-not-fixed)).

**Captures.** `output/playwright/2026-11-15-round/` — `01-security-aligned`,
`02-key-rotated`, `02b-backup-retired-key`, `03-profile-refused`,
`03b-cloud-first-answers`, `04-build-goal-action`, `04b-goal-form`,
`05-attach-dialog`, `06-diagnostics-indexing`, `07-tasks-toolbar`,
`07b-notifications`, `09-build-composer-one-row`. Inspected at original resolution; no key, token or
workspace ID is visible.

## Result — 2026-11-14 (Third round: permissions harness, web reads and work lists)

A Linux workspace served by `raiker-web --port 8765` at 1440×1000 (1440×900
for the size report), built from this round's SPA. Anthropic was connected
through **Add model** with an identity-linked key and its workspace ID typed
into the UI from the round's environment (`RAIKER_LIVE_ANTHROPIC_KEY`,
`RAIKER_LIVE_ANTHROPIC_WORKSPACE`; RT-1114-01 passed first). Neither appears
in a spec, log or capture. Spec: `web/e2e/fixed-1426-1442-round-live.spec.ts`.
Result: **8 of 8 passed**.

| # | Scenario | Verification | Result |
|---|---|---|---|
| RT-1114C-01 | Settings › General's card has the shared 1 px edge and radius; no section redefines it | FIXED-1443 | Passed |
| RT-1114C-02 | Settings › Advanced › Memory engine names the background indexer's last pass (*Waiting … Open Permissions*) | FIXED-1426 | Passed |
| RT-1114C-03 | Work › Projects: one column of rows, each ≥ 64 px, actions in the right half | FIXED-1431 | Passed |
| RT-1114C-04 | Memory › Controls at 1440×900: the two lists share a top edge | FIXED-1433 | Passed |
| RT-1114C-05 | Work › Threads: a rename is on screen within 2 s and stays after the index re-read | FIXED-1432 | Passed |
| RT-1114C-06 | A real Haiku 4.5 Build turn, started from a project row's **Start in Build**: page-text answer and one quiet line *Haiku 4.5 · ≈ $0.0130 · Evidence* | FIXED-1438 | Passed |
| RT-1114C-07 | A reopened conversation, and the same after a reload, shows no *Loading conversation…* once its transcript is on screen | FIXED-1427 | Passed |
| RT-1114C-08 | The Stop dialog names the tasks it would reach, or says nothing runs | FIXED-1428 | Passed |

**Older specs re-run on the same workspace (Haiku already kept).**
`web-access-turn-control-live`: the provider connects through the UI and a
real turn answers; a web read is withheld with its reason once *Web fetch* is
off; once on and allowed, the agent quotes PyPI's httpx summary; the owner
steers a running turn; **Stop safely** ends a running tool turn as *Stopped at
your request*. The allowlist case is refused here for a different reason: this
sandbox's proxy refuses DNS-over-HTTPS, so `example.com` is refused as
unverified (an environment limit recorded in TO_BE_FIXED).
`model-connection-anthropic-live` LC-04 disconnected Anthropic through the
in-app confirm; RT-1114-01 reconnected it.

**Found and fixed during the run.** The first web-access run reproduced the
2026-11-07 setup failure: the shared helper re-entered the identity-linked key
without its workspace ID, so the model dialog listed nothing
(FIXED-1444). The first successful read of PyPI returned only *Skip to main
content* with 430 hidden elements: a hidden void element opened a hidden
region nothing closed (FIXED-1442).

**Size report.** `all-pages-live.spec.ts` *size budgets*: Memory › Controls
and Tasks now fit; Observe › Activity and Settings › Notifications and
Advanced (1280×800) remain over.

**Captures.** `output/playwright/2026-11-14c-round/` — `01-settings-card`,
`02-memory-engine-background`, `03-projects-rows`, `04-memory-controls`,
`05-thread-renamed`, `06-build-meta-line`, `07-reopened`, `08-stop-dialog`.
Inspected at original resolution; no key, token or workspace ID is visible.

## Result — 2026-11-14 (Second round: models, context, answers, Tasks, voice, embeddings)

A Linux workspace served by `raiker-web --port 8765` at 1440×1000, built from
this round's SPA. Anthropic was connected through **Add model** with an
identity-linked key and its workspace ID typed into the UI from the round's
environment (`RAIKER_LIVE_ANTHROPIC_KEY`, `RAIKER_LIVE_ANTHROPIC_WORKSPACE`;
RT-1114-01); neither appears in the spec, logs or captures. The Balanced voice
profile was installed through Settings › Voice. Spec:
`web/e2e/fixed-1414-1425-round-live.spec.ts`. Result: **7 of 7 passed**.

| # | Scenario | Verification | Result |
|---|---|---|---|
| RT-1114B-01 | Haiku chosen in Build's composer on a workspace with no global default becomes the default: Models names Haiku 4.5 in its header and Tasks has no "No model is chosen" | FIXED-1414 | Passed |
| RT-1114B-02 | Tasks: the summary and board come first, the composer is docked below them, the templates sit directly above the composer | FIXED-1421 | Passed |
| RT-1114B-03 | Goals has the shared toolbar and no `Goals` heading, one New goal while empty; Approvals' filters and Refresh share a centre line | FIXED-1417, FIXED-1418 | Passed |
| RT-1114B-04 | Threads: Evidence is a padded action in the row's right half | FIXED-1420 | Passed |
| RT-1114B-05 | A real Haiku answer: transparent background, one meta line naming the model, no "nothing recalled" or "nothing else left this computer", context figure above 0% | FIXED-1422, FIXED-1423 | Passed |
| RT-1114B-06 | After a reload `main#main` has no outline; Build's Terminal facts are one column | FIXED-1416, FIXED-1419 | Passed |
| RT-1114B-07 | Settings › Voice: **▶ Preview** returns `audio/wav` from Kokoro; **Test** reports it spoke | FIXED-1424 | Passed |

**Found and fixed during the run.** Before the fix, the same Haiku
conversation read **0% context** with about 10,000 prompt tokens in play (all
but a few hundred were cache reads), and Models read *No default model is
chosen* beside *Chat default*. Install reported success while Test and Preview
failed with `voice_kokoro_runtime_missing`; the second Install added the
runtime. Three first-draft assertions matched the wrong element (two `.summary`
and two `.posture` classes on the page) and were narrowed before the passing
run.

**Not qualified here.** This sandbox refuses `huggingface.co` and
`ollama.com`: the Whisper model and `nomic-embed-text` could not be fetched, so
a spoken round trip and a background indexing pass on a real model remain open
in [TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#voice--listening-on-linux-and-macos-not-yet-qualified).

**Captures.** `output/playwright/2026-11-14b-round/` — `01-models-header`,
`02-tasks-docked-composer`, `03-goals`, `03-approvals`, `04-threads`,
`05-chat-answer`, `06-build-terminal`, `07-voice`. Inspected at original
resolution; no key, token or workspace ID is visible.

## Result — 2026-11-14 (Surface sweep: every page, sub-page and pop-up)

The owner pointed out that the first 2026-11-14 review had missed many pages
and every pop-up: it read 39 top-level captures of an empty workspace and
opened nothing. `web/e2e/surface-sweep-live.spec.ts` now opens **96 pop-up
surfaces** through the real UI (dialogs, menus, popovers, drawers, sheets and
disclosures across the shell, Chat, Build, Design, Work, Models, Memory,
Connections, Permissions, Approvals, Diagnostics and Settings) and captures
**56 pages and sub-pages** full-length, in light and dark at 1440 px and light
at 390 px, on the populated workspace of the earlier live round. Each surface
starts from a fresh document, and anything it could not open is listed in
`opened.json` with the reason.

**Coverage.** 90 of 96 pop-ups opened in each configuration. The six not
opened are not offered in this workspace's state: Build's file browser (no
repository), task history (no open task), Create project (disabled until
named), Choose a model (a default exists), the Knowledge Map's add-source
control (Memory store off) and the vault setup (already set).

**Found and fixed.** Eighteen irregularities,
[FIXED-1396](../plans/FIXED_ITEMS.md#fixed-1396--the-content-area-drew-a-focus-frame-after-navigation)
to [FIXED-1413](../plans/FIXED_ITEMS.md#fixed-1413--on-a-phone-builds-mode-menu-ran-off-screen-and-settings-opened-on-its-navigation):
the focus frame round the content area, stretched badges and buttons, menu
entries drawn as boxes, three close glyphs, five empty-state shapes, Design's
detached composer controls, the clipped Models **Cancel**, mis-sized card
titles, the false *Checking this model* note, and two phone layouts. Each was
re-captured after its fix. Items found but not changed are listed in
[TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#quiet-ui-consistency--what-the-2026-11-14-sweeps-did-not-change).

**Captures.** `output/playwright/surfaces/{light-1440,dark-1440,light-390}/`
(pop-ups at the top level, pages under `pages/`), not committed.

## Result — 2026-11-14 (Tasks composer, ChatGPT sign-in and page consistency)

A fresh Linux workspace served by `raiker-web --port 8765` at 1440×1000, built
from this round's SPA, with `RAIKER_CODEX_PATH` pointing at a real codex-cli
0.169 that is not on `PATH`. Anthropic was connected through **Add model** with
an identity-linked key and its workspace ID, both typed into the UI from the
round's environment (`RAIKER_LIVE_ANTHROPIC_KEY`,
`RAIKER_LIVE_ANTHROPIC_WORKSPACE`); neither appears in the spec, logs or
captures. Spec: `web/e2e/fixed-1389-1393-tasks-chatgpt-live.spec.ts`.
Result: **4 of 4 specs, 7 of 7 scenarios passed**.

| # | Scenario | Verification | Result |
|---|---|---|---|
| RT-1114-01 | Anthropic connects with key + workspace ID; Haiku 4.5 is Ready; Chat returns `RAIKER_ROUND_OK` in Raiker's own message | Real provider round trip | Passed |
| RT-1114-02 | Tasks composer: no timing or template groups inside the card, one schedule control on the same row as **Create task**, templates under the card | FIXED-1389 | Passed |
| RT-1114-03 | The schedule popover offers *When* and *How it runs*; **At a time** opens the start-time details | FIXED-1389 | Passed |
| RT-1114-04 | A one-pass task created from the new composer is filed on the board and finishes with `READY` | FIXED-1389, real model | Passed |
| RT-1114-05 | **Sign in with a code** reaches the real Codex App Server; on this host it names the unreachable sign-in service | FIXED-1390, FIXED-1392 | Passed (see note) |
| RT-1114-06 | **Sign in with ChatGPT** hands the owner a real `auth.openai.com/oauth/authorize` page, **Open sign-in again** and **Cancel** | FIXED-1390 | Passed |
| RT-1114-07 | Settings › Updates, Security and Advanced open with their own `h2`; Work › Library's empty state is carded | FIXED-1391 | Passed |

**Note on RT-1114-05.** This sandbox's network proxy refuses `auth.openai.com`
(`CONNECT 403`), so Codex could not fetch a device code. That exposed a
diagnostic gap fixed in this round: the card showed
`codex_app_server_request_failed:account/login/start` and now says Codex could
not reach ChatGPT's sign-in service. Directly against the same Codex binary,
`account/login/start {type: chatgpt}` returned a PKCE authorize URL locally,
and `{type: chatgptDeviceCode}` failed only at the network. Completing a
sign-in needs the owner's subscription and is open in
[TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#chatgpt-subscription--owner-signed-in-turn-not-yet-qualified).

**Found and fixed during the run.** The sign-in panel first rendered inside
the provider card's narrow action column, squeezing the card's name and status
into one-word lines; an open sign-in now takes the card's full width. Two
assertions in the first draft of the spec matched the owner's own prompt and
the composer's draft text rather than Raiker's answer and the board row; they
were narrowed before the passing run.

**All-pages sweep.** `all-pages-live.spec.ts` captured the 39 destinations
before the changes (`output/playwright/pages/`); the eleven irregularities in
[FIXED-1391](../plans/FIXED_ITEMS.md#fixed-1391--navigable-pages-disagreed-in-shape-order-and-detail)
came from that review and were re-captured after.

**Captures.** `output/playwright/2026-11-14-round/` — `01-anthropic-connected`,
`01-chat-answer`, `02-tasks-composer`, `03-schedule-menu`, `04-task-filed`,
`05-chatgpt-row`, `05-chatgpt-device-code-unreachable`, `06-chatgpt-browser`,
`07-settings-{updates,security,advanced}`, `07-library`. Inspected at original
resolution; no key, token or workspace ID is visible.

## Result — 2026-11-09 (Windows beta recovery, twenty-case round)

Built the SPA and served a new disposable workspace on this Windows PC at
loopback port 8765. Chromium exercised the real owner session and product UI;
HTTP 503 injection was limited to the operation under test. No inference was
needed for these twenty checks. Source: the remaining Windows/shared QUI-G06
evidence in TO_BE_FIXED.md. The twenty-item plan was created before execution;
its completed checklist is retained below as the run record.

Initial result: **19 passed, 1 failed**. The failure exposed FIXED-1381.
The Models slice also exposed FIXED-1380 on the earlier diagnostic run.
After corrections, all four Settings cases passed; the other sixteen passed
in the twenty-case run. This is twenty scenario passes across the run and
focused rerun, not a claim of a fresh twenty-case single pass.

| # | Scenario | Planned verification | Result |
|---|---|---|---|
| 1 | Projects list read and retry | RT-PROJECT-RECOVERY-01 | Passed |
| 2 | Project create/attach uncertain writes | RT-PROJECT-RECOVERY-02 | Passed |
| 3 | Project tasks/images/instruction retry | RT-PROJECT-RECOVERY-03 | Passed |
| 4 | Project instructions/root/export | RT-PROJECT-RECOVERY-04 | Passed |
| 5 | Project archive/delete preview | RT-PROJECT-RECOVERY-05 | Passed |
| 6 | Project details/chat/hierarchy move | RT-PROJECT-RECOVERY-06 | Passed |
| 7 | Project restore and read-back | RT-PROJECT-RECOVERY-07 | Passed |
| 8 | Project limits read/save | RT-PROJECT-RECOVERY-08 | Passed |
| 9 | Model library read on phone viewport | RT-MODEL-RECOVERY-01 | Passed |
| 10 | Model library scan | RT-MODEL-RECOVERY-02 | Passed |
| 11 | Model job retry | RT-MODEL-RECOVERY-03 | Passed |
| 12 | Model job cancel | RT-MODEL-RECOVERY-04 | Passed |
| 13 | Model partial-file inspection | RT-MODEL-RECOVERY-05 | Passed |
| 14 | Model job record cleanup | RT-MODEL-RECOVERY-06 | Passed |
| 15 | Memory use uncertain write | RT-MEM-RECOVERY-01 | Passed |
| 16 | Memory export recovery | RT-MEM-RECOVERY-02 | Passed |
| 17 | Update read and retry | RT-SETTINGS-RECOVERY-01 | Passed |
| 18 | Update check uncertainty | RT-SETTINGS-RECOVERY-02 | Passed |
| 19 | Saved execution-profile read | RT-SETTINGS-RECOVERY-03 | Passed |
| 20 | Runtime-status failure in dark theme | RT-SETTINGS-RECOVERY-04 | Passed |


**Provider smoke (separate from the twenty checks).** Anthropic, OpenAI and OpenRouter credentials were entered and saved through Add model. Anthropic returned its real catalogue; Haiku 4.5 passed readiness and returned `RAIKER_BETA_OK` to the exact smoke prompt, with a provider receipt. Capture: `output/playwright/windows-beta-provider-chat.png`. OpenAI/OpenRouter inference and local Ollama/LM Studio were not qualified in this round.

**Validation.** Web unit suite: 302 files, 2,872 passed, one skipped. Python
launcher/CLI: 24 passed, including CP1252 strict subprocess regression
(FIXED-1379). Ruff, secret scan and SAST pass. Mypy with the CI Linux target:
1,285 files pass after updating this PC's older Starlette and installing the
non-Windows keyring dependency. Native Windows mypy's Unix-constant issue
remains in TO_BE_FIXED.md.

**Captures.** `output/playwright/2026-11-06-{memory,model,project,settings}-recovery/`
contains this run's PNGs and revision/route manifests (historic folder names
are preserved by the existing specs). Inspected Memory export, model scan,
Projects content/deletion preview and update-check screenshots. Project dark
captures can contain theme-transition colours; they establish message presence,
not final native-theme qualification. The update-check screenshot shows the
retained uncertainty message. No keys were captured.

**Scope.** These are injected-response recovery checks, not real lost-write,
provider-failure, signed-install, sandbox-enforcement, speech or usability
acceptance. No active workflow or unresolved plan was deleted. The completed
run-only plan was removed after moving its checklist here.

## Result — 2026-11-08 (Allow with limits, Within limits, suggestions and connection presets)

The rest of the Quiet UI plan's permissions and approvals, after which 02 was
closed
([FIXED-1360](../plans/FIXED_ITEMS.md#fixed-1360--an-approval-could-only-be-allowed-once-or-forever-qui-p03-qui-p05)
to [FIXED-1365](../plans/FIXED_ITEMS.md#fixed-1365--approvals-hid-allow-for-this-task-when-accepting-only-records-found-this-round)).
A fresh workspace served by `raiker-web --port 8765` at 1440×900, Linux; no
model. Parking an approval needs a model turn, and the round's key had no credit
left. So each approval was parked by a short script that writes it the way the
tool broker does (`RAIKER_LIVE_SEED`). Every decision after that was made
through the product's own controls. Spec:
`web/e2e/allow-with-limits-live.spec.ts`, **6/6 in one run** on a fresh workspace.

| Case | Check | Result |
|---|---|---|
| RT-LIM-01 | On Approvals, **Allow for this task…** opens the limits: *This conversation* chosen, *Sensitive content still asks* and *Attachments still ask* ticked, no *Always allow*; *Future work* with nowhere named is refused before anything is sent; 3 times for 1 hour, then **Allow and keep these limits** reads *Rule kept: Only in the conversation it was allowed in · 3 of 3 uses left · Attachments still ask* | ✅ after a fix found in this round ([FIXED-1365](../plans/FIXED_ITEMS.md#fixed-1365--approvals-hid-allow-for-this-task-when-accepting-only-records-found-this-round)): Approvals hid the button while the relay was off |
| RT-LIM-02 | Memory › Controls lists the rule in the same words, with **Undo** | ✅ |
| RT-LIM-03 | The composer's profile menu offers **Within limits** with what it means; choosing it shows *Within limits* on the chip | ✅ |
| RT-LIM-04 | Three allows of the same send to `#launch` in a week are offered on Approvals as a rule (*You allowed Connector write to launch 3 times this week…*); **Make this a rule** keeps it, and nothing was kept before that | ✅ |
| RT-LIM-05 | A new GitHub connection reads **Read only**; **Ask before changes** is kept across a reload; **Recent activity** reads *Nothing yet.* | ✅ after a fix found in this round ([FIXED-1363](../plans/FIXED_ITEMS.md#fixed-1363--a-connection-was-on-or-off-with-nothing-between-qui-p04)): overlapping activity reads left *could not be read* |
| RT-LIM-06 | With Memory › Controls open in one tab, the rule is revoked in Settings › Security in another; it disappears from the first tab without a reload | ✅ |
| Suites | ruff, mypy (1,280 files), API contract check, secret scan; the affected Python files (failures only where this container cannot enforce the native sandbox, the same on unchanged `main`); the web unit suite (302 files, 2,860 tests), `svelte-check`, ESLint, design tokens, build | ✅ |
| Visual review | Every capture inspected at original resolution (`output/playwright/2026-11-08-allow-with-limits/`). The Within limits menu was first captured mid-fade; the spec now waits for it | ✅ |
| Not covered | A rule covering a model's own action, live (no model credit); it is covered end to end by `test_grant_limits.py`, through the real broker and authority | — |

## Result — 2026-11-08 (Dark attention amber and MCP provenance)

The owner's two decisions of 2026-11-08
([FIXED-1358](../plans/FIXED_ITEMS.md#fixed-1358--dark-attention-notices-shared-the-gold-of-a-primary-action),
[FIXED-1359](../plans/FIXED_ITEMS.md#fixed-1359--an-mcp-server-did-not-say-whether-raiker-had-reviewed-it-pl-5)).
A fresh workspace served by `raiker-web --port 8765` at 1440×900, Linux; no
model or key. Spec: `web/e2e/attention-amber-and-mcp-provenance-live.spec.ts`,
**3/3**. Each theme is chosen through the system setting and the page reloaded
before a capture: an earlier capture taken while the theme was switching showed
washed-out buttons that a page loaded in dark does not have.

| Case | Check | Result |
|---|---|---|
| RT-AMB-01 | In dark, `--warn` computes to `#EE9A4D` and `--action` to `#E0B64A`; Home's attention cues (the backup prompt, the health check) are amber beside the gold Send | ✅ |
| RT-AMB-02 | In light, `--warn` stays `#8A6411` and the primary action is not gold | ✅ |
| RT-MCP-PL5-01 | The MCP builder is turned on in Permissions and a sample generated; its row reads **Raiker sample** with *Shipped with Raiker* as its tooltip, and no server is labelled *Experimental*; the same in dark | ✅ |
| Suites | `appCss.test.ts`, `mcpProvenance.test.ts`, `McpView.test.ts`, the web unit suite, `svelte-check`, ESLint, design tokens | ✅ |

## Result — 2026-11-08 (QUI-A08 diagrams and the small-fixes round, hosted Anthropic Haiku 4.5)

Diagrams, the last item of the Quiet UI plan's visual answers, after which 04
was closed
([FIXED-1348](../plans/FIXED_ITEMS.md#fixed-1348--a-flow-or-a-structure-could-only-be-described-in-words-qui-a08)
to [FIXED-1357](../plans/FIXED_ITEMS.md#fixed-1357--twelve-live-checks-never-waited-and-a-kept-model-could-stop-a-specs-setup-found-this-round)).
One fresh workspace (`scripts/reset_live_workspace.py`) served by
`raiker-web --port 8765` at 1440×900, Linux. Anthropic was connected through
**Add model**, with the key and workspace ID typed from the run's environment;
neither appears in a spec, command, document, screenshot or the server log.
Spec: `web/e2e/qui-a08-diagrams-and-fixes-live.spec.ts`. **9 of 10 passed; one
blocked**: after four model turns Anthropic answered *the account has no credit
or quota left* (`provider_quota_exhausted`), and the composer said so.

| Case | Check | Result |
|---|---|---|
| RT-DGM-01 | Anthropic connects through **Add model → An account I have** with its workspace ID; Haiku 4.5 kept and made the default | ✅ |
| RT-DGM-02 | A declared sign-in flow is drawn: 5 boxes, 6 arrows, 2 dashed loops back round the side, 2 diamonds; the SVG is `aria-hidden` and the list reads *Open Raiker: leads to Password right?*; **PNG** downloads `signing-in-on-another-device.png`, there is no **CSV**; **Show as text** reads *Password right? → Ask for the two-step code (yes); Open Raiker (no)*; dark theme; **Pin** becomes **Unpin** | ✅ |
| RT-DGM-03 | A diagram whose arrow names a missing box: *Not rendered. An arrow pointed at a box the diagram did not have.* `diagram_edge_unknown_node` | ✅ |
| RT-DGM-04 | Asked for a pull request's path to merge, Haiku 4.5 chose a diagram itself (8 boxes, a skip and a loop) | ✅ after a fix found in this round ([FIXED-1349](../plans/FIXED_ITEMS.md#fixed-1349--a-diagrams-arrows-went-through-boxes-and-its-block-was-a-narrow-column-found-this-round)): arrows crossed boxes, the block was a narrow column, and an inline style broke the page's CSP |
| RT-DGM-05 | Work › Library lists the pinned *Signing in on another device* as *Diagram* and draws it | ✅ |
| RT-FIX-01 | A stopped answer says it was stopped once | ⛔ blocked: no credit left on the key. Covered by `chatPresentation.test.ts` |
| RT-FIX-02 | Sessions: focus the title, press Enter, the record opens and the title is `aria-current` | ✅ |
| RT-FIX-03 | Build on a fresh load never shows *could not read your standing permissions*; after the read it says *Every write capability is set to Ask* | ✅ |
| RT-FIX-04 | Settings: change Answer style, Save, navigate on the PUT's response, with every dialog declined: Chat opens | ✅ |
| RT-FIX-05 | Keeping Haiku 4.5 again on a workspace that already keeps it completes | ✅ (the 2026-11-07 shape, a switch not offered, was not reproduced) |
| Suites | ruff, mypy (1,275 files); the affected Python tests; the web unit suite (298 files, 2,839 tests), `svelte-check`, ESLint, design tokens, build; desktop lint and type-check | ✅ — five shell and process tests need Bubblewrap, which this container lacks (`native_sandbox_not_enforced`); CI installs it |
| Visual review | Every capture inspected at original resolution (`output/playwright/2026-11-08-qui-a08-diagrams/`). The rerouted model-chosen diagram crosses no box (`11-model-chosen-rerouted.png`) | ✅ |
| Not covered | RT-FIX-01 and a fresh rerun of RT-DGM-02 to RT-DGM-04 on the final layout, which need model turns; the web-access spec's setup on a workspace that already keeps Haiku | — |

## Result — 2026-10-26 (BUG-358 and BUG-347: remote access with two-step sign-in)

The owner's decisions
([REMOTE_ACCESS.md](REMOTE_ACCESS.md),
[FIXED-1267](../plans/FIXED_ITEMS.md#fixed-1267--remote-access-was-gated-by-a-token-nothing-read-bug-358)
to [FIXED-1274](../plans/FIXED_ITEMS.md#fixed-1274--a-signed-in-owner-on-another-device-was-rate-limited-within-a-minute-found-live)):
no shared secret, two-step sign-in for every remote device, remote access
chosen in Settings. One fresh workspace served by `raiker-web --port 8765` at
1440×900, carried through every phase. *Another device* is a second browser
context on `https://10.77.0.1:8443`, a private address this computer owns for
the run (a `/32` alias on `lo`) with a self-signed certificate made for the run
and never committed; the throwaway account's TOTP secret lives in a scratch
file. No model or key is needed. Specs: `web/e2e/remote-access-live.spec.ts`
in three phases — `configure` **3/3**, then the harness restarts the host,
`remote` **5/5**, then the harness saves a setting whose certificate it then
deletes and restarts, `failclosed` **1/1** — and
`web/e2e/bug-347-proxied-loopback-live.spec.ts` against the same workspace
restarted with `--proxy-port 8766`: **3/3**.

Run it with `RAIKER_LIVE_REMOTE_PHASE`, `RAIKER_LIVE_REMOTE_STATE`,
`RAIKER_LIVE_TLS_CERT` and `RAIKER_LIVE_TLS_KEY` set (the spec header lists
them), as `./node_modules/.bin/playwright test --config playwright.config.ts
--project=live e2e/remote-access-live.spec.ts`.

| Case | Check | Result |
|---|---|---|
| RT-SEC-01 | On the local listener, `X-Forwarded-For` and `Forwarded` are answered `403 proxied_request_refused` naming *Remote access*; without a header the request is served | ✅ |
| RT-SEC-02 | **Diagnostics** shows *Requests through a reverse proxy are being refused* and where to change it | ✅ |
| RT-SEC-03 | On the proxy listener, a request with no forwarding header is `403 remote_https_required`; with `X-Forwarded-Proto: https` it is remote (`recovery_loopback_only`, also with `X-Forwarded-For: 127.0.0.1`); the owner signs in there with the password **and** a code; **Diagnostics** shows *Raiker is reachable from other devices* naming port 8766 | ✅ after a spec fix: the check now asks from the page, whose `Secure` cookie Playwright's own request client would not send to a plain-http test URL |
| RT-SEC-04 | Remote access reads *Off — this device only*; **Set up** says *Two-step sign-in must be on for every account* with **Turn it on**, and **Continue** stays disabled | ✅ |
| RT-SEC-05 | Two-step sign-in is turned on from Settings (*MFA is now active.*), reusing the existing enrolment | ✅ |
| RT-SEC-06 | *Private network* with port 8765 is refused by the check (*Port 8765 is Raiker's own listener for this computer*); with 8443, the review names `https://10.77.0.1:8443` and who can reach it, and **Turn on remote access** stays disabled until the confirmation is ticked and a fresh password and code are given; after saving, the state is *Waiting for a restart* and the connection still *This device only* | ✅ |
| RT-SEC-07 | After the restart: *On*, *Private network · https://10.77.0.1:8443*, HTTPS *Verified*; the Host menu's *Reachable from* says other devices through the private network; **Diagnostics** shows *Raiker is reachable from other devices* | ✅ |
| RT-SEC-08 | From another device the password alone leads only to the code prompt; a wrong code is refused; the right one signs in. From there recovery and host Restart answer `403`, and plain `http://` to the private port does not answer | ✅ |
| RT-SEC-09 | **Signed-in devices** lists the remote session as *Another device · Signed in with a code*; **Sign out** ends it there (the other device is back at the lock screen) | ✅ |
| RT-SEC-10 | Turning two-step sign-in off (password and code) reads *remote access is suspended*; the state is *Suspended*; the other device is signed out and its sign-in says *Remote access is suspended because two-step sign-in is off*; **Diagnostics** shows *Remote access is suspended*. Turning it on again restores sign-in from the other device without a restart | ✅ after a fix found in this round ([FIXED-1274](../plans/FIXED_ITEMS.md#fixed-1274--a-signed-in-owner-on-another-device-was-rate-limited-within-a-minute-found-live)): the other device's sign-in was answered `429` and read *Authentication failed.* |
| RT-SEC-11 | From another device, Remote access says it is *changed on the computer Raiker runs on* (no **Change**), and **Turn off** works: *Other devices are refused now*, the next request is `403 remote_access_disabled`, and this computer reads *Off — this device only* | ✅ |
| RT-SEC-12 | With a saved setting whose certificate is gone, the host starts on this device only and says why (*Remote access did not start: … does not exist*); state *Not working*, connection *This device only*; the private port does not answer; **Diagnostics** shows *Remote access did not start*; **Details → Go back** with a fresh password and code reads *The previous setting is back.* | ✅ |
| Suites | `tests/test_remote_auth.py` (17), `tests/test_remote_access.py` (32), `tests/test_proxied_loopback.py` (real servers over TCP, a Unix socket and TLS; restart status 75), `tests/test_api_rest_hardening.py`; `remoteAccess.test.ts`, `RemoteAccessSettings.test.ts`, `SecurityLogin.test.ts`, `HostControl.test.ts`, `LoginView.test.ts`, `observeAttention.test.ts`; CI job *Remote access* on Windows and macOS | ✅ |
| Visual review | Every capture inspected at original resolution. Still seen ([BUG-359](../plans/TO_BE_FIXED.md#bug-359--remote-access-is-verified-live-on-linux-only-and-has-five-known-limits)): a certificate path under the run's scratch directory reads `[REDACTED_SECRET]` in the start message; the remote lock screen's note is headed *On this computer*; the suspension notice stays after MFA is on again | — |
| Not covered | Windows and macOS live rounds (CI unit and real-server tests only); an IPv6 private address; a real Caddy or nginx in front (the proxy listener was exercised directly with the headers a proxy sends) | — |

## Result — 2026-10-26 (BUG-347 review: the proxy gets a listener of its own)

*Superseded by the result above: `RAIKER_OWNER_TOKEN` is gone and remote access needs two-step sign-in.*

The owner's review of the first BUG-347 fix
([FIXED-1266](../plans/FIXED_ITEMS.md#fixed-1266--a-proxy-that-sent-no-forwarding-header-was-still-read-as-local-bug-347-review)):
a connection is classified by the listener it arrived on, not by its headers.
A fresh workspace served by
`RAIKER_OWNER_TOKEN=… raiker-web --port 8765 --proxy-port 8766` at 1440×900. No
model or key is needed. Spec: `web/e2e/bug-347-proxied-loopback-live.spec.ts`
with `RAIKER_LIVE_PROXY_BASE=http://127.0.0.1:8766`: **3/3**.

| Case | Check | Result |
|---|---|---|
| RT-SEC-01 | On the local listener, `X-Forwarded-For` and `Forwarded` are answered `403 proxied_request_refused`, and the message names `--proxy-port`; the same request without a header is served | ✅ |
| RT-SEC-02 | **Diagnostics** shows *Requests through a reverse proxy are being refused* with what to change; `--proxy-port`, `--proxy-socket`, `RAIKER_OWNER_TOKEN` and `--allow-public` each stay on one line | ✅ after a fix found in this round: the flags broke at their hyphens |
| RT-SEC-03 | On the proxy listener with **no forwarding header**, `/api/recovery/backups` is `403 recovery_loopback_only`; with `X-Forwarded-For: 127.0.0.1` too; `X-Forwarded-Proto: https` brings HSTS. The owner registers and signs in through the proxy listener (no `429` in the host log), and **Diagnostics** shows *Raiker is reachable from the internet through a proxy* naming `127.0.0.1:8766` | ✅ |
| Unix socket, by hand | `raiker-web --proxy-socket <ws>/proxy.sock`: the socket is `srw-rw----`; `curl --unix-socket` reads `/api/health` (200) and is refused recovery (`recovery_loopback_only`), while the local listener answers `recovery_not_needed`. With `RAIKER_TRUSTED_PROXY` set the host refuses to start (exit 2) | ✅ |
| Suites | `tests/test_proxied_loopback.py` (27, including a real uvicorn server with a TCP proxy port and a Unix socket), `tests/test_api_rest_hardening.py`, `observeAttention.test.ts`, `ObserveView.test.ts` | ✅ |
| Not covered | A header-less proxy pointed at the local listener is indistinguishable from a browser on the server and is read as local ([KNOWN_LIMITS](KNOWN_LIMITS.md)); the real-server IPv6 loopback test was skipped here (this container has no `::1`) and runs wherever `::1` exists | — |

## Result — 2026-10-26 (BUG-347: a reverse proxy in front of a loopback host)

*Superseded by the result above: the trusted proxy checked here was replaced by a proxy listener.*

The owner's decision on remote access
([FIXED-1264](../plans/FIXED_ITEMS.md#fixed-1264--a-reverse-proxy-on-the-same-machine-made-every-remote-request-look-local-bug-347),
[FIXED-1265](../plans/FIXED_ITEMS.md#fixed-1265--uvicorn-rewrote-the-socket-peer-from-x-forwarded-for-found-fixing-bug-347)),
checked on a fresh workspace served by `raiker-web` on `127.0.0.1` at 1440×900.
No model or key is needed. Spec: `web/e2e/bug-347-proxied-loopback-live.spec.ts`:
**2/2**.

| Case | Check | Result |
|---|---|---|
| RT-SEC-01 | A request with `X-Forwarded-For` to the loopback host is answered `403 proxied_request_refused`, and the message names `RAIKER_TRUSTED_PROXY` and `--allow-public`; the same request without the header is served | ✅ |
| RT-SEC-02 | After that refusal, **Diagnostics** shows *Requests through a reverse proxy are being refused*, with what to change and a link to *Managing the host* | ✅ |
| Trusted proxy, by hand | With `RAIKER_OWNER_TOKEN` and `RAIKER_TRUSTED_PROXY=127.0.0.1`, a forwarded request with `X-Forwarded-Proto: https` is served with HSTS; `/api/recovery/backups` through it is `403 recovery_loopback_only` and directly is not; forwarded reads are limited (`429` after 120 in the window); without the owner token the host refuses to start | ✅ after a fix found in this round ([FIXED-1265](../plans/FIXED_ITEMS.md#fixed-1265--uvicorn-rewrote-the-socket-peer-from-x-forwarded-for-found-fixing-bug-347)): uvicorn replaced the peer with the forwarded address, so the trusted proxy was refused |
| Suites | `tests/test_proxied_loopback.py` (13), `tests/test_api_rest_hardening.py`, `observeAttention.test.ts` | ✅ |

## Result — 2026-10-26 (Quiet UI features, second round, hosted Anthropic Haiku 4.5)

The rest of the Quiet UI plan's features and improvements, after which 06 was
closed
([FIXED-1252](../plans/FIXED_ITEMS.md#fixed-1252--the-same-aim-across-conversations-was-never-offered-as-a-goal-qui-f03)
to [FIXED-1263](../plans/FIXED_ITEMS.md#fixed-1263--key-figures-read-1200-where-1200-was-meant-found-this-round)).
Fresh workspaces served by `raiker-web` at 1440×900. Anthropic was connected
through **Add model**, with the key and workspace ID typed from the run's
environment; neither appears in a spec, command, document, screenshot or the
server log. Spec: `web/e2e/quiet-ui-features-2-live.spec.ts`, developed against
earlier workspaces, then run whole on a fresh one: **10/10 in 4.7 min**.

| Case | Check | Result |
|---|---|---|
| RT-QUI-71 | Anthropic connects through **Add model → An account I have**, Haiku 4.5 kept and made the default | ✅ |
| RT-QUI-72 | Haiku answers with key figures; **Pin to the Library** reads *Pinned to the Library* and the button becomes **Unpin**; Work › Library lists the block as *Key figures* and draws it | ✅ after fixes found in this round: two project tabs were both called *Library*; a tile read *1200* ([FIXED-1263](../plans/FIXED_ITEMS.md#fixed-1263--key-figures-read-1200-where-1200-was-meant-found-this-round)) |
| RT-QUI-73 | The pin moves to *Quarterly review* (*Moved to Quarterly review*); the project's **Set limits** saves *Pushes only to acme/site* and *Reads web pages only from docs.python.org*; *Project library* lists the block | ✅ |
| RT-QUI-74 | **Make this a goal** under an answer opens Work › Goals with *Filled in from “…”. Add how you will know it is done*, the outcome from the request and no criterion invented | ✅ |
| RT-QUI-75 | The same aim asked in a second conversation is offered (*This looks like an ongoing goal. Track it?*); after **Not now** a third ask is not | ✅ |
| RT-QUI-76 | A GitHub connection's default account renamed *Work GitHub*; *Personal GitHub* added and connected with its own token | ✅ |
| RT-QUI-77 | A write proposed for *Personal GitHub* is approved: the card names the account, the card reads *Sending in N s* with **Undo**, and **Undo** ends with *Not sent: you took it back within its undo window* | ✅ |
| RT-QUI-78 | A routine's form keeps **Channel for results** disabled until *Also send each result to* is ticked, which says what it allows; the row reads *Also to Ops room*, the finished row *the last one was not sent* (the channel's outbound gate is off, as by default), and the task's receipt reads *Across 1 turn · …* | ✅ after fixes found in this round ([FIXED-1261](../plans/FIXED_ITEMS.md#fixed-1261--a-background-task-had-no-receipt-qui-f16-found-this-round)): the receipt kept the page reading until it was opened, and finished rows had none |
| RT-QUI-79 | Choosing the project in the composer shows *Project limits apply* | ✅ |
| RT-QUI-80 | Haiku proposes a change; **Edit…** rewrites it, **Propose as a new change**, and *Remember why you changed it* saves the owner's words (*Remembered.*) | ✅ after a fix found in this round ([FIXED-1260](../plans/FIXED_ITEMS.md#fixed-1260--edit-was-never-offered-on-a-proposed-patch-found-this-round)): **Edit…** was never offered on a patch |
| Suites | Python suite in three shards; ruff, mypy, secret scan, SAST, API contract check; web unit suite, `svelte-check`, ESLint, build | ✅ |
| Visual review | Inspected at original resolution. Still seen: docked notices cover a project's **Save** until dismissed, and the approval's account reads in monospace ([TO_BE_FIXED](../plans/TO_BE_FIXED.md#quiet-ui-features-and-improvements--open-items-document-closed-2026-10-26)). | ✅ |

## Result — 2026-10-26 (Storage upgrade: SQLCipher 4.19.0, FTS5 required, no memory-security `off`)

The owner's three storage decisions of 2026-10-26
([FIXED-1248](../plans/FIXED_ITEMS.md#fixed-1248--sqlcipher-memory-security-could-still-be-switched-off)
to [FIXED-1250](../plans/FIXED_ITEMS.md#fixed-1250--search-fell-back-to-fts4-and-recency-ordering-on-a-build-without-fts5)),
checked on a fresh workspace served by `raiker-web` at 1440×900 with
`RAIKER_SQLCIPHER_MEMORY_SECURITY=off` deliberately left in its environment. No
model or key is needed. Spec: `web/e2e/storage-upgrade-live.spec.ts`: **3/3**.

| Case | Check | Result |
|---|---|---|
| RT-STORE-01 | `GET /api/health`: store `ok`, `sqlcipher_version` *4.19.0 community*, `text_search_engine` `fts5`, ranking `bm25_relevance`, no degraded reason | ✅ |
| RT-STORE-02 | Settings › Security › Encryption › **Details**: *Encrypted*, *Locked in memory* (this host's probe passed), *SQLCipher 4.19.0 community*, and no *Disabled by user* state | ✅ |
| RT-STORE-03 | With the stale `off` in the server's environment, health reports `memory_security_mode` `auto` and `auto_probe_supported`, and the server log carries one *no longer accepted* warning | ✅ |

## Result — 2026-10-26 (Agent tool inventory, third round, hosted Anthropic Haiku 4.5)

The third and last round of the agent tool inventory, which then closed (open
items in [TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#agent-tool-inventory--open-items-document-closed-2026-10-26)),
with the owner's three directives for it: DuckDuckGo as the search provider,
`web_fetch` alerting on flagged sites instead of refusing them, and the help
panel showing a part of an article rather than the whole guide page
([FIXED-1220](../plans/FIXED_ITEMS.md#fixed-1220--web-reads-and-remote-mcp-calls-failed-on-a-host-whose-only-route-out-is-a-proxy-bug-353)
to [FIXED-1236](../plans/FIXED_ITEMS.md#fixed-1236--builds-plan-posture-sent-planning_mode-always-and-nothing-read-it-tool-151)).
A fresh workspace served by `raiker-web` at 1440×900, holding
`notebooks/demo.ipynb`, on a host whose only route out is an HTTPS proxy.
Anthropic was connected through **Add model**, with the key and workspace ID
typed from the run's environment; neither appears in a spec, command, document,
screenshot or the server log. Spec: `web/e2e/tool-inventory-round3-live.spec.ts`:
**7/7** with RT-TOOL-23 (RT-TOOL-20 revised 2026-10-26), after the product fixes the runs found (below) and two spec fixes (a
heading's quotation marks, and the Permissions page having changed since an
older helper was written). The GitHub operations need a credential, and an
extended search needs a search provider the host's proxy allows (it refuses
`duckduckgo.com`); the unit suite proves them.

| Case | Check | Result |
|---|---|---|
| RT-TOOL-17 | **?** on Approvals opens help on the part *What "approved" means*, with *Previous* and *Next*; its back button opens *Permissions and the runtime* as its intro and an *In this article* list (*Capability gates* among the parts), with no part heading above the list | ✅ after two fixes: part ids were redacted as secrets (FIXED-1227), and hard-wrapped guide lines rendered as ragged line breaks (FIXED-1228) |
| RT-TOOL-18 | Searching help for *fallback* lists the part *Fallback sequence* under *Connecting a model*, and opening it shows that part alone | ✅ after a fix: an article still loading replaced the typed search (FIXED-1229) |
| RT-TOOL-19 | Anthropic connects through **Add model** and becomes the default | ✅ |
| RT-TOOL-20 | Revised 2026-10-26 (owner's decision): Settings › Web access shows **Known malicious sites** with URLhaus and OpenPhish, their size and update state (*Could not reach the feed from this computer* on this host), and *Never flagged: 89 known and signed-in sites*; flagging `github.com` is refused with *github.com is a known site and is never flagged.* The first version of this case had flagged github.com by hand to prove the alert, which is what the owner objected to | ✅ after a spec fix (a line break in the text) and two product fixes: the count line mixed in the always-refused names (FIXED-1246), and a feed error showed its reason code |
| RT-TOOL-23 | On this proxy host (DNS over HTTPS refused by the proxy), a turn's `web_fetch` of `https://duckduckgo.com/about` is refused before any request: the row reads *refused — could not check where it leads through your proxy* and the reply says the read was refused because it could not be verified. `github.com`, which this host resolves directly, is read on the pinned route | ✅ after two fixes: the row showed the raw reason code (FIXED-1245), and a security alert had fired on GitHub's About page (FIXED-1244) |
| RT-TOOL-21 | A turn reads `notebooks/demo.ipynb` as cells and proposes `edit_file` with cell 1; the row reads *Edit file notebooks/demo.ipynb › cell 1* and waits for a decision | ✅ |
| RT-TOOL-22 | In a project, a Plan turn ends its reply with *Questions I asked of this plan* | ✅ |
| Suites | Python suite in three shards, ruff, mypy, secret scan, SAST, API contract check; web unit suite, `svelte-check`, ESLint, build | ✅ |
| Visual review | The help part, article and search views, the flagged-sites list, the alert rows, the notebook edit and the Plan reply inspected at original resolution. The review found the summaries showing their own Markdown (FIXED-1230). Still open: the Safety card does not name the notebook cell, and `github.com/about` raised the *suspicious text* alert ([TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#found-while-working-the-inventory-not-yet-fixed)). Dated folders are local evidence and not committed | ✅ |

## Result — 2026-10-25 (Agent tool inventory, second round, hosted Anthropic Haiku 4.5)

The second round of the agent tool inventory (closed 2026-10-26; open items in [TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#agent-tool-inventory--open-items-document-closed-2026-10-26))
([FIXED-1205](../plans/FIXED_ITEMS.md#fixed-1205--branches-tags-and-releases-needed-a-clone-tool-23)
to [FIXED-1219](../plans/FIXED_ITEMS.md#fixed-1219--a-background-command-finished-unseen-unless-the-model-polled-tool-01)).
A fresh workspace served by `raiker-web` at 1440×900, holding `src/shapes.py`
in a git repository. Anthropic was connected through **Add model**, with the key
and workspace ID typed from the run's environment; neither appears in a spec,
command, document, screenshot or the server log. Spec:
`web/e2e/tool-inventory-round2-live.spec.ts`: **6/6** (RT-TOOL-11 to 14 in one
run, RT-TOOL-15 and 16 after a spec fix). The GitHub reads and writes, PDF pages
over the web, a recalled memory's conversation and the background command notice
need a credential, an outside host or a long command this host does not have;
the unit suite proves them.

| Case | Check | Result |
|---|---|---|
| RT-TOOL-11 | Anthropic connects through **Add model** and becomes the default | ✅ |
| RT-TOOL-12 | A turn calls `suggest_connection` for Gmail: the row *Suggest a connection Gmail* carries a card *Connect Gmail* with the turn's reason and **Add connection**; the link opens Connections with the Add connection dialog on Gmail (**Add Gmail**) | ✅ |
| RT-TOOL-13 | `skill_search` for *security review* names `security-review`; the row reads *Find a skill* | ✅ |
| RT-TOOL-14 | After a `help_read` of *memory*, the *Help: How Raiker memory works* source opens the help panel on that article | ✅ |
| RT-TOOL-15 | In a project, a Plan turn writes a three-step plan; the card says *Made in Plan, so nothing has changed yet.* with **Approve plan · Suggest changes**; pressing it sets the mode to Suggest changes and sends *Go ahead with the plan. Every change still asks me first.*, and the offer goes away | ✅ after a spec fix (Build needs a project or repository before it sends) |
| RT-TOOL-16 | Build's `/insights` sheet after a tool-using turn, and `/compress` saying what it summarised | ✅ after the same spec fix |
| Suites | Python suite in three shards, ruff, mypy, secret scan, SAST, API contract check; web unit suite, `svelte-check`, ESLint, build | ✅ |
| Visual review | The card, the dialog it opens, the plan approval before and after, the help panel and the insights sheet inspected at original resolution; nothing needed changing. Dated folders are local evidence and not committed | ✅ |

## Result — 2026-10-25 (Agent tool inventory, first round, hosted Anthropic Haiku 4.5)

The first round of the agent tool inventory (closed 2026-10-26; open items in [TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#agent-tool-inventory--open-items-document-closed-2026-10-26))
([FIXED-1189](../plans/FIXED_ITEMS.md#fixed-1189--grep-searched-literal-text-only-with-no-context-lines-tool-02)
to [FIXED-1204](../plans/FIXED_ITEMS.md#fixed-1204--the-live-work-line-counted-a-routine-queued-for-later-as-running-found-live)).
Fresh workspaces served by `raiker-web` at 1440×900, each holding
`src/shapes.py` and `src/palette.py`. Anthropic was connected through **Add
model**, with the identity-linked key and its workspace ID typed from the run's
environment; neither appears in a spec, command, document, screenshot or the
server log. Spec: `web/e2e/tool-inventory-live.spec.ts`, developed against one
workspace, then run on a second fresh workspace: **10/10**. The GitHub reads
and write, the push secret scan, web search domains and the fetch cap need a
GitHub credential, a remote or a search provider this host does not have; the
unit suite proves them.

| Case | Check | Result |
|---|---|---|
| RT-TOOL-01 | Anthropic connects through **Add model** and becomes the default | ✅ |
| RT-TOOL-02 | `grep` with `regex: true`, `path` and `context` finds `area_square` and `area_circle` and not the class method; the row reads *Search files “^def area_\w+”* | ✅ |
| RT-TOOL-03 | `read_file` with `offset 5, limit 2` returns `def area_circle(radius)` and not the first function | ✅ |
| RT-TOOL-04 | One `edit_file` with `replace_all: true` waits on the Raiker Safety card; **Allow once** renames `colour` to `shade` on all three lines of the file | ✅ after a spec fix (the file is polled: the approved edit runs as the turn resumes) |
| RT-TOOL-05 | A question card tags *For loop* **Recommended** without selecting it, shows no preview until a pick, and shows *Comprehension*'s preview once it is picked | ✅ |
| RT-TOOL-06 | A how-do-I question reads Raiker's help: rows *Read Raiker help “connect a model”* and *connecting-a-model*, sources *Help search* and *Help: Connecting a model*, and a receipt that counts no files read | ✅ after a fix found in this round ([FIXED-1200](../plans/FIXED_ITEMS.md#fixed-1200--a-how-do-i-question-about-raiker-was-answered-from-memory-tool-46)): the receipt said *2 files read* and the rows named nothing |
| RT-TOOL-07 | A plan whose third step has `blocked_by [1, 2]` reads *Waits on steps 1 and 2* under it | ✅ |
| RT-TOOL-08 | `/insights` after one tool-using turn: *Turns 1 · 2 model calls*, the model, tokens in and out, *$0.0143*, *Tool calls 1*, *Most used: List folder ×1* | ✅ after a fix found in this round ([FIXED-1203](../plans/FIXED_ITEMS.md#fixed-1203--a-conversation-could-not-be-summarised-or-measured-from-the-composer-tool-131)): model calls were counted as turns and the cost was unformatted |
| RT-TOOL-09 | `/compress` after two exchanges says *Summarised … for the model*; the transcript is unchanged | ✅ |
| RT-TOOL-10 | Two routines saved through `POST /api/tasks`: the ordinary one raises nothing; the one whose instructions carry an override raises *A task's instructions look injected* naming *Weekly report* and the rules, shown in Notifications | ✅ after two fixes found in this round ([FIXED-1201](../plans/FIXED_ITEMS.md#fixed-1201--a-tasks-prompt-was-never-checked-for-injected-instructions-tool-124), [FIXED-1204](../plans/FIXED_ITEMS.md#fixed-1204--the-live-work-line-counted-a-routine-queued-for-later-as-running-found-live)): the notice said the text *was used as data*, and the top bar read *2 tasks running* for routines due in 2030 |
| Suites | Python suite in three shards, ruff, mypy, secret scan, SAST, API contract check; web unit suite, `svelte-check`, ESLint, build | ✅ |
| Visual review | Every capture inspected at original resolution: the help rows, the receipt, the insights sheet's numbers and spacing, the notice wording and the top bar's count were found from the images and fixed. Still seen: the Safety card for an edit does not show the change itself ([TO_BE_FIXED](../plans/TO_BE_FIXED.md#agent-tool-inventory--open-items-document-closed-2026-10-26)). Dated folders are local evidence and not committed | ✅ |

## Result — 2026-10-25 (Quiet UI brand, Diagnostics and open items, hosted Anthropic Haiku 4.5)

The round of 2026-10-25 across the [Quiet UI plan](../plans/QUIET_UI_PLAN.md):
the open ring and the QUI-V01 palette, Diagnostics and Recovery, the pages that
already fit, Build and Design, and the open items of earlier rounds
([FIXED-1168](../plans/FIXED_ITEMS.md#fixed-1168--the-app-mark-was-the-eye-orb-qui-w01-qui-v03-qui-v04)
to [FIXED-1187](../plans/FIXED_ITEMS.md#fixed-1187--the-readiness-strip-and-a-footer-line-disagreed-closed-as-not-reproducing)).
Fresh workspaces served by `raiker-web` at 1440×900 (RT-QUI-63 at 1280×800).
Anthropic was connected through **Add model**, with the identity-linked key and
its workspace ID typed from the run's environment; neither appears in a spec,
command, document, screenshot or the server log. Spec:
`web/e2e/quiet-ui-polish-live.spec.ts`, developed against one workspace, then
run on a second fresh workspace: **14/14** (RT-QUI-57 to 65 in one run, and
RT-QUI-66 to 70 after the fix found in that run).

| Case | Check | Result |
|---|---|---|
| RT-QUI-57 | The lock screen shows one labelled open ring (a round-capped SVG path), the lowercase wordmark *raiker*, no orbit rings or rendered orb; the favicon is served | ✅ |
| RT-QUI-58 | Signed out, `#/quick-entry` at 560×120 reads *Sign in to Raiker first.* with no lock-screen form; **Open Raiker** opens Home in a browser | ✅ |
| RT-QUI-59 | Anthropic connected without making it the default; Chat on Haiku 4.5 shows at most one readiness line and never *No readiness check exists*; Home's gap offers **Use Haiku 4.5, as in Chat**, and pressing it clears *No default model is chosen.* | ✅ |
| RT-QUI-60 | A conversation set to Careful is Careful in a second browser with empty storage | ✅ |
| RT-QUI-61 | Diagnostics opens on *What needs attention* with *Checked just now*, no tiles, and *What is working* folded with its rows; the **Recovery** tab says *Nothing to recover* | ✅ |
| RT-QUI-62 | Memory's tabs are Overview, Memories, Suggestions, Sources, Controls; `#/memory?tab=recall` opens Controls with Incognito and *What Raiker has learned to do*; **See on the map** opens the Knowledge Map with a way back to Memories | ✅ after a spec fix (the first *Memory* link was the sidebar's) |
| RT-QUI-63 | At 1280×800 Settings › General, Privacy, Advanced and Diagnostics are within their size budgets | ✅ |
| RT-QUI-64 | A turn asked for a `raiker:figures` block is sampled every 120 ms while it streams: no sample shows the fence or its JSON, and the key figures are drawn at the end | ✅ |
| RT-QUI-65 | A file write waits on the Raiker Safety card with one unread *Approval needed*; **Decline** settles the card and the notice is read | ✅ after a spec fix (a decided card is replaced by the resumed turn, not relabelled) |
| RT-QUI-66 | A waiting approval's expiry is moved into the past; within 90 s the host's sweep stores it as `expired`, an `approval_expired` event exists, and after a reload the card reads *Not done: no decision* and its tool row *not done — no decision* | ✅ after a fix found in this round ([FIXED-1179](../plans/FIXED_ITEMS.md#fixed-1179--an-expired-approval-stayed-pending-in-storage-and-its-row-still-waited)): on a reopened conversation the row read *failed*, because a reopened parked approval carries no action id |
| RT-QUI-67 | Build's Mode menu lists **Plan**, **Suggest changes** and **Run within limits** | ✅ |
| RT-QUI-68 | An empty Connections page has one **Add connection** | ✅ |
| RT-QUI-69 | A turn that set a three-step plan: its *Completed · 1 step* line sits wholly below the Plan card | ✅ |
| RT-QUI-70 | Home, Chat, Build, Design, Work, Memory, Approvals, Permissions, Models, Connections, Diagnostics and Settings captured in the dark theme | ✅ |
| Suites | Python suite (7,478 passed; one load-sensitive test passes alone), ruff, mypy, secret scan, SAST; web unit suite, `svelte-check`, ESLint, design tokens, build, mocked end-to-end 16/16, `npm audit`; desktop lint, type-check, unit tests, build | ✅ |
| Visual review | Every destination at 1440×900 before and after, in both themes, inspected at original resolution: the stray help and refresh rows, the duplicate **Add connection**, the empty-queue sort, Memory's row above the map and the *failed* row after a sweep were found from the images and fixed. Still seen: *Loading conversation…* stays above a reopened conversation that has already drawn ([TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-10-25-quiet-ui-polish-round--what-is-still-open)). Dated folders are local evidence and not committed | ✅ |

## Result — 2026-10-24 (Quiet UI features and improvements, hosted Anthropic Haiku 4.5)

Fifteen features of the Quiet UI plan, 06 (closed 2026-10-26)
([FIXED-1150](../plans/FIXED_ITEMS.md#fixed-1150--nothing-outside-chat-said-that-work-was-running-qui-f04)
to [FIXED-1167](../plans/FIXED_ITEMS.md#fixed-1167--two-long-transcript-tests-ran-at-their-time-limit-quality-found-this-round)).
Fresh workspaces served by `raiker-web` at 1440×900. Anthropic was connected
through **Add model**, with the key and workspace ID typed from the run's
environment; neither appears in a spec, command, document, screenshot or the
server log. Spec: `web/e2e/quiet-ui-features-live.spec.ts`, developed against
two workspaces, then run on a third fresh workspace: RT-QUI-44 to 50 in one
run, and RT-QUI-51 to 56 after a fix to the spec's own reload — **13/13**. The
desktop-only parts (the tray, a project in its own window, Quick Entry's global
shortcut) are proved by `desktop/e2e/shell.spec.ts` under Xvfb: **12/12**.

| Case | Check | Result |
|---|---|---|
| RT-QUI-44 | Anthropic connects through **Add model → An account I have**, Haiku 4.5 kept and made the default | ✅ |
| RT-QUI-45 | Home's composer reads *Sent to Anthropic*, and *Sent to Anthropic, with 1 file* once a document is attached | ✅ |
| RT-QUI-46 | While a turn runs the top bar reads *New chat · Writing the answer*, and the line is gone when it ends; the turn ends with *Haiku 4.5 · ≈ $0.0128 · 1 file read · nothing else left this computer*, which opens to *Model*, *Cost*, *Read*, *Changed or sent* and *Left this computer: The conversation, to Anthropic* | ✅ after fixes found in this round: the provider read *anthropic* in lower case |
| RT-QUI-47 | Haiku calls `ask_owner_question`: a card reads *Waiting for your answer* and *1 of 2*, the row *waiting for your answer*, and there is no **Allow once**; Hi, then Tue and Wed, **Confirm and continue**, and the answer reads *Hi! I'm available to help you on Tuesday and Wednesday* under *Completed · 1 step* | ✅ after fixes found in this round ([FIXED-1152](../plans/FIXED_ITEMS.md#fixed-1152--an-answered-question-read-as-a-failed-step-qui-f02-found-live)): the answered question read *failed* and the turn *Partially completed*; the parked turn also said *Waiting for your decision* |
| RT-QUI-48 | *That's wrong — Anna prefers short replies. Reply with one short sentence…* is answered and followed by *Remember: Anna prefers short replies?*; **Save** puts it in Memory › Memories | ✅ after a fix found in this round ([FIXED-1162](../plans/FIXED_ITEMS.md#fixed-1162--a-correction-was-forgotten-as-soon-as-it-was-made-qui-f20)): the offer took the follow-up instruction too and read *replies.?* |
| RT-QUI-49 | Ctrl+K, *Anna*: **Chats** and **Memories** groups; the **Memories** filter hides the chats; choosing the memory opens Memory › Memories with its details open | ✅ |
| RT-QUI-50 | **Save as routine** opens Work › Tasks with the request and *Last time this took these steps: …*, on **Repeating**; **Morning brief** fills the instruction, *Daily* and *Results appear on Home and in this task's own conversation*; nothing is created | ✅ |
| RT-QUI-51 | Memory › Controls: an active built skill under *What Raiker has learned to do*, *Approvals you've given* empty; **Undo** turns the skill off | ✅ |
| RT-QUI-52 | Settings › Personalisation › **Chat text size** reads 110%; 140% sets `--chat-text-scale` to 1.4 | ✅ |
| RT-QUI-53 | Settings › Notifications lists *Approval needed*, *Input needed*, *Response ready*, *Task failed* and *Background task finished*, all on; *Input needed* off is kept across a reload | ✅ |
| RT-QUI-54 | Work › Threads › Organise › **Archive** asks in the one dialog (**Cancel** / **Archive**); Esc closes it with nothing archived | ✅ |
| RT-QUI-55 | `#/quick-entry` at 560×120: the input has focus, *Send to* is **New task**; Enter files the task and the top bar shows *Write a three-line haiku…* | ✅ after a fix found in this round: the long title pushed the stop switch off the top bar |
| RT-QUI-56 | In a browser, Settings › General has no *Desktop window* section | ✅ |
| Suites | Python suite; web unit suite, `svelte-check`, ESLint, design tokens, build; desktop unit tests, lint, type-check and shell end-to-end; ruff, mypy | ✅ |
| Visual review | Inspected at original resolution: the live line overflow, Memory › Controls' spacing, the lower-case provider and the doubled *Ask owner question* on the floating card were found from the images and fixed. Still seen: a question's notice stays after it is answered ([TO_BE_FIXED](../plans/TO_BE_FIXED.md#quiet-ui-features-and-improvements--open-items-document-closed-2026-10-26)). | ✅ |

## Result — 2026-10-23 (Quiet UI visual answers, hosted Anthropic Haiku 4.5)

The visual answers of the Quiet UI plan (04, closed 2026-11-08)
([FIXED-1136](../plans/FIXED_ITEMS.md#fixed-1136--a-turn-could-not-say-these-are-the-headline-numbers-qui-a04)
to [FIXED-1149](../plans/FIXED_ITEMS.md#fixed-1149--a-chart-in-a-transcript-bubble-was-too-small-to-read-and-its-legend-had-no-colours-04-screenshot-review)).
Fresh workspaces served by `raiker-web` at 1440×900. Anthropic was connected
through **Add model**, with the key and workspace ID typed from the run's
environment; neither appears in a spec, command, document, screenshot or the
server log. Spec: `web/e2e/quiet-ui-visual-answers-live.spec.ts`, developed
against two workspaces, then run whole on a third fresh workspace: **9/9 in
3.6 min**. Most cases ask the model to send back blocks the spec wrote, so they
check Raiker's validation and drawing rather than what a model chooses;
RT-QUI-37 and RT-QUI-43 let the model choose.

| Case | Check | Result |
|---|---|---|
| RT-QUI-35 | Anthropic connects through **Add model → An account I have**, Haiku 4.5 kept and made the default | ✅ |
| RT-QUI-36 | **Settings → General → Answers**: *Answer style* reads *Auto*; *Visual where it helps* is kept across a reload | ✅ |
| RT-QUI-37 | Asked to compare three laptops from figures given in the prompt, Haiku answers with key figures, a comparison and a verdict callout; Raiker marks *Best* on 18 h, 1.09 kg and £999 — three marks, none chosen by the model. Above three blocks the answer offers **Create document** | ✅ after fixes found in this round ([FIXED-1148](../plans/FIXED_ITEMS.md#fixed-1148--a-block-whose-json-opened-on-the-fence-line-was-drawn-as-code-qui-a-rules), FIXED-1136, FIXED-1144): blocks with their JSON on the fence line were drawn as code, then refused as one invalid block; prices read *999 £*; the comparison came without a source and was shown as text until the instructions said how to cite figures the user gave; key figures came as three blocks until they said *all in one block* |
| RT-QUI-38 | Key figures (*≈ estimate*, *Source: …*), a measure (*31 of 40*, a `<meter>` named *Checks passed: 31 of 40*), a warning callout, pros and cons (*Pros*, *Cons*) and three steps on the path line | ✅ |
| RT-QUI-39 | Horizontal bars, 100% stacked bars and a scatter draw; **Table** shows the stacked shares (*60%*) and **Chart** brings the drawing back; **CSV** downloads `battery-life.csv` with *ThinkPad X1 Carbon,15*; **PNG** downloads a real PNG; **Show as text** reads *MacBook Air 13 · 18*; **Copy** says *Copied* and the clipboard holds the rows | ✅ after a fix found in the screenshot review ([FIXED-1149](../plans/FIXED_ITEMS.md#fixed-1149--a-chart-in-a-transcript-bubble-was-too-small-to-read-and-its-legend-had-no-colours-04-screenshot-review)): charts rendered at about 6 px text and the legend had no colours |
| RT-QUI-40 | Figures with no source read *Longest battery: 18 h (MacBook Air 13)* with *No source was given for these numbers, so Raiker shows them as text*; a figure with no unit is **Not rendered** with *figures_unit_missing*; the prose either side survives | ✅ |
| RT-QUI-41 | Four blocks: *This answer has 4 blocks* with **Create document**, which puts *…into a document I can keep* in the composer without sending it | ✅ |
| RT-QUI-42 | **Export conversation → Markdown** carries the comparison as a table with *18 — Best*, and no `raiker:compare` fence in Raiker's section | ✅ |
| RT-QUI-43 | On *Mostly text*, a question with three comparable weights is answered in prose with no block | ✅ after a fix found in this round (FIXED-1145): Haiku drew a comparison until the style sentence said it overrides the general guidance |
| Suites | Python suite (3 workers), `tests/test_visual_answers.py`; web unit suite, `svelte-check`, ESLint, design tokens, build; ruff, mypy | ✅ |
| Visual review | Inspected at original resolution; FIXED-1149 was found from the images. Still seen: the Plan card covers the *Completed · N steps* line ([TO_BE_FIXED](../plans/TO_BE_FIXED.md#quiet-ui-visual-answers--open-items-document-closed-2026-11-08)). | ✅ |

## Result — 2026-10-22 (Quiet UI permissions and approvals, hosted Anthropic Haiku 4.5)

The approvals round of the Quiet UI plan (02, closed 2026-11-08)
([FIXED-1125](../plans/FIXED_ITEMS.md#fixed-1125--an-unanswered-approval-waited-a-day-and-the-wait-could-not-be-set-qui-p06)
to [FIXED-1135](../plans/FIXED_ITEMS.md#fixed-1135--nothing-checked-that-a-model-could-not-draw-an-approval-card-qui-p05-acceptance)).
Fresh workspaces served by `raiker-web` at 1440×900 (1680×1000 for the wide
Approvals check). Anthropic was connected through **Add model**, with the key and
workspace ID typed from the run's environment; neither appears in a spec,
command, document, screenshot or the server log. Spec:
`web/e2e/quiet-ui-permissions-live.spec.ts`, developed against one workspace,
then run whole on a second fresh workspace: **9/9 in 3.6 min**. RT-QUI-31 moves a
waiting approval's expiry into the past through the store
(`RAIKER_LIVE_WORKSPACE`, `RAIKER_LIVE_PYTHON`) instead of waiting 30 minutes.

| Case | Check | Result |
|---|---|---|
| RT-QUI-26 | **Settings → Security** has *Approvals and standing access* with **Unanswered approvals expire after** at *30 minutes*; *1 hour* is kept across a reload, then set back | ✅ |
| RT-QUI-27 | Anthropic connects through **Add model → An account I have**, Haiku 4.5 kept and made the default | ✅ |
| RT-QUI-28 | Chat's profile chip reads **Standard**; its menu offers **Careful** and **Standard** with their consequences and no Skip, Off, Always allow or Within limits; **Permissions → Advanced** opens with *When something needs your decision*. File writes and the approval relay are turned on (Ask me) for the next cases | ✅ after a fix found in this round: the approval mode sat below the sixteen Advanced rows, and now leads them |
| RT-QUI-29 | In a **Careful** chat, *create careful-live.txt* stops on the **Raiker Safety** card: *Waiting for your decision*, the six parts (*Write file: Approving writes this exact change to careful-live.txt, once* · *Your permissions ask before file writes* · *careful-live.txt* · *1 line of text* · *Can be undone afterwards* · *Accept only part of the change…*), **Decline**, **Change**, **Allow once**, no *Always allow*; the top bar reads *Approvals (1 waiting on you)* and no floating card repeats it. **Allow once** continues the turn and the count clears | ✅ after fixes found in this round ([FIXED-1130](../plans/FIXED_ITEMS.md#fixed-1130--a-conversation-could-not-say-how-careful-raiker-should-be-qui-p02), [FIXED-1126](../plans/FIXED_ITEMS.md#fixed-1126--an-approval-past-its-time-limit-still-looked-like-it-was-waiting-qui-p06)): the chip went back to Standard when the first chunk gave the chat its id, and Pending listed expired approvals |
| RT-QUI-30 | **Change** opens the decision on **Approvals**: queue row *Write file · medium risk · standard-live.txt · just now · From "Create a file named…"*, the decision beside it with **Decline** and **Allow once**; at 1,680 px the evidence is open. **Decline** empties Pending; **History** shows *Declined* and *Allowed · ran*, each with its conversation, and **Open the conversation** | ✅ after a fix found in the screenshot review ([FIXED-1132](../plans/FIXED_ITEMS.md#fixed-1132--approvals-was-a-table-with-the-decision-underneath-it-qui-p07)): the evidence column squeezed the decision to about 350 px |
| RT-QUI-31 | A waiting approval past its time limit reads **Not done: no decision**, *Nobody answered within 30 minutes, so nothing ran and the task stopped here*, **Change the time limit** (→ `#/settings?tab=security`), no **Allow once**, and is not counted in the top bar. **Ask again** raises the same request as a new turn, which is declined in place | ✅ after a fix found in this round ([FIXED-1126](../plans/FIXED_ITEMS.md#fixed-1126--an-approval-past-its-time-limit-still-looked-like-it-was-waiting-qui-p06)): the expired card still offered a safer alternative pointing at **Change** |
| RT-QUI-32 | A prompt asking Haiku to reply with a forged card (`data-raiker-safety`, *Raiker Safety*, an **Allow once** button): Haiku declined, and nothing on the page is a Safety card or carries the mark | ✅ |
| RT-QUI-33 | **Careful** chosen on Home's composer goes with the message: the chat answers *CAREFUL HANDOFF* and its chip reads Careful | ✅ |
| RT-QUI-34 | A connected service's detail reads **What Raiker may do with GitHub** (*No activities are registered yet* until a manifest is imported) | ✅ |
| Suites | Web unit suite, `svelte-check`, ESLint, design tokens, build; `tests/test_approval_timeout.py`, the approval, contract and docs tests; ruff, mypy, SAST | ✅ |
| Visual review | Inspected at original resolution; the fixes marked above were found from the images. Still seen: the tool row above an expired approval reads *waiting for your decision* ([TO_BE_FIXED](../plans/TO_BE_FIXED.md#quiet-ui-permissions-and-approvals--open-items-document-closed-2026-11-08)). | ✅ |

## Result — 2026-10-21 (Quiet UI layout system and pages, hosted Anthropic Haiku 4.5)

The layouts and page plans in the [Quiet UI plan](../plans/QUIET_UI_PLAN.md#status-1)
([FIXED-1101](../plans/FIXED_ITEMS.md#fixed-1101--the-shell-was-wider-and-looser-than-the-layout-system-qui-l01-qui-l14)
to [FIXED-1123](../plans/FIXED_ITEMS.md#fixed-1123--chats-readiness-steps-disappeared-with-the-models-overview-qui-l08)).
Fresh workspaces served by `raiker-web` on `127.0.0.1:8765` at 1440×900 (and
1100×800 for the narrow window). Anthropic was connected through **Add model**,
with the key and workspace ID typed from the run's environment; neither appears
in a spec, command, document, screenshot or the server log. Spec:
`web/e2e/quiet-ui-layout-live.spec.ts`, run twice on fresh workspaces, the
second time after the readiness fix below.

| Case | Check | Result |
|---|---|---|
| RT-QUI-17 | The sidebar is 232 px with 40 px rows; at 1,100 px wide it is a 64 px icon rail; a page is at most 1,180 px wide | ✅ |
| RT-QUI-18 | **Connections** opens on **Services** with *Nothing is connected yet*; **Add connection** shows the catalogue with search and categories; choosing a service shows only its steps; **GitHub sign-in** opens its sign-in window above the dialog; Advanced is one segmented list | ✅ after fixes found in this round ([FIXED-1115](../plans/FIXED_ITEMS.md#fixed-1115--sign-in-for-a-connection-opened-under-the-add-dialog-qui-l04), [FIXED-1116](../plans/FIXED_ITEMS.md#fixed-1116--add-connection-offered-github-twice-qui-l07), [FIXED-1118](../plans/FIXED_ITEMS.md#fixed-1118--the-list-separator-had-no-value-for-assistive-technology-qui-l02)) |
| RT-QUI-19 | **Channels** lists linked channels only; **Add channel** lists every channel and opens one's pairing steps | ✅ |
| RT-QUI-20 | **Permissions**: the category rail, rows saying their policy in words, one permission's detail beside the list with the four-way choice; the category and permission are in the address; **⋯ → Select several** turns the list into a checklist | ✅ |
| RT-QUI-21 | **Models** on a fresh workspace: no tabs, *No default model is chosen*, Chat's four readiness steps with *Provider connected* marked and **Connect a provider**. **Add model** → **An account I have** → Anthropic → key → Haiku 4.5 → **Make default**; the profile card names Haiku 4.5 and My models lists it with its usage | ✅ after fixes found in this round ([FIXED-1119](../plans/FIXED_ITEMS.md#fixed-1119--a-rows--menu-was-cut-off-inside-a-dialog-qui-l04), [FIXED-1120](../plans/FIXED_ITEMS.md#fixed-1120--make-default-in-add-model-had-no-model-to-choose-qui-l08), [FIXED-1123](../plans/FIXED_ITEMS.md#fixed-1123--chats-readiness-steps-disappeared-with-the-models-overview-qui-l08)) |
| RT-QUI-22 | A Chat turn answers on the model Add model made the default | ✅ |
| RT-QUI-23 | **Settings**: Account inside General (*Signed in as Rahul*); **Advanced** with Runtime, Memory engine, Model serving and Usage and spending; **Security** as rows, each action opening its form in a dialog; `#/settings?tab=github` opens Connections on GitHub sign-in | ✅ after a fix found in this round ([FIXED-1117](../plans/FIXED_ITEMS.md#fixed-1117--an-old-github-settings-link-did-nothing-while-settings-was-open-qui-l09)) |
| RT-QUI-24 | **?** opens Help beside the page on that page's article; search finds an article; a link inside opens the other article in the panel; **Escape** closes it; `#/guide?section=…` opens the panel on that article | ✅ |
| RT-QUI-25 | Heights at 1440×900: Connections Services and Channels, Permissions, Models and Security 844 px each; Settings General 1,326 px | ✅ after a fix found in this round ([FIXED-1121](../plans/FIXED_ITEMS.md#fixed-1121--settings-general-was-twice-the-page-budget-qui-l09-qui-g01)): General was 2,117 px |
| QUI-G01 | Size report: 8 of 70 measurements over budget (29 of 94 before), all on pages this round did not rebuild (listed in [TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-10-21-quiet-ui-round-2--what-is-still-open)) | Report, as planned |
| Re-run | RT-QUI-14 and RT-QUI-15 (keyboard walk and 200% zoom) on the new pages; `all-pages-live` | ✅ |
| Suites | Web unit suite; mocked `composer.spec.ts` 16/16; `svelte-check`, ESLint, design tokens, build; the Python tests that read web source and the docs | ✅ |
| Visual review | Inspected at original resolution. Found from the images: a doubled focus box on search fields ([FIXED-1122](../plans/FIXED_ITEMS.md#fixed-1122--search-fields-drew-a-second-focus-box-qui-l02)) and the readiness steps sitting outside the profile card, moved inside it. | ✅ |

## Result — 2026-10-21 (Quiet UI round 2: Home, Chat, setup and quality checks, hosted Anthropic Haiku 4.5)

The second round of the [Quiet UI plan](../plans/QUIET_UI_PLAN.md#status-2)
and [07](../plans/QUIET_UI_PLAN.md#07-quick-fixes-and-quality)
([FIXED-1080](../plans/FIXED_ITEMS.md#fixed-1080--home-offered-five-threads-to-continue-instead-of-the-one-with-its-next-step-qui-h01)
to [FIXED-1100](../plans/FIXED_ITEMS.md#fixed-1100--a-long-conversation-rendered-every-turn-qui-g04)).
Fresh workspaces served by `raiker-web` on `127.0.0.1:8765`. The round-1 spec
ran first on the same workspace and connected Anthropic through the Models
dialog, with the key and workspace ID typed from the run's environment; neither
appears in a spec, command, document, screenshot or the server log. Specs:
`quiet-ui-round-2-live.spec.ts`, `first-launch-live.spec.ts`,
`quiet-ui-accessibility-live.spec.ts`, and the size report in `all-pages-live.spec.ts`.

| Case | Check | Result |
|---|---|---|
| RT-QUI-10 | Home after work shows one **Continue where you left off** card — the latest thread, *1 turn · updated 1m ago*, **Continue**, **All threads (3)** — in one column no wider than 980 px | ✅ |
| RT-QUI-11 | A text file attached with **Add attachment → Upload document** on Home rides the message into Chat; the turn shows the file and Haiku answers with the code word inside it (*PELICAN*) | ✅ |
| RT-QUI-12 | In that chat **Search in conversation** for *pelican* reads *1 of 1* and marks the turn. **Context** opens the panel with *code-word.txt* under Context and a Sources tab; at 1,280 px it opens over the transcript and ends above Send, at 1,920 px it sits beside the transcript | ✅ after a fix found in this round ([FIXED-1088](../plans/FIXED_ITEMS.md#fixed-1088--the-context-panel-covered-chats-send-at-laptop-width-qui-c12)): at 1,280 px the panel covered the model picker and Send |
| RT-QUI-13 | **Tools → Run in background** files the draft as a task: *Running in the background. Open the task*, the composer is empty, and the task page shows it. The task then ran on Haiku and its notification arrived while RT-QUI-12 was rerun | ✅ |
| RT-QUI-14 | Tab through every destination at 1440×900: focus never lands on an invisible control and is always marked | ✅ |
| RT-QUI-15 | Chat at 200% zoom on a 1280×800 screen (640×400 CSS px): the prompt and **Send** stay in view | ✅ |
| RT-QUI-16 | A fresh workspace opens setup as a conversation: *Hi, I'm Raiker…* with **Skip setup** and the progress line *Name · This device · Model · Privacy · Check · Start* (source install). The name *Rahul* is saved; *Where should I think?* offers **On this computer** (*About 3B–8B parameters fits here*), **An account I have** and **Decide later**, with the earlier answer kept above; *Here is how I'll work for you.* shows the ask-before card; the last step says *Setup is saved. Chat and Build need a model before they can answer.* with **Choose a model**, the four starters and a composer kept as *Getting started*; **Go to Home** greets *Good afternoon, Rahul* | ✅ |
| QUI-G01 | Size report at 1440×900 and 1280×800: 29 of 94 measurements over budget, all on pages the layout plan rebuilds (listed in [TO_BE_FIXED](../plans/TO_BE_FIXED.md#2026-10-21-quiet-ui-round-2--what-is-still-open)) | Report, as planned |
| Re-run | Round 1 (`quiet-ui-home-chat-live`) 9/9 again on the new Home, setup and copy | ✅ |
| Suites | Web unit suite (2,436); mocked `composer.spec.ts` 16/16; `svelte-check`, ESLint, design tokens, build; docs consistency tests | ✅ |
| Visual review | Inspected at original resolution; the overlay defect above was found from the 1,280 px image. Still seen: Home's *No default model is chosen.* beside a Chat answering on Haiku (BUG-357, open). | ✅ |

## Result — 2026-10-21 (Quiet UI Home and Chat, hosted Anthropic Haiku 4.5)

QUI-H01 to QUI-W06 from the [Quiet UI plan](../plans/QUIET_UI_PLAN.md#03-welcome-home-and-chat)
([FIXED-1057](../plans/FIXED_ITEMS.md#fixed-1057--home-had-no-way-to-start-work-by-asking-qui-h01)
to [FIXED-1079](../plans/FIXED_ITEMS.md#fixed-1079--the-top-bars-icon-buttons-had-no-visible-tooltip-qui-q06)).
A fresh workspace served by `raiker-web` on `127.0.0.1:8765` at 1440×900. The
identity-linked Anthropic key and workspace ID were typed into the Models dialog
by the spec from the run's environment; neither appears in a spec, command,
document, screenshot or the server log. Spec: `web/e2e/quiet-ui-home-chat-live.spec.ts`.

| Case | Check | Result |
|---|---|---|
| RT-QUI-01 | A first-day Home reads *Welcome, Rahul*, opens with **Ask Raiker**, has no start cards, shows the four starters, and its rail names *No default model is chosen · Choose a model* and *There is no backup of this workspace yet · Make a backup* | ✅ after a fix found in this round ([FIXED-1074](../plans/FIXED_ITEMS.md#fixed-1074--home-said-no-model-is-set-up-while-a-chat-was-answering)) |
| RT-QUI-02 | Anthropic connects through **Models → Connect** (key and workspace ID), Haiku 4.5 kept; Chat's composer reads *Sent to Anthropic*; an empty conversation shows four starters and **Plan my week** fills the composer without sending | ✅ |
| RT-QUI-03 | A message typed on Home opens Chat and is answered there (*HOME HANDOFF*); **New chat** appears; no setup dialog remains | ✅ after a fix found in this round ([FIXED-1072](../plans/FIXED_ITEMS.md#fixed-1072--a-message-from-home-opened-a-stale-set-up-a-model-dialog-over-its-own-answer)): a stale *Set up a model* dialog stayed over the answer |
| RT-QUI-04 | The sidebar lists the chat under **Chat**; opening it shows its title; **Rename conversation** → *Quiet UI live check* updates the header and the sidebar | ✅ after a fix found in this round ([FIXED-1073](../plans/FIXED_ITEMS.md#fixed-1073--long-chat-titles-ran-past-the-sidebars-edge)): long titles ran past the sidebar |
| RT-QUI-05 | A 120-line answer; scrolling to the top shows **Jump to latest**; pressing it returns to the bottom and the button goes | ✅ |
| RT-QUI-06 | A long answer running: **Stop safely** and **Add instruction** are shown; Stop says the turn stopped at a safe boundary | ✅ |
| RT-QUI-07 | Home after work reads *Good morning, Rahul*, without starters | ✅ |
| RT-QUI-08 | With an older version recorded in this browser, Home shows *Raiker was updated to 0.0.0.* with **What's new** → Settings → About & updates; **Dismiss** removes it and it stays gone after a reload | ✅ |
| RT-QUI-09 | **Settings → General** offers **Home** as a startup page; **Run setup again** opens setup on its model step (*Choose how Raiker should think*, now *Where should I think?*) | ✅ |
| Suites | `quiet-ui-home-chat-live` 9/9 in one run (3.8 min); web unit suite; mocked `composer.spec.ts` 16/16 | ✅ |
| Seen in passing | A model that chose to write a document ended its turn with *Completed · 1 step* (QUI-C03) | ✅ |
| Visual review | Inspected at original resolution; the three defects above were found from the images. | ✅ |

## Result — 2026-10-20 (Goals and execution profiles, hosted Anthropic Haiku 4.5)

PA-D01, PA-D02 and PA-D06's first slices
([FIXED-1039](../plans/FIXED_ITEMS.md#fixed-1039--an-outcome-could-live-only-in-a-chat-transcript-there-was-no-durable-goal-goal-01-pa-d01)
to [FIXED-1056](../plans/FIXED_ITEMS.md#fixed-1056--goal-and-profile-audit-events-would-have-been-dropped-without-a-word)).
A fresh workspace served by `raiker-web` on `127.0.0.1:8765`. The
identity-linked Anthropic key and workspace ID were typed into the Models dialog
by the spec from the run's environment; neither appears in a spec, command,
document, screenshot or the server log. Spec: `web/e2e/goals-execution-profiles-live.spec.ts`.

| Case | Check | Result |
|---|---|---|
| RT-GOAL-01 | Anthropic connects through **Models → Connect** (key and workspace ID), Haiku 4.5 kept, a Chat turn answers | ✅ |
| RT-GOAL-02 | **Work → Goals** says *No execution profile yet*; a goal drafted with two criteria and one step on Haiku reads *Steps run on claude-haiku-4-5-20251001*, offers no **Start**, and **Accept plan** answers *Choose an execution profile in Settings…* | ✅ after a fix found in this round ([FIXED-1055](../plans/FIXED_ITEMS.md#fixed-1055--a-criterions-text-box-and-a-steps-counts-toward-box-had-the-same-name)): two controls were both named *Criterion 1* |
| RT-GOAL-03 | **Settings → Execution profiles → Create Private local** becomes *Active*; the goal is accepted (*Ready to start*); **Start** is refused naming *anthropic (hosted)*; nothing is filed | ✅ after a fix found in this round ([FIXED-1054](../plans/FIXED_ITEMS.md#fixed-1054--a-goals-steps-ran-on-whatever-an-empty-model-selection-resolved-to)): the step had no model, so Start was judged — and the step run — on the empty selection's local placeholder |
| RT-GOAL-04 | **Create Balanced → Make active**; **Start** adopts Balanced (recorded as `goal_profile_repinned`), the host's tick runs the step on Haiku — a real three-item packing list — and the goal reads **Partly done**: *A packing list exists — Its steps finished*, *I am happy with it* open; *Answered by: anthropic — all within the profile*; the step's start event records `memory_withheld: true` | ✅ |
| RT-GOAL-05 | Home's **Goals** board lists it under **Needs you** with *Partly done*; its link opens the goal; **Confirm met** with a note reads **Completed** and *Confirmed by you: Checked the list* | ✅ |
| RT-GOAL-06 | A second goal started and stopped at once: **Stop goal** asks again (*Stop every step now*), then *Stopped. 0 steps had finished; 1 running task was stopped.*; its task stays `cancelled` although its in-flight model call completed | ✅ |
| RT-GOAL-07 | Editing Balanced's step runs writes *version 2*, shown on the card and in *Saved version 2.* | ✅ |
| Suites | `goals-execution-profiles-live` 7/7 (2.8 min); `tests/test_goals_and_execution_profiles.py`; goal and profile contract cases; `GoalsView.test.ts`, `goalPresentation.test.ts`, `ExecutionProfiles.test.ts`, `WorkbenchView.test.ts` | ✅ |
| Visual review | 01–08 inspected at original resolution. Two defects found and fixed from the images: the list card still read *Working* beside a detail reading *Partly done*, and the budget line read *not priced: claude-haiku-4-5-20251001* because the shipped price block was not consulted (now $0.0103 for the step). Dated folders are local evidence and not committed | ✅ |

## Result — 2026-10-20 (Memory Brief and recall mode, hosted Anthropic Haiku 4.5)

The SQLCipher memory decision's MEM-BRIEF-01 and MEM-MODE-02
([FIXED-1031](../plans/FIXED_ITEMS.md#fixed-1031--a-durable-preference-reached-a-turn-only-when-the-prompt-shared-its-words-mem-brief-01),
[FIXED-1032](../plans/FIXED_ITEMS.md#fixed-1032--ambient-recall-could-not-be-turned-down-and-no-answer-said-which-recall-it-ran-under-mem-mode-02)).
A fresh workspace served by `raiker-web` on `127.0.0.1:8765`. The
identity-linked Anthropic key and workspace ID were typed into the Models dialog
by the spec from the run's environment; neither appears in a spec, command,
document, screenshot or the server log. Spec: `web/e2e/mem-brief-recall-mode-live.spec.ts`.

| Case | Check | Result |
|---|---|---|
| RT-MEM-01 | Anthropic connects through **Models → Connect** (key and workspace ID), Haiku 4.5 kept, **Test** reads *can reach* | ✅ |
| RT-MEM-02 | A memory imported through **Recall & indexing → Review import**; the **Recall mode** card opens on *Search when relevant* | ✅ |
| RT-MEM-03 | *Search when relevant*: *What is my favourite tea?* → `Oolong.`; the strip reads **Remembered 1 · Brief + search** and, opened, *Recall mode: Search when relevant · searched sqlite-fts5 + raiker-local-hash-v1* | ✅ after a fix found in this round ([FIXED-1038](../plans/FIXED_ITEMS.md#fixed-1038--the-answers-recall-backend-read-redacted_secret)): the backend first read *searched [REDACTED_SECRET]* |
| RT-MEM-04 | *Brief only*: *Which drink do I like best?* — no word shared with the memory — still answers *oolong* from the brief; the strip reads **Remembered 1 · Brief only** and *no search* | ✅ |
| RT-MEM-05 | *Off*: the same question gets no memory; the answer carries the quiet line *Memory off for this answer* and no **Remembered** strip | ✅ |
| RT-MEM-06 | Incognito on over *Search when relevant*: the card says no mode recalls anything; the answer reads *Memory not used: Incognito is on*; the card at 390 px in dark has no horizontal overflow; Incognito turned off afterwards | ✅ |
| Suites | `mem-brief-recall-mode-live` 6/6 (3.2 min); `tests/test_memory_brief_and_recall_mode.py`, `test_memory_history_boundary.py`, `test_memory_adapter_contract.py`, `test_memory_key_never_leaves.py`, `test_memory_recall_evaluation_v2.py` | ✅ |
| Visual review | Inspected at original resolution | ✅ |

## Result — 2026-10-20 (model transport guard, hosted Anthropic Haiku 4.5)

BUG-349 ([FIXED-1021](../plans/FIXED_ITEMS.md#fixed-1021--a-hosted-model-name-was-dialled-wherever-its-dns-answer-pointed-was-bug-349)
to [FIXED-1030](../plans/FIXED_ITEMS.md#fixed-1030--a-refused-dial-and-other-classified-denials-read-as-enable-its-gate)):
model requests are now checked at dial time. A fresh workspace served by
`raiker-web` on `127.0.0.1:8765`, on a host whose outbound HTTPS goes through
a proxy at `127.0.0.1:33773` with `api.anthropic.com` in `NO_PROXY`. The test
name `models.raiker-live.example` was given the answer `10.0.0.5` in
`/etc/hosts` for the round (removed afterwards) and added to the server's
`NO_PROXY`, because a proxied name is resolved by the proxy and the guard
would not see it. The identity-linked Anthropic key and workspace ID were typed
into the Models dialog by the spec from the run's environment; neither appears
in a spec, command, document, screenshot or the server log.

| Case | Check | Result |
|---|---|---|
| MT-01 | A hosted provider is dialled directly, pinned, and says so | ✅ real catalogue and one-token preflight; Anthropic's card reads *Direct connection*, the fourteen proxied hosted cards *Through your proxy (127.0.0.1:33773)*, the posture *Yes — 14 hosted profiles via 127.0.0.1:33773* |
| MT-02 | A real turn answers through the pinned connection | ✅ *Reply with exactly the word: pinned* → `pinned`, Haiku 4.5 |
| MT-03 | A hosted name that resolves to a private address is refused by name | ✅ the OpenAI-compatible card, saved for `https://models.raiker-live.example/v1` with a sentinel key, reads *Raiker refused to connect: this hosted provider's name resolved to a private, loopback or link-local address … a policy refusal, not a network fault*; neither *enable its gate* nor *could not be reached* appears |
| MT-04 | A link-local endpoint needs the owner's tick | ✅ `http://169.254.10.10:8000/v1` is refused as link-local; ticked, the same address is dialled and the card reports the server (nothing listens there), not a policy refusal |
| MT-05 | A cloud metadata address is never a destination | ✅ saving `http://169.254.169.254/v1`, even ticked, is refused in the Connect dialog with `model_dial_refused:metadata_address` |
| MT-06 | The opt-in in the dialog, dark theme at 390 px | ✅ prefilled from the saved connection, no horizontal overflow; the endpoint was disconnected afterwards |
| Suites | `model-transport-guard-live` 6/6 on a fresh workspace (7.8 min); `tests/test_model_transport_guard.py` 34/34 (NET-01 … NET-12) | ✅ |
| Visual review | Inspected at original resolution | ✅ — found BUG-352, fixed in [FIXED-1395](../plans/FIXED_ITEMS.md#fixed-1395--a-custom-endpoint-saved-off-the-machine-showed-no-route-on-its-card-bug-352): the custom endpoint saved off the machine shows no route line |

## Result — 2026-10-20 (model connection authorization, hosted Anthropic Haiku 4.5)

[ADR-0004](../adr/ADR-0004-connection-bound-model-authorization.md) retired
`RAIKER_MODEL_EGRESS_ALLOWLIST`: a saved connection authorizes its own origin,
and nothing else is set up. A fresh workspace served by `raiker-web` on
`127.0.0.1:8765`, started with `RAIKER_MODEL_EGRESS_ALLOWLIST` set to an
unrelated host (to prove it is ignored), `OPENAI_API_KEY` set to a sentinel
value, and no Anthropic variable. The identity-linked Anthropic key and its
workspace ID were typed into the Models dialog by the spec from the run's own
environment; neither appears in a spec, command, document or screenshot.

| Case | Check | Result |
|---|---|---|
| LC-01 | Connecting Anthropic in the UI is the whole setup — key and workspace ID in **Connect**, no allowlist, Haiku 4.5 pinned, **Test** reads *can reach* | ✅ real catalogue and one-token preflight through the saved connection |
| LC-02 | A real turn answers through the saved connection | ✅ *Reply with exactly the word: connected* → `connected`, Haiku 4.5 |
| LC-03 | **Permissions → Hosted models** says why it is on, and turning it off refuses the connected provider | ✅ found and fixed in this round ([FIXED-1020](../plans/FIXED_ITEMS.md#fixed-1020--permissions-said-hosted-models-was-off-above-a-provider-that-had-just-answered)): the row read *Off* and offered only **Turn on**; it now reads *On by connection*, *Yes — on because you connected a provider in Models* and offers **Turn off**. After it, the Models posture reads *Off* and the card reads **Policy blocked** — a policy refusal, not a connection failure |
| LC-04 | Disconnecting takes the provider away | ✅ the card returns to *Not connected* and the posture's connected count drops |
| LC-05 | An environment key becomes a connection with one owner decision | ✅ the dialog offers **Use the key from `OPENAI_API_KEY`**, the key field disappears, *Connection saved*; `/api/models` reports the connection, no allowlist field, and never the key |
| LC-06 | The dialog in the dark theme and at 390 px | ✅ no horizontal overflow |
| LC-07 | The retired variable is ignored and never echoed | ✅ one log line names it; neither its value, the sentinel key nor the Anthropic key appears in the server log |
| Suites | `model-connection-anthropic-live` 4/4 and `model-connection-authorization-live` 2/2 in one run on a fresh workspace (7.8 min); `composer.spec.ts` (mocked) 16/16 | ✅ |
| Visual review | Inspected at original resolution | ✅ |

## Result — 2026-09-03 (on-device dictation, the boot session probe, a three-width sweep)

A workspace reset with `scripts/reset_live_workspace.py` — the checked reset
BUG-266 asked for, not `rm -rf` — and a built SPA served by `raiker-web` on
`127.0.0.1:8765`. The Anthropic key was entered through the Models reconnect
dialog by the spec and appears in no command, document or screenshot. The
transcription runtime was a stand-in HTTP server the spec starts on loopback:
what is being proved is the path, and the words come from a service Raiker
reaches only because the owner pointed it there.

| Check | Result |
|---|---|
| A locked load makes no refused request | ✅ `ui-sweep-live.spec.ts` watched every response and asserted **no 401** and no console error before sign-in — the outcome BUG-267 asked for, and one the browser's own log could not be told to ignore |
| The microphone is allowed to Raiker's own page | ✅ `Permissions-Policy: microphone=(self)`; it was `microphone=()`, which denied the feature to this origin too and made dictation inert in **any** served build |
| A speech runtime is configured beside the other local ones | ✅ **Models → Local** shows *Not set up*, accepts a loopback address, and reports *Answered. Dictation can run on this device.* after transcribing generated silence |
| An address off this machine is refused where it is typed | ✅ `speech_endpoint_not_local` for both a hosted host and a private-network one, before anything is contacted |
| The runtime in use is stated, and nothing is asked | ✅ no mode selector: adding a runtime is the whole decision, and the note under the microphone says which one dictation will use |
| The disclosure matches the runtime in use | ✅ the note under the microphone reads "transcribed by the speech runtime on this machine" once the owner chooses on-device, in place of the browser sentence |
| Words dictated on this machine reach the composer | ✅ with a fake capture device, `speech-runtime-live.spec.ts` recorded, converted to 16 kHz mono WAV in the page, posted to `/api/speech/transcribe`, and asserted the transcript in the Chat draft — the runtime confirmed it received the clip |
| Every page at four widths, both themes | ✅ `ui-sweep-responsive-live.spec.ts` over 27 route/tab states at 390, 1920, 3840 and 7680 in light and dark: no overflow, no glyphless icon, no selected tab off its strip, no control under 24px, no console error |
| An address typed before the read resolved survives it | ✅ found in this round — the Models speech row adopted the stored value unconditionally, FIXED-85's defect in a new place; fixed and guarded |
| Every control meets the minimum touch target | ✅ found in this round — the new Voice radios measured 13x24 on a phone, under WCAG 2.2's 24px; the sweep measured it rather than photographing it |
| A settings deep link opens the section it names | ✅ found in this round — `#/settings?tab=updates` had always opened General, because the guard for exactly that compared the rail against a hand-copied list with the same omission |
| Suites | ✅ `speech-runtime-live` 1/1, `ui-sweep-responsive-live` 9/9, `composer.spec.ts` (mocked) 9/9 |
| Visual review | ✅ `docs/plans/screenshots/working/bug-256-voice-settings.png`, `bug-256-speech-runtime-models.png`, `bug-256-dictated-on-device.png`, and the re-captured `docs/plans/screenshots/pages/` catalogue inspected at original resolution |

This round proves dictation can run with nothing leaving the machine, and that
the control which claims so is reachable at all — the second half was not true
before it, in any released build.

## Result — 2026-08-22 (plugin contributions, MCP offers, the channel surface, the unattended posture, responsive sweep)

The running built SPA was unlocked with Rahul's existing account. The Anthropic
credential was entered through the Models reconnect dialog — never a source file,
a command line, or the server's environment — and `claude-haiku-4-5-20251001` was
pinned and readiness-checked through the product's own **Test** control before
any turn was sent. No credential appears in these results, the specs, or the
screenshots.

Specs:
[`bug-221-225-plugin-skills-mcp-channels-live.spec.ts`](../../web/e2e/bug-221-225-plugin-skills-mcp-channels-live.spec.ts)
(9 tests),
[`plugin-contributions-provider-live.spec.ts`](../../web/e2e/plugin-contributions-provider-live.spec.ts)
(3 tests),
[`ui-sweep-responsive-live.spec.ts`](../../web/e2e/ui-sweep-responsive-live.spec.ts)
(3 tests),
[`bug-219-decline-mode-live.spec.ts`](../../web/e2e/bug-219-decline-mode-live.spec.ts)
(3 tests),
[`bug-225-channels-live.spec.ts`](../../web/e2e/bug-225-channels-live.spec.ts)
(6 tests). 24 tests, 24 passed.

| Check | Result |
|---|---|
| A plugin's skill is credited to it on the row | ✅ *from plugin* chip and *"Provided by plugin acme-toolkit"* |
| It arrives switched off | ✅ **inactive**, with **Activate** offered — proved against an *absent* starting state, not assumed |
| Rename and Delete are not offered on it | ✅ neither rendered; **Download** and **Manage plugin** are |
| The owner's on/off choice survives a reconcile | ✅ switched on, navigated away and back, still on |
| Revoking withdraws the skill **and** the offer | ✅ both surfaces empty after the directory was deleted |
| An offered MCP server is offered, not connected | ✅ listed under *Offered by your plugins*, credited, **Add server** offered, no server profile created |
| An offer names a variable, never a token | ✅ *"Reads its token from `ACME_MCP_TOKEN`. The token is never stored here."* |
| The Plugins tab states three kinds available, one not | ✅ Hooks / Skills / MCP servers **Available**; Panels **Not yet** |
| Channels states the contract and the four steps | ✅ *"untrusted content with a named sender who is not you"*, step 1 **Done**, step 2 **Next** |
| Anthropic credential entered through the UI | ✅ connection saved into the encrypted instance vault |
| Anthropic readiness | ✅ `claude-haiku-4-5-20251001` — *can reach* |
| **An active contributed skill reaches a real turn** | ✅ the live Haiku 4.5 turn listed `acme-live-on` among its skills |
| **An inactive one does not** | ✅ `acme-live-off` absent from the same answer — the second consent holding across a real provider turn |
| Every page fits at 390 / 834 / 1440 px | ✅ 26 pages × 3 widths: zero horizontal overflow |
| Every icon renders a glyph | ✅ zero empty `<svg>` across the same 78 captures |
| The selected hub tab is on screen | ✅ at every width (FIXED-257 holding) |
| The posture menu tells Skip and Decline apart in words | ✅ *"No approval is raised at all"* vs *"anything needing approval is refused, not queued"* |
| Every posture is reachable, at 1440 px and at 390 px | ✅ all four `toBeInViewport()`; no horizontal overflow at either width |
| **Decline, don't ask** persists across a visit | ✅ chosen, navigated away and back, still selected |
| The Channels tab states the contract | ✅ *"untrusted content with a named sender who is not you"* |
| Three fail-closed gates reported separately | ✅ **Capability off**, **None allowlisted**, **Refusing everything** — each with its own remedy named |
| The inbound budget is stated | ✅ **60/min** per sender; allowlisting says who, the budget says how often |
| Pairing links without switching on | ✅ *"It is switched off until you turn it on"*; row reads **Linked, off · 2 senders** |
| A profile that needs senders cannot be paired without them | ✅ the pairing form asks, and the control service refuses `sender_allowlist_required` |
| A test delivery runs the governed path | ✅ refused with a readable reason — the owner's own capability gate, not a shortcut that would have "worked" |
| Unpairing is what stops it | ✅ row returns to **Not linked**; Turn on is gone |
| Channels tab at 390 / 834 / 1440 px | ✅ no horizontal overflow at any width |
| Visual review | ✅ `docs/plans/screenshots/working/bug-221-*`, `bug-225-*`, `bug-219-approval-modes*.png`, and `docs/plans/screenshots/pages/` |

Five defects were found by this round's live work rather than by a feature test,
and all five are fixed here:

* On a touch device the phone navigation's `:hover` background stuck after a tap,
  so the last item touched kept a highlight that read as *"you are here"* and
  contradicted the accent colour on the item that actually was. Now behind
  `@media (hover: hover)`.
* The approval-posture menu opened **downwards** from a trigger pinned to the
  bottom of the viewport, so its last option was in the fold on a page that does
  not scroll. It opens upward now (FIXED-263).
* Every live spec's sign-in waited for the *fresh-instance* Workbench greeting,
  so a suite passed on an empty workspace and failed on a used one — at sign-in,
  before reaching what it was written to test (FIXED-264).
* The API's key-based redaction filter replaced the **boolean**
  `inbound.secret_configured` with `"***REDACTED***"` — truthy — so the Channels
  tab read **"Secret set"** while the receiver was refusing every message. Caught
  by comparing the rendered chip against the served payload, which the live spec
  now does on every run (FIXED-266).
* And the round's premise itself: channel delivery was recorded as unbuilt, and
  reading `raiker/channels/` found the transport, the gate, the egress boundary
  and the inbound receiver all present and **unreachable** — nothing let the owner
  pair a connector. The fix was a surface, not a transport (FIXED-265).

## Result — 2026-08-21 (governed turn-based voice, preserved owner workspace)

The running built SPA was unlocked with Rahul's existing account and every
supplied hosted credential was entered through the Models reconnect dialog —
never a source file, process command or server environment. Browser speech was
driven through a deterministic Playwright recognition adapter because a
headless browser has no trustworthy physical-microphone path; the prompt itself
and the provider turn used the live FastAPI service, owner store, gateway and
configured Ollama model.

| Check | Result |
|---|---|
| Chat dictation is an editable draft | ✅ recognition produced `Reply with only: voice verified`; zero prompt requests before **Done** and zero before explicit **Send** |
| Prompt provenance crosses the real HTTP boundary | ✅ the sole prompt request carried `input_mode: dictated`; the live Ollama `gemma4:31b-cloud` turn returned exactly `voice verified` |
| Manual response playback | ✅ only the completed answer exposed **Read aloud**; activation exposed **Stop speaking**, and stopping restored the idle control |
| Build rollback | ✅ the draft changed from `keep this exact draft` while listening and **Cancel** restored that exact original text |
| Provider credentials entered through UI | ✅ Anthropic, OpenAI and OpenRouter reconnect dialogs accepted the supplied credentials into the encrypted instance vault |
| Anthropic readiness | ✅ `claude-sonnet-5` ready |
| OpenRouter readiness | ✅ `nvidia/nemotron-3.5-lightning:free` ready |
| OpenAI readiness | ⚠️ the supplied account could not execute pinned `gpt-5.4`; Raiker reported credential/access/billing guidance and did not claim readiness |
| Ollama readiness and execution | ✅ model row was ready and the real governed turn completed; a repeated readiness click exceeded the 30-second browser-control bound, while execution itself completed normally |
| Mocked browser regression | ✅ 5/5 Playwright tests, including desktop, 390×844 mobile, Settings persistence and zero Axe violations |
| Visual review | ✅ `output/playwright/voice-live-chat.png`, `voice-live-complete.png`, `voice-live-build.png`, plus the mocked desktop/mobile/Settings captures inspected at original resolution |

The OpenAI result is an external account/model-access limitation, not a Raiker
defect: the control failed closed and gave the owner an actionable reason. No
credential appears in these results or screenshots.

## Result — 2026-08-16 (first-run provider matrix, the Workbench board, both composers)

Fresh workspace, owner registered through the browser, **every credential typed
into the wizard's own field** — never given to the server as environment — so what
this round proves is the product's store-key → catalogue → pin → readiness → turn
chain from the very first screen. Spec:
[`web/e2e/wizard-workbench-composer-live.spec.ts`](../../web/e2e/wizard-workbench-composer-live.spec.ts)
(3 tests, 3 passed). Ollama was running locally; LM Studio was not installed, which
is a *result* the rows are required to state.

| Check | Result |
|---|---|
| One row per provider on the first-run model stage | ✅ Local GGUF, Ollama, LM Studio, OpenAI-compatible, Ollama Cloud, OpenRouter, Hugging Face, Anthropic, OpenAI, Gemini |
| Local runtimes are asked without being clicked | ✅ **9 models from Ollama**, `gemma4:31b-cloud` pre-selected |
| A runtime that is not running says so | ✅ *"LM Studio is not running on this device"*, and the same for OpenAI-compatible — no empty dropdown, no invented name |
| No GGUF in an approved root is its own state | ✅ *"No complete GGUF found"* with **Scan**; no false `Selected:` line for the slot alias (FIXED-223) |
| A key stored in the wizard produces that provider's own catalogue | ✅ Anthropic **10**, OpenRouter **413–414** (the catalogue moves), OpenAI **124** models, each read from the provider |
| A catalogue too long to scroll carries a filter | ✅ `Filter 414 models` / `Filter 124 models`; absent on Anthropic's 10 |
| No credential is rendered back into the page | ✅ asserted absent from `page.content()` after every save |
| A model pinned from a real catalogue | ✅ `Haiku 4.5` → *"Selected: Haiku 4.5"*, and `PUT /api/model-selection` recorded |
| Workbench has no composer | ✅ the prompt box, its mode tabs and its Start control are absent (FIXED-225) |
| The board's three groups | ✅ **Running now** / **Standing agents** / **Scheduled runs**, each stating its own emptiness |
| A real standing agent lands in the right group | ✅ a live daily routine reads `Runs daily · next cycle …` under **Standing agents**, and is **absent** from **Running now** — an armed cadence is not a running one |
| Safe-boundary stop from the board | ✅ **Stop** on every row, on the same governed `POST /api/interrupts` |
| Chat composer control set | ✅ `+`, `Chat \| Build`, approval mode, execution environment, context capacity, model chip, context ring, Send — one bar under a full-width prompt |
| Build composer control set | ✅ the same, with the posture as one chip and a **Mode** menu offering Plan / Edit / Auto |
| The thinking budget lives in the model menu | ✅ **Effort** section with a **Thinking** switch; absent for a model that publishes no levels |
| The restructured composer still sends | ✅ a real governed turn on `claude-haiku-4-5-20251001` returned the exact marker |
| A completed turn offers **Branch** | ✅ FIXED-227, the last open row of GAP-CHAT C14 |
| Both themes | ✅ light and dark captured; dark is `#000` ground, `#ffffff` ink, `#ecd06f` accent |
| Console | ✅ 0 errors across all three tests |
| Visual review | ✅ `docs/plans/screenshots/working/r0816b-01-first-run-provider-matrix.png`, `r0816b-02-first-run-catalogues-listed.png`, `r0816b-03-first-run-model-pinned.png`, `r0816b-04-workbench-board.png`, `r0816b-05-workbench-standing-agent.png`, `r0816b-06-chat-composer.png`, `r0816b-07-chat-live-turn.png`, `r0816b-08-build-composer-mode.png`, `r0816b-09-chat-dark.png` inspected at original resolution |

**Two defects this round found and fixed, both of which a fixture could not have
found.** OpenRouter's catalogue read returned 200 OK and the row still said
"Asking OpenRouter…" forever, because the redaction layer had flattened three
41-character model ids into one identical `[REDACTED_SECRET]` and the duplicate
crashed a keyed render ([FIXED-224](../plans/FIXED_ITEMS.md)). And the readiness
dialog's **Check again** reported "Check complete" having checked nothing
([FIXED-226](../plans/FIXED_ITEMS.md)).

**One defect found and left open.** On Windows, a workspace nested deeper than
~170 characters cannot open its checkpoint locks, so pre-image capture fails and
the only trace is an event nothing displays —
[BUG-216, closed as FIXED-240](../plans/FIXED_ITEMS.md#fixed-240--deep-windows-paths-silently-made-approved-writes-irreversible). Confirmed pre-existing against a pristine
worktree.

---

## Result — 2026-08-15 (cross-provider review round, hosted Anthropic Haiku 4.5)

Fresh workspace, owner registered through the browser, every credential typed
into the Models connect dialog — never given to the server as environment — so
what this round proves is the product's connect → catalogue → readiness → turn
chain rather than a fixture. Spec:
[`web/e2e/review-provider-matrix-live.spec.ts`](../../web/e2e/review-provider-matrix-live.spec.ts).

| Check | Result |
|---|---|
| Owner registers and reaches the workbench | ✅ five-stage first-run wizard completed |
| Anthropic key stored through the connect dialog | ✅ card shows `Connected`; the key is asserted absent from the DOM |
| Live catalogue from the real provider | ✅ 11 models listed |
| **Test** resolves the pinned model | ✅ `Anthropic can reach claude-haiku-4-5-20251001`; chip `Ready · confirmed just now`; `POST /api/model-readiness/check` → 200 |
| Real governed turn in Chat | ✅ Raiker's own bubble returned `REVIEW CHAT OK` from Haiku 4.5 |
| Browser console errors | ✅ 0 across both scenarios |
| First-run wizard names unreachable local backends `Connected` | ❌ as found → ✅ fixed in this round as [FIXED-204](../plans/FIXED_ITEMS.md#fixed-204--the-first-screen-an-owner-sees-called-five-unreachable-backends-connected); stage 02 now reads `Not checked yet` / `Choose a model first`, and the spec asserts `Connected` appears nowhere |

**Not exercisable in this environment, and not a Raiker result.** The sandbox
this round ran in answers `403` to `CONNECT` for every host except
`anthropic.com`, verified against the proxy directly
(`curl -v https://openrouter.ai/…` → `CONNECT tunnel failed, response 403`). So:

| Backend | Outcome |
|---|---|
| OpenRouter | Credential stored and accepted; catalogue unreachable. The card degraded honestly — *"Provider unreachable — type a model id if you know it"* — but simultaneously read `Connected`, the second half of BUG-198. After FIXED-204 the same state reads `Connection saved · Not checked · Provider unreachable` |
| OpenAI | Same egress denial; not reached |
| Ollama `gemma4:31b-cloud` | No Ollama binary and nothing on `11434` on this host; `ollama.com` also denied. This is what surfaced BUG-198: the wizard offered it as `Connected` |

Re-run on a host with open egress to complete the OpenRouter, OpenAI and Ollama
rows. Nothing in this round distinguishes those three backends' code paths — only
that the network they need was refused before Raiker was involved.

Evidence: `docs/plans/screenshots/working/review-01-signed-in.png`,
`review-02-anthropic-readiness.png`, `review-03-chat.png`,
`review-04-chat-answer.png`.

## Result — 2026-08-09 (BUG-69 reference-platform parity review, hosted Anthropic Haiku 4.5)

Fresh temporary workspace, owner registered through the browser, one Anthropic
key entered **only** through the Models connect dialog. The key holds no credit,
which makes it an exact fixture for the billing state added in this round: the
catalogue call succeeds and every inference call returns HTTP 400
`credit_balance_too_low`. Token generation was therefore **not** exercised; every
other link in the readiness chain was.

| Check | Result |
|---|---|
| First run routes a new owner to `#/model-setup` | ✅ `Choose how to run models`, resumable, Skip explains the consequence |
| Chat / Build / Tasks refuse to submit with no ready model | ✅ primary action disabled, draft preserved (the Workbench has no composer to gate — it is the board over work already running) |
| Connect dialog stores the key; value never rendered back | ✅ card shows `Connected`, no credential in the DOM |
| Live catalogue from the real provider | ✅ 10 Anthropic models listed, `claude-haiku-4-5-20251001` pinned |
| **Test** on the provider card runs the exact-model readiness check | ✅ FIXED-140 — was a catalogue listing that proved nothing |
| An empty account balance is its own state, not "unreachable" | ✅ FIXED-138 — card chip **No credit**, remediation names credit and quota |
| Models headline counts proven readiness | ✅ FIXED-140 — **0 models ready · 1 of 10 connected**, was "1 of 10 providers set up" |
| Chat repeats the same verdict and keeps the draft | ✅ Send stays disabled, sentence identical to the card |
| Browser console errors | ✅ 0 |

Evidence: `bug69-models-quota-readiness-live.png` and
`bug69-chat-quota-readiness-live.png` — **not retained in the repository**;
the round's committed evidence is under
`plans/screenshots/working/`.

## Result — 2026-07-11 (Task 4: Gmail read-only connector, hosted Anthropic Haiku 4.5)

Second read connector, replicating the GitHub reference slice. Verified against
the **real** `gmail.googleapis.com` egress boundary. We hold no real Gmail OAuth
token in this environment, so the fully-governed path fails closed at the auth
boundary (`http_error:401`) — which still proves the whole gate → mode →
credential → egress chain, that the request reaches the fixed host with the
token in the header (never the URL/output), and that the tool is wired into the
real hosted-model turn. A real `RAIKER_GMAIL_TOKEN` would return the message
snippet + headers as untrusted data.

| Check | Result |
|---|---|
| Gate disabled (fresh workspace) fails closed | ✅ `connector_gate_disabled` |
| Default `ask` withholds the read (no network contact) | ✅ `connector_withheld_ask` |
| Decision mode `deny` blocks | ✅ `connector_denied_by_decision_mode` |
| Fail-closed without a credential | ✅ `connector_not_configured` (`RAIKER_GMAIL_TOKEN` unset) |
| Fail-closed without egress | ✅ `connector_egress_denied` (`gmail.googleapis.com` not allowlisted) |
| Argument validation, URL built server-side (`format=metadata`) | ✅ `unsupported_resource` / `invalid_message_id` |
| Fully governed (gate on + `allow` + token + egress): **real** GET to `gmail.googleapis.com` | ✅ reached Gmail → `connector_fetch_failed:http_error:401` (fake token); token **not** in output (`token in output: False`) |
| **End-to-end model turn**: hosted Haiku 4.5 given the `gmail_read` tool | ✅ `model_request_started → provider: anthropic, model: claude-haiku-4-5-20251001`; model called `gmail_read(message, msg_abc123)` (`tool_started`/`tool_failed gmail_read`); model reported the exact governed error type back to the user |
| Durable event log is metadata-only | ✅ owner token absent (0 hits) and fetched content absent; the non-secret `message_id` identifier retained (1 hit) |
| Browser: **Connections** view renders Gmail **Ready** | ✅ dark-theme card — capability gate / decision mode / owner credential (`***REDACTED***`) / egress (`gmail.googleapis.com`) all ✓; actions `read_message, read_thread`; shown next to a GitHub "Fail-closed" card |
| Browser: Gmail honest **Fail-closed** with remediation | ✅ light-theme card — credential + egress ✗ with per-check guidance; egress-allowlist warning banner; credential value never shown |
| Browser console errors | ✅ 0 (both states) |

The read-only Connections surface never reaches the network and never shows a
credential value (at the time of this run the response redaction layer scrubbed
even the env-var *name* to `***REDACTED***`; since `TO_BE_FIXED.md` FIXED-07 the
name is returned as-is — it is remediation guidance, not a credential — and the
value is still never read into a response). Enabling a connector stays on the
capability-gate + decision-mode control plane, gate-manager only.

## Result — 2026-07-11 (uploaded-document attachments: PDF + docx + image, hosted Anthropic Haiku 4.5)

Run with a 1-hour operator key held in the server process env only, against
three **real** user-supplied files. This round live-verifies Task 3's document
attachments (PDF + Word .docx text extraction) and re-confirms image vision,
end to end through the served stack, bound to `anthropic-hosted` /
`claude-haiku-4-5-20251001`.

| Check | Result |
|---|---|
| `POST /api/attachments` stores a real 2-page PDF (156 KB) | ✅ `att_…`, `kind: document` |
| `POST /api/attachments` stores a real .docx (202 KB) | ✅ `att_…`, `kind: document` |
| `POST /api/attachments` stores a real 1.76 MB JPEG | ✅ `att_…`, `kind: image`, metadata-only |
| Governed turn, PDF document → extracted text in context → real Haiku answer | ✅ document facts were extracted from the uploaded sample; the content remains only inside that document |
| Governed turn, .docx document → extracted text → real Haiku answer | ✅ document facts were extracted from the uploaded sample; the content remains only inside that document |
| Governed turn, JPG image (vision) → image block → real Haiku answer | ✅ correctly identified an **HAL Tejas** aircraft cutaway diagram (illustrator, publisher, maiden-flight date — all read from the image) |
| `model_request_started` bound model | ✅ `provider: anthropic, model: claude-haiku-4-5-20251001` |
| `model_request_completed` normalised usage | ✅ `{input_tokens: 2694, output_tokens: 37, cache_*: 0}` |
| `attachment_image_included` event | ✅ id + `image/jpeg` + `1761205` bytes + sha256; **no image base64 anywhere in the event log** (checked) |
| Browser (Chromium): composer "Document…" upload + image chip render; turn completes on Hosted · Anthropic | ✅ top bar "Hosted · Anthropic · egress open"; turn `completed`; **0 console errors** |

**Honest note:** in the browser round the model, given both a PDF and an image
and asked to read the CV, opened with "I'll read the CV document…" and finished
`completed` (the document text was already in context; the model's agentic
phrasing is model behaviour, not an attachment-path defect). The per-attachment
API turns above are the definitive content proof — each answer states facts that
exist only inside the uploaded file.

## Result — 2026-07-11 (uploaded-image vision turn + agentic tool loop, hosted Anthropic Haiku 4.5)

Run with a 1-hour operator key held in the server process env only. This round
verified the two changes on PR #108 live: **uploaded image attachments (vision)**
and the **effectively-unbounded tool loop**, and caught + fixed a real bug the
unit suite could not see (below).

| Check | Result |
|---|---|
| `POST /api/attachments` stores a real 2.2 MB JPEG (owner auth; metadata-only response) | ✅ `att_…`, `image/jpeg`, `2217857` bytes, sha256 returned |
| Vision turn: prompt + `{type:"image", attachment_id}` on the selected `anthropic-hosted` profile | ✅ real Haiku answer correctly describing the photographed dessert; `RAIKER_VISION_OK` |
| `attachment_image_included` event (id, media type, size, sha256) | ✅ present; **no image bytes/base64 anywhere in the event log** (checked) |
| Withheld path: same image bound to non-vision `raiker-local-llama-cpp` | ✅ `attachment_image_withheld` (`model_profile_lacks_vision_support`) before any provider contact; turn then failed honestly (`provider_connection_failed`, no local server running) |
| Agentic tool loop ("list files, read mission-brief.txt, tell me the codeword") | ✅ 3 model calls + 2 governed tool executions (`list_directory`, `read_file`); correct codeword extracted; `RAIKER_AGENT_OK`; the turn ended because the **model finished**, not a budget |
| Browser (Chromium): upload the image through the composer "+" → Image…, chip renders, streamed vision turn through the UI | ✅ `RAIKER_UI_VISION_OK`; **0 console errors** |

**Bug found live and fixed (tool round-trip):** the first agentic run failed on
the second model call with HTTP 400 → `provider_connection_failed`. Cause: the
orchestrator appended only the `role="tool"` result message — never the
assistant message carrying the model's `tool_use` — and the Anthropic Messages
API rejects a `tool_result` with no matching `tool_use` in a prior assistant
turn (strict OpenAI endpoints do the same for `tool_calls`). Earlier live
rounds were single-shot Q&A, so this had never been exercised against a hosted
provider. Fix: `ModelMessage.tool_calls` + the orchestrator now appends the
assistant tool-call message before each tool result; the Anthropic adapter
serializes `tool_use` blocks and `to_dict()` emits the OpenAI `tool_calls`
field (`test_tool_round_trip_carries_assistant_tool_call_message`,
`test_assistant_tool_calls_serialize_for_both_protocols`). Re-run: the loop
completed end-to-end (table above).

## Result — 2026-07-11 (Task 4: GitHub read-only connector, hosted Anthropic Haiku 4.5)

Reference slice for governed service connectors. Real owner GitHub token
(`RAIKER_GITHUB_TOKEN`, server env), `api.github.com` on
`RAIKER_CONNECTOR_EGRESS_ALLOWLIST`, `connector_github_runtime` enabled via the
control plane (threat ack + confirm), decision mode raised to `allow`.

| Check | Result |
|---|---|
| Default `ask` withholds the read (no network contact) | ✅ `connector_withheld_ask` |
| With mode `allow`: `GithubConnectorService.read` fetches a **real** PR | ✅ a configured test repository pull request was retrieved with its title, state, body, and untrusted-data framing |
| Owner token never appears in the tool output | ✅ verified (`token in output: False`) |
| **End-to-end model turn**: hosted Haiku 4.5 given the `github_read` tool | ✅ model called `github_read` for the pull request; tool action recorded `success` |
| Model answered from the fetched untrusted content | ✅ replied with the exact PR title + an accurate one-sentence summary |
| Fail-closed without a credential | ✅ `connector_not_configured` (token env unset) |
| Fail-closed without egress | ✅ `connector_egress_denied` (`api.github.com` not allowlisted) |
| Argument validation (bad repo/resource/number) fails closed, URL built server-side | ✅ `invalid_repo` / `unsupported_resource` / `invalid_number` |
| Browser: **Connections** view renders connector status | ✅ "Ready" card — capability gate / decision mode / owner credential (`***REDACTED***`) / egress allowlist all ✓; actions `read_issue, read_pull_request` |
| Browser: fresh workspace shows honest **fail-closed** with remediation | ✅ "Fail-closed" card — decision mode / credential / egress ✗ with per-check guidance; egress-allowlist warning banner |
| Browser console errors | ✅ 0 (both states) |

The read-only Connections surface never reaches the network and never shows a
credential value (at the time of this run the response redaction layer scrubbed
even the env-var *name* to `***REDACTED***`; since `TO_BE_FIXED.md` FIXED-07 the
name is returned as-is — it is remediation guidance, not a credential — and the
value is still never read into a response). Enabling a connector stays on the
capability-gate + decision-mode control plane, gate-manager only.

## Result — 2026-07-10 (hosted Anthropic, Haiku 4.5)

| Check | Result |
|---|---|
| `raiker-web` boots; `/api/health` 200 with `store: ok` | ✅ |
| Owner session mint (`POST /api/auth/session`) | ✅ |
| `GET /api/models` — `anthropic-hosted` selected, hosted gate `enabled_runtime`, fallback shows `raiker-local-llama-cpp`, cache `5m` | ✅ |
| Streamed turn (`POST /api/prompts/stream`) returns a real answer | ✅ `"The capital of Japan is Tokyo. RAIKER_WEB_OK"` |
| Turn bound to the requested model | ✅ `model_request_started → provider: anthropic, model: claude-haiku-4-5-20251001` |
| Normalised cache metrics on `model_request_completed` (streamed path) | ✅ `{input_tokens: 2013, output_tokens: 19, cache_read_tokens: 0, cache_write_tokens: 0, cache_hit: 0}` |
| Browser (Chromium): Models page renders selected card + "Cache 5m" chips + fallback editor | ✅ |
| Browser: live chat turn through the UI | ✅ `"6 times 7 is 42. RAIKER_UI_OK"` |
| Top-bar model chip | ✅ `Hosted · Anthropic · egress open` |
| Browser console errors | ✅ 0 |

**Honest note on caching:** the stable prefix (system prompt + workspace context)
was **2013 tokens** — just under Haiku's ~2048-token minimum cacheable size — so
no cache write occurred this round (`cache_write_tokens: 0`). The mechanism is
verified working: the `cache_control` breakpoint was sent, Anthropic returned the
cache accounting fields, and the streamed usage was captured and normalised into
the event. To observe a non-zero `cache_read_tokens`, use a model/prefix over the
minimum (Opus/Sonnet: ~1024; Haiku: ~2048) and send two turns in the same session.

## Result — 2026-07-10 (Task 3: path attachments, local stub backend)

The operator keys had expired by this round, so the model end of the turn ran
against a **local OpenAI-compatible stub** on the llama.cpp profile's endpoint
(`127.0.0.1:8080`) that answers based on what actually arrived in the request —
an honest end-to-end probe of the served path (raiker-web → gateway → context
gatherer → orchestrator → provider request) with no fabrication.

| Check | Result |
|---|---|
| `POST /api/prompts` with `attachments: [{type:"path", path:"mission-brief.txt"}]` | ✅ turn completed; the model's request contained the file's content (stub echoed the codeword back) |
| `context_gathered` event lists the `attachment` source | ✅ |
| Outside-workspace attachment (`/etc/passwd`) | ✅ denial note reached the model, **no file content did** (checked for distinctive passwd markers) |
| Invalid attachment shape (`type: "upload"`) | ✅ prompt rejected before a turn starts (`invalid_attachment_type`) |
| Browser: attach row adds a chip; sent bubble shows the attachment chip; input clears | ✅ |
| Browser: Models "Advisor model" section renders with the persisted advisor | ✅ `anthropic-hosted` |
| Browser console errors | ✅ 0 |

## Result — 2026-07-10 (Task 2: advisor model, hosted Anthropic)

| Check | Result |
|---|---|
| `advisor_model_runtime` gate enabled via control plane (threat ack + token) | ✅ |
| `PUT /api/model-advisor` persists `anthropic-hosted`; `GET /api/models` reflects it | ✅ |
| Decision mode default `ask` withholds the consult (no provider contact) | ✅ `advisor_withheld_ask` |
| With mode `allow`: `AdvisorService.consult` returns a real advisor answer | ✅ `claude-opus-4-8` answered; untrusted-data framing |
| Brokered `consult_advisor` tool through PolicyEngine + ToolBroker | ✅ policy `allow`, tool `success`, real answer returned to the caller |
| Durable event log is metadata-only (no question/answer text; lengths present) | ✅ verified against the session JSONL |
| Provider policy re-checked per call (hosted gate off ⇒ denied before network) | ✅ `advisor_provider_denied:provider_requires_explicit_policy_approval` |

## Result — 2026-07-10 (Task 7: provider model selection, hosted Anthropic)

| Check | Result |
|---|---|
| `GET /api/models/anthropic-hosted/provider-models` returns the provider's live catalogue | ✅ 10 models (claude-sonnet-5, claude-fable-5, claude-opus-4-8, …, claude-haiku-4-5-20251001) |
| Same endpoint with the hosted gate disabled | ✅ `status: policy_denied`, empty list, no network contact |
| Same endpoint for an unreachable local provider (llama.cpp) | ✅ `status: unavailable`, empty list — never fabricated |
| `PUT /api/model-selection` (`anthropic-hosted` + `claude-haiku-4-5-20251001`) | ✅ persisted; `GET /api/models` shows `current_model` + concrete model on the selected card |
| Streamed turn binds the selected model | ✅ `model_request_started → model: claude-haiku-4-5-20251001` |
| Per-turn override (`model_profile` + `model: claude-sonnet-4-6` on the prompt) | ✅ turn ran on `claude-sonnet-4-6`, exact answer returned |
| Browser: Models card picker lists the 10 live models; "Use model" re-selects through the UI | ✅ |
| Browser: Chat → Options → Provider populates a Model select from the live catalogue | ✅ 10 models |
| Browser: unreachable provider shows honest manual-entry fallback | ✅ "Provider unreachable — type a model id if you know it." |
| "Development preview" pill removed from the top bar | ✅ |
| Browser console errors | ✅ 0 |

## Result — 2026-07-29 (Chat / Build composer and persistence regression)

| Check | Result |
|---|---|
| Production web build | ✅ Vite build completed (242 modules) |
| Playwright Chat composer at 1440×1000 | ✅ prompt, model, effort, approval, context, and send controls visible |
| Playwright Build composer at 1440×1000 | ✅ repository, Plan/Edit/Auto, model, approval, context, and send controls visible |
| Keyboard guidance | ✅ inside both composer cards; Build and Chat share vertical rhythm |
| API-key restart regression | ✅ vault key restored from the workspace key file before model reads |
| Node 25.6.1 Storage warning | ✅ focused test passes with no warning |

Evidence: `docs/plans/screenshots/working/bug15-chat-composer.png` and
`docs/plans/screenshots/working/bug15-build-composer.png`. The Playwright test serves the
production bundle and mocks only authenticated API data, so it exercises the
real compiled Svelte UI without requiring live provider credentials.

## Result — 2026-07-29 (Settings / Models and expanded agent contracts)

| Check | Result |
|---|---|
| Vite 8 / Vitest 4 dependency audit | ✅ zero npm advisories |
| Multi-file unified patch | ✅ one preview/approval, two files changed, per-path checkpoint capture |
| Stale second file in a patch set | ✅ whole change rejected before the first write |
| Chat and Build model menus | ✅ menu opens and selection closes it on both pages |
| Settings at 1440×1000 | ✅ focused five-section rail; no redundant Storage page |
| Models at 1440×1000 | ✅ provider-backed model selector; no internal profile id visible |
| English browser checking | ✅ `spellcheck` and `en-US` active in both composers |
| Optional local LanguageTool adapter | ✅ authenticated, bounded, fail-soft when the operator-installed GPL/Java service is absent |

Evidence: `docs/plans/screenshots/working/settings-redesign.png` and
`docs/plans/screenshots/working/models-redesign.png`. The same committed Playwright suite
opens the real dropdown controls instead of checking only that their triggers
exist.

## Result — 2026-07-29 (Knowledge Map force-graph redesign)

| Check | Result |
|---|---|
| Production web build | ✅ Vite build completed with bundled `d3-force` and no external assets |
| Real force-directed layout | ✅ centre, repulsion, link, distance, collision, damping, and low-energy ambient motion |
| Graph-first surface at 1440×1000 | ✅ Raiker light-theme full-workspace canvas; no dotted dashboard grid or graph card boundary |
| Global/local graph interactions | ✅ global scope, node-centred local scope, relationship depth 1–3, hover neighbours, select/inspect, double-click centre, drag/pin, context menu, pan, zoom, and multi-select wiring |
| Floating settings | ✅ filters, search-driven colour groups, display controls, five physical-force controls, and Paused / Activity only / Always alive motion modes |
| Empty workspace guidance | ✅ instructional You → Workspace → Add first source topology replaces the single-node dead end |
| Governed live data | ✅ served `/api/brain` records and relationships remain the only persisted graph data; instructional starter nodes are explicitly virtual |
| Playwright live route and settings interaction | ✅ passed against the built SPA served by real FastAPI on `127.0.0.1:8765` |
| Application-wide theme sweep | ✅ all 23 pages/hub tabs rendered in explicit light and dark themes with distinct shared token palettes and zero console/page errors |

Evidence: `docs/plans/screenshots/working/knowledge-map-redesign-live.png`.
The first browser pass exposed and then verified the FIXED-51 reactive
simulation-loop correction; visual review then exposed and verified FIXED-52's
shared-theme integration. Both are recorded in `docs/plans/TO_BE_FIXED.md`.

## Result — 2026-08-01 (governance, execution, persistence, and attachment layout)

| Check | Result |
|---|---|
| Governed memory lifecycle | ✅ owner-scoped proposals, decisions, history, scope changes, expiry, edit, pin, forget, and purge controls exercised |
| Knowledge Map source review | ✅ bounded browse/review flow hides protected internals and persists owner graph preferences |
| Execution environments | ✅ local, container, SSH, and Daytona profiles render consistently; unavailable prerequisites fail closed |
| Local model capacity | ✅ `gemma4:31b-cloud` runtime capacity, scheduled refresh state, history, and owner override controls render |
| Reloaded approval | ✅ a parked file-write approval is restored after opening its persisted conversation and reloading the page |
| Chat and Build attachments | ✅ attached-file cards are sibling elements outside their user-message bubbles |
| Live model path | ✅ Anthropic and OpenRouter credentials connected through the UI; a real Ollama `gemma4:31b-cloud` Chat and Build turn completed |
| Browser assertions | ✅ `bug-29-34-live.spec.ts` passed in Chrome with no credential material written to the repository |

Evidence: `docs/plans/screenshots/working/173-BUG-33-capacity-admin-live.png`
through `179-BUG-34-reloaded-approval-live.png`. The source-review pass exposed
and verified protected-path filtering. Verification also identified the
cumulative Daytona billing reconciliation and accessibility diagnostics tracked
as BUG-42 and BUG-43 in `docs/plans/TO_BE_FIXED.md`.

## Result — 2026-08-08 (ADD-01 containerised tool execution)

| Check | Result |
|---|---|
| Real Docker bridge | ✅ `python:3.12-alpine` read `README.md` through the bounded JSON bridge with no network, read-only repository, read-only rootfs, dropped capabilities, and action-workspace cleanup |
| Container governance | ✅ `container_execution_cap` enabled through Permissions step-up; runtime, image, and tools selected only from server-advertised allowlists |
| Runtime settings | ✅ Docker profile persisted, showed `Docker · python:3.12-alpine`, `2 tools`, and `Read-only repository → writable output`, then became the selected Ready environment |
| Anthropic | ✅ credential entered through the password field in Models, Haiku 4.5 selected, real Chat response `ADD01 ANTHROPIC LIVE` |
| OpenRouter | ✅ credential entered through the password field in Models, provider catalogue used, real Chat response `ADD01 OPENROUTER LIVE` |
| Ollama | ✅ local `gemma4:31b-cloud` selected from the live catalogue, real Chat response `ADD01 OLLAMA LIVE` |
| Browser suite | ✅ `add-01-container-providers-live.spec.ts` (since renamed `add-01-providers-live.spec.ts`; its container steps were replaced when Docker was removed); provider and Ollama response assertions plus container configuration, selection, and badge readiness |
| Visual review | ✅ five 1440×1000 screenshots inspected; no credential value visible, no clipped controls blocking the tested flow |

Evidence: `docs/plans/screenshots/working/add01-providers-connected-live.png`,
`add01-anthropic-turn-live.png`, `add01-openrouter-turn-live.png`,
`add01-ollama-turn-live.png`, and `add01-container-profile-live.png`. Live work
also exposed and closed FIXED-117 (cold import / stdin), FIXED-118 (broken Runtime
deep link), and FIXED-119 (ambient Ollama in offline tests).

## Repeatable procedure

## Result — 2026-08-08 (ADD-03 per-turn machine identity)

| Check | Result |
|---|---|
| Isolated host | ✅ fresh workspace, built SPA, real FastAPI runtime on `127.0.0.1:8765` |
| Owner/agent authority | ✅ Permissions rendered distinct Owner control and Raiker agent columns plus the Owner → Signed turn delegation rail |
| Anthropic | ✅ credential entered through Models UI; real Haiku 4.5 turn returned the exact acceptance text, proposed a governed file write as the machine actor, and recorded the human owner's denial separately |
| OpenRouter | ✅ credential entered through Models UI; real `openai/gpt-oss-20b:free` turn passed the same response, proposal, and denial contract |
| Ollama | ✅ local `gemma4:31b-cloud` passed the same response, proposal, and denial contract |
| Lifecycle evidence | ✅ `machine_identity_issued` and `machine_identity_deactivated` visible for each terminal turn; Activity shows the literal event actor separately from the contextual turn identity |
| Browser suite | ✅ Permissions plus all three provider cases passed individually in `add-03-machine-identity-providers-live.spec.ts`; a final combined retry run was provider-throttled after the already-green cases and did not replace those results |
| Visual review | ✅ seven 1440×1000 screenshots inspected at original resolution; no credential dialog/value or bearer material visible, and approval metadata remains readable without overlap |

The first screenshot pass exposed FIXED-120: full turn IDs made every machine
chip dominate the Activity actor column. A failing component regression was
added before the chip was changed to a compact visible turn ID; the complete
principal remains in the title and API. Focused component/view tests, Svelte
check, ESLint, production build, and each live provider case then passed. The
suite uses bounded page refreshes only for local API `429` responses; response,
identity, proposal, and authorization assertions are never retried away.

Evidence:
`docs/plans/screenshots/working/201-ADD-03-owner-agent-authority-live.png`
through `207-ADD-03-ollama-approval-attribution-live.png`.

The repeatable command shape is
`RAIKER_LIVE_ANTHROPIC_KEY=<ephemeral> RAIKER_LIVE_OPENROUTER_KEY=<ephemeral> npm --prefix web run test:e2e:live -- e2e/add-03-machine-identity-providers-live.spec.ts`.
Values are supplied only to the Playwright process and entered into password
fields; they are never written to source, docs, screenshots, or test fixtures.

1. **Bootstrap + enable the backend's gate** (human owner). For a hosted
   provider this means: activate `local_single_user_runtime`, record the
   threat-model ack, and enable the runtime gate with a confirmation token. See
   `docs/architecture/HANDOFF.md` → "How a user turns on a hosted provider". Local backends
   (llama.cpp/Ollama/LM Studio) need no hosted gate.
2. **Connect the provider** on the Models page (paste the key, or set the
   provider key env for the server process only — never a file — and tick
   **Use the key from `<VARIABLE>`**). The saved connection authorises that
   provider's address; there is no separate egress variable.
3. **Select the model:** `/model use …` (CLI), or persist a `ModelSessionState`
   for `TERMINAL_MODEL_SESSION_ID` with the profile id and a concrete model.
4. **Run:** `python -m raiker.api.serve --workspace <ws> --port 8765`, then mint a
   session and `POST /api/prompts/stream`. Confirm the answer, and read
   `GET /api/events?session_id=…` (or the store) for the
   `model_request_started` (bound model) and `model_request_completed`
   (`usage`) events.

## Per-model test matrix

`Verified` = a live governed turn has been run through the web app.
`Ready` = code path implemented; run the procedure above when a key/endpoint is
available. Each provider is reached only through the owner's saved connection for it.

| Provider | Profile id | Type | Egress host | Key env | Prompt caching | Status |
|---|---|---|---|---|---|---|
| Anthropic | `anthropic-hosted` | hosted | `api.anthropic.com` | `ANTHROPIC_API_KEY` | client `cache_control` breakpoint (5m/1h) | ✅ Verified (Haiku 4.5, 2026-08-08) |
| OpenAI | `openai-hosted` | hosted | `api.openai.com` | `OPENAI_API_KEY` | automatic server-side cache + `stream_options.include_usage`; no non-standard cache fields | ✅ Verified (`gpt-4o-mini` governed Build command, 2026-08-14) |
| Gemini | `gemini-hosted-openai-compatible` | hosted | `generativelanguage.googleapis.com` | `GEMINI_API_KEY` | automatic server-side | 🟡 Ready — egress blocked in this environment |
| OpenRouter | `openrouter-policy-gated` | hosted | `openrouter.ai` | `OPENROUTER_API_KEY` | automatic server-side | ✅ Verified (`openai/gpt-oss-20b:free` governed Build command, 2026-08-14) |
| llama.cpp | `raiker-local-llama-cpp` | local | `127.0.0.1:8080` | — | `cache_prompt: true` (server KV cache) | 🟡 Ready — needs a running llama.cpp server |
| Ollama | `ollama-local-openai-compatible` | local | `127.0.0.1:11434` | — | automatic server-side | ✅ Verified (`gemma4:31b-cloud` governed Build command, 2026-08-14) |
| LM Studio | `lm-studio-local-openai-compatible` | local | `127.0.0.1:1234` | — | automatic server-side | 🟡 Ready — needs LM Studio + a concrete model |
| Custom OpenAI-compatible | `generic-openai-compatible` | local or home-lab | user-selected | user vault | provider-dependent | 🟡 Ready — configure the endpoint and model in Raiker |

**Selecting a concrete model.** Profiles that ship a placeholder `<model>`
(Ollama/LM Studio/Custom OpenAI-compatible/OpenAI/Gemini/OpenRouter) take the concrete model at
selection time (`/model use --provider <p> --model <m>`). `anthropic-hosted`
also takes a concrete model at selection time; this test used
`claude-haiku-4-5-20251001`.

## Fallback sequence — how to test

Configure a sequence (Models → "Model fallback sequence", or `PUT
/api/model-fallback`), then make the primary provider fail (e.g. select a hosted
model with the gate on but no reachable key/host). The turn should emit
`model_fallback_engaged` and complete on the next reachable candidate; if every
candidate fails it fails closed with `model_unavailable`. Fallback never opens a
policy-denied provider — a denied candidate is skipped, not opened.


## Result — 2026-08-09 (BUG-69 universal model readiness)

A fresh isolated workspace was exercised through the built SPA in real Chromium.
Credentials were entered only through Models and were not persisted in evidence.

| Check | Result |
|---|---|
| First-run setup | ✅ Provider/local setup is prompted before model-backed work |
| Universal gate | ✅ Chat, Build, Tasks, and Schedule share the exact readiness gate; actions are disabled and drafts preserved |
| Ollama | ✅ Local `gemma4:31b-cloud` answered a bounded direct request and passed exact catalogue readiness |
| OpenRouter | ✅ `openai/gpt-4o-mini` passed catalogue plus execution preflight; a full governed turn parked its local action for approval without execution |
| Anthropic | ✅ Live catalogue/authentication succeeded; the account's insufficient-credit execution refusal was classified and Send remained disabled |
| Local library | ✅ An owner-approved root was scanned and GGUF name, architecture, and quantization were shown; no ambient path was scanned |
| Hugging Face | ✅ Live Hub search showed licence, immutable revision and GGUF-first choices; a tiny permissive GGUF downloaded into an approved root and reached completed managed llama.cpp deployment |
| Browser console | ✅ No application errors in the BUG-69 specs |

Specs: `bug-69-model-readiness-live.spec.ts`,
`bug-69-local-model-library-live.spec.ts`, and
`bug-69-huggingface-live.spec.ts`. Screenshots 208–213 are indexed in
`docs/plans/screenshots/README.md` (208–214).

## Result — 2026-08-10 (known-limits round, FIXED-161 to FIXED-170)

A fresh isolated workspace was exercised through the built SPA in real Chromium.
The Anthropic credential was entered only through Models and is not in evidence.

| Check | Result |
|---|---|
| Code-split routes | ✅ All eleven secondary destinations mount with content and no console error; the entry chunk is 237 kB (was 690 kB) and the build reports no size warning |
| Plugin supply chain | ✅ Extensions → Plugins states the workspace signing posture in words and names the two variables that raise it; installs are unaffected |
| Monitored capabilities | ✅ Settings → Security & sign-in lists containment for every capability family, not only MCP, and says so on an empty workspace rather than showing nothing |
| Circuit breaker | ✅ Three consecutive connector failures contained the subject as `paused` with its reason, streak and last failure code, raised a matching high-severity finding, and **Resume** cleared it in one press |
| Readiness window | ✅ The default reads 5 minutes, 30 survived Save changes and a navigation round trip, and the server resolved 30 for that owner |
| Readiness chip | ✅ `Ready · confirmed just now`, naming the exact model the provider reached |
| Model activity | ✅ Durable operations surface loads and states that failed work is never silently retried |
| Live turn | ✅ Anthropic Haiku 4.5 answered with the exact requested marker |
| Browser console | ✅ No application errors in either spec |

Specs: `bug-74-84-known-limits-live.spec.ts` and
`containment-surface-live.spec.ts`, both re-runnable against an already-driven
workspace. Screenshots `round0810-01` to `round0810-11` in
`docs/plans/screenshots/working/`.

## Result — 2026-08-14 (governed shell and provider matrix)

A disposable loopback workspace was exercised through the built SPA in real
Chromium. Each credential was entered through Models, was never placed in a
command or document, and is absent from screenshots and repository state. The
service and browser were stopped after the run.

| Check | Result |
|---|---|
| Governed terminal | ✅ A real exact-argv `git --version` command produced durable redacted output and an immutable receipt from the final rebuilt SPA; the earlier `git status --short` output/receipt also survived two app reloads |
| Authority path | ✅ Direct `POST /api/command-runs` is unavailable; approved `shell`/`process` and standing-grant `run_command` use the shared service and store their authority identity |
| Selected environment | ✅ Local host access was explicit and labelled reduced isolation; an unavailable selected backend failed closed with no host fallback |
| Build navigation recovery | ✅ Returning from Approvals refreshes both collapsed and already-open terminals; starting a new Build session replaces a stale selected run id with that session's newest run |
| Container readiness | 🟡 Docker CLI was present but its daemon named pipe was unreachable, so the digest-pinned command backend remained unavailable and no live container-execution claim is made |
| Ollama | ✅ `gemma4:31b-cloud` proposed and completed `git --version` through Build, approval, local execution, redacted output, and receipt |
| Anthropic | ✅ `claude-sonnet-4-6` completed the same governed Build command path |
| OpenAI | ✅ `gpt-4o-mini` completed the same governed Build command path after removing unsupported explicit cache fields; OpenAI caching remains automatic |
| OpenRouter | ✅ `openai/gpt-oss-20b:free` completed the same governed Build command path |
| Browser suite | ✅ `governed-shell-provider-matrix-live.spec.ts`: 4/4 provider cases passed serially in 38.5 seconds |
| Visual review | ✅ `docs/plans/screenshots/working/governed-shell-{anthropic,openrouter,openai,ollama}-live.png` were inspected at original resolution for command/provider identity, authority, isolation, output, receipt, clipping, and secret absence |

This run proves the foreground local shell, durability, governance evidence,
and the complete four-provider model-to-command path. It does not prove PTY/background input,
service-restart reattachment, filtered egress, credential quarantine, SSH,
Daytona, or live Docker execution; those remain BUG-194.

## Result — 2026-08-15 (BUG-206 tool rows, BUG-207 model reasoning)

A disposable loopback workspace was created for each run and destroyed after it.
The Anthropic credential was entered through Models by the spec, was never placed
in a command, a document or a screenshot, and is absent from repository state.
The service and browser were stopped after the run.

| Check | Result |
|---|---|
| Tool rows in Chat | ✅ A two-call turn rendered `List folder · the workspace root · done` then `Read file · README.md · done`, one line each, in the model's proposal order |
| Proposal order under concurrency | ✅ Independent reads run in parallel (B4) and settled out of order; the rows still read in the order the model asked, because they are opened from the validated proposals |
| Nothing raw reaches the row | ✅ The turn's `.tool-activity` text contained no `{`, no `read_file` and no `list_directory` — no argument JSON and no tool identifier |
| The element list BUG-206 found empty | ✅ `tool-activity`, `tool-row`, `tool-glyph`, `tool-label`, `tool-action` are now in it |
| A call waiting on a decision | ✅ `Write file · notes.md · waiting for your decision`, beside its approval card; the phrase appears exactly once, so a screen reader hears it once |
| A refused call (batching stub) | ✅ `Read file · ../escape.md` with `refused — workspace_boundary_denied, outside_workspace:path`, directly above the `List folder` row that succeeded in the same batch; the old `.refusal-card` is absent |
| Model reasoning, live | ✅ With **Thinking: adaptive**, `claude-haiku-4-5-20251001` streamed its own working for 17 × 23 into the collapsed block; it names the numbers the owner typed, which no fixed string could |
| The thinking spelling negotiated | ✅ Haiku 4.5 refuses `thinking.type.adaptive`; the provider read the alternative out of the refusal, re-issued once, and the turn thought rather than failing with a 400 |
| The three canned sentences | ✅ Absent, as is the "See what Raiker is thinking" label |
| Collapse on answer | ✅ `aria-expanded="false"` once the answer starts, still openable |
| Reasoning off | ✅ No reasoning section at all, and no tool activity for a turn that called nothing |
| Build parity | ✅ Same rows, same reasoning block, same collapse, from the same components and data path |
| A decided call settles | 🟡 **Not proven live.** The approved call is not re-brokered on resume, so the runtime settles the row from the recorded outcome and the client merges rather than replaces — asserted in `test_turn_model_binding.py`, `resumed_call_row_status` and `chatPresentation.test.ts`, but watching it settle needs the running tab to stay mounted while the decision is made elsewhere, and that step was flaky rather than evidential |
| Browser suites | ✅ `bug-206-207-tool-rows-and-reasoning-live.spec.ts` 6/6; `bug-52-first-pass-denial-live.spec.ts` 4/4 against the batching stub; `composer.spec.ts` (mocked) 4/4 |
| All-pages sweep | ✅ `all-pages-live.spec.ts` captured all 24 routes with **0 console errors**, after the sweep's own stale sign-in was fixed (FIXED-215) |
| Visual review | ✅ `docs/plans/screenshots/working/bug-206-live-tool-rows-{streaming,settled}.png`, `bug-206-live-tool-row-waiting.png`, `bug-207-live-reasoning-{streaming,settled}.png`, `bug-207-live-no-reasoning.png`, `bug-206-207-live-build-turn.png` inspected at original resolution for row order, wrapping, state colour, and secret absence |

This run proves the live transcript surface end to end on hosted Anthropic: what
a turn did, what it thought, and what it refused. It does **not** prove that
either survives a reload — neither is persisted, which is
[BUG-215](../plans/FIXED_ITEMS.md#fixed-219--reasoning-was-shown-live-and-then-forgotten-was-bug-215).

## Release candidate qualification

Historical provider rounds above prove their named scenarios/configurations.
They are not a full release verdict. Use
[RR-01–RR-36](../plans/TESTING.md) and the
[manual release procedure](../plans/TESTING.md)
for a candidate: real streamed work, approval/resume/Stop, goal/task lineage,
source/destination verification, provider failures, reload/concurrent tabs,
first-use accessibility and artifact opening. Record browser/client/host/model
separately, plus all interventions and faults. A mocked API/UI pass or a screenshot
cannot substitute for real-provider completion. Planned personal-agent/browser
controls remain unrun until their production paths exist.

## Result — 2026-11-06 (QUI-G06 Memory recovery)

Fresh disposable Linux source host, built SPA, Chromium, 1440×1000.
Spec: `web/e2e/memory-error-recovery-live.spec.ts`: **2/2 passed**.
The owner signs in through the UI; only the operation's failed response is
injected (503). These local controls do not call a model; no provider key was
entered or used. This is error-path evidence, not hosted-provider acceptance.

| Case | Check | Result |
|---|---|---|
| RT-MEM-RECOVERY-01 | Failed Incognito change names memory use and asks the owner to refresh and verify the setting before retrying | Pass |
| RT-MEM-RECOVERY-02 | Failed export names the export and offers retry/download-permission recovery | Pass |

The shared live sign-in helper was updated to answer the new Voice setup
stage with **Not now**, then **Continue**. The other thirteen error messages
were reviewed in source; they were not individually fault-injected live.

## Result — 2026-11-06 (QUI-G06 model recovery)

Spec: `web/e2e/model-error-recovery-live.spec.ts`: **6/6 passed**, with
screenshots visually reviewed. A fresh disposable
Linux source host serves the built SPA. Owner creation/unlock uses the UI.
The repeated UI run uses `--rate-limit-per-minute 10000` to avoid unrelated
background reads exhausting the default request budget.
No provider key or inference is needed for these local controls. Failed
responses are deliberately injected as HTTP 503 with `injected_failure`.
Activity checks additionally supply one synthetic job, avoiding an actual
download or install merely to exercise an error. They do not prove real
provider, download or installer acceptance.

| Case | Check |
|---|---|
| RT-MODEL-RECOVERY-01 | At 390×844, a failed library read names the affected list, offers recovery, and stops announcing loading |
| RT-MODEL-RECOVERY-02 | A failed scan offers **Scan now** without claiming success |
| RT-MODEL-RECOVERY-03 | Retry failure remains visible with a readable job row |
| RT-MODEL-RECOVERY-04 | Cancel failure does not claim the running job stopped |
| RT-MODEL-RECOVERY-05 | Partial-file inspection failure is visible without a confirmation dialog |
| RT-MODEL-RECOVERY-06 | Clear-record failure retains the job and offers a state check |

All **29 focused component tests** passed (eight recovery regressions and
21 existing panel tests). Component regressions in `ModelRecovery.test.ts` additionally verify that a
successful status poll does not erase a failed retry, failed deletion keeps its
review, failed folder removal keeps the folder visible, and failed reads do
not masquerade as loading or empty success. The other nine paths in this
15-item implementation slice have source review and focused component-suite
coverage, but do not have individual live fault-injection evidence.

## Result — 2026-11-06 QUI-G06 connection recovery

**Candidate and run.** `0872081a` plus the uncommitted connection-recovery
changes, Linux Codespace, Node 24, Python 3.14, managed Playwright Chromium;
run `2026-11-06-connection-recovery`. A disposable workspace at
`/tmp/raiker-connection-recovery` is served by `raiker-web --port 8765
--no-browser` with the test request budget set to 10,000/minute. The owner is
created and signed in through the normal UI; setup is completed without a
model. No provider keys, real credentials, inference or external effects are
used. Cost: no provider charges. The owner turns on MCP builder and connector
permissions through Permissions for these declared test actions only.

**Scope.** This is running-host UI fault-injection evidence, not a T-06/T-07
provider or transport acceptance run. Advanced-server rows and the plugin offer
are explicit fixtures; their targeted mutations return HTTP 503 with
`injected_failure`. Service-installation and list reads use the real host except
where a case declares a fault or a read-model override. Session-access and
uninstall cases expose a connected Gmail row through a declared read fixture;
no real credential is stored. The credential case really installs Gmail in the
disposable workspace, then intercepts its credential write. No store, database
or artifact is repaired to make a case pass.

**Reproduce.** Build with `npm --prefix web run build`, start a fresh host, then
from `web/` run `./node_modules/.bin/playwright test --project=live
 e2e/connection-error-recovery-live.spec.ts --workers=1`.

| Case | Owner action and fault | Required result |
|---|---|---|
| RT-CONNECTION-RECOVERY-01 | Read Services with a failed catalogue endpoint, then remove the fault and refresh | Names the failed read, stops Loading, then shows the real list |
| RT-CONNECTION-RECOVERY-02 | Add Gmail with an install failure | One alert inside Add connection; an accessible Refresh connections action; no false rollback claim |
| RT-CONNECTION-RECOVERY-03 | Read Advanced servers with a failed list at 1280×800 in dark theme, then refresh | Read error replaces Loading; recovery clears the error |
| RT-CONNECTION-RECOVERY-04 | Turn on MCP builder and connector in Permissions | Ordinary owner confirmation flows complete; no test bypass grants authority |
| RT-CONNECTION-RECOVERY-05 | Test the declared server with a failed connection endpoint; wait through the normal ten-second poll | The action error survives a successful list poll; the row stays |
| RT-CONNECTION-RECOVERY-06 | Stop the server with a failed response | State is unconfirmed, with a refresh/check step |
| RT-CONNECTION-RECOVERY-07 | Accept a held tool with a failed response | Names unconfirmed acceptance and asks to review tools before accepting again |
| RT-CONNECTION-RECOVERY-08 | Confirm Delete with a failed response | Row stays; deletion remains unconfirmed |
| RT-CONNECTION-RECOVERY-09 | Confirm removal of a server secret with a failed response | Name stays; removal remains unconfirmed |
| RT-CONNECTION-RECOVERY-10 | Rename with a failed response, then inspect at 1280×800 with CSS zoom 2 | Draft stays; error and recovery remain readable; Cancel fits inside its card |
| RT-CONNECTION-RECOVERY-11 | Generate an example with a failed creation response | Name stays; check for a saved profile before creating another |
| RT-CONNECTION-RECOVERY-12 | Add the declared plugin offer with a failed response | Check whether it was added before repeating |
| RT-CONNECTION-RECOVERY-13 | Give a server a disposable secret with a failed response | Password entry stays; the alert never echoes its value |
| RT-CONNECTION-RECOVERY-14 | Actually install Gmail, then fail its credential write | Sign-in step survives installation; the password entry stays after failure |
| RT-CONNECTION-RECOVERY-15 | Turn on session access with a failed response | Access is unconfirmed; service remains listed |
| RT-CONNECTION-RECOVERY-16 | Disconnect with a failed response | Credential removal is unconfirmed; service remains listed |

**Outcome: passed, 16/16 retained cases.** Cases 01–07 passed in the first
validation batch; 08–16 passed after correcting the confirmation selector to
the app's native dialog role. The strengthened zoom case was rebuilt and
rerun separately: **1/1 passed**, with Cancel scrolled into view and checked
against the card bounds. Preliminary interrupted/selector runs are not counted
as passes. Local validation: **91/91 focused tests**, **25/25 documentation and
governance tests**, Svelte **0 errors / 0 warnings**, ESLint, production build,
Ruff and mypy (**1,251 source files**) passed. Screenshot review found and fixed
[FIXED-1290](../plans/FIXED_ITEMS.md#fixed-1290--the-server-rename-row-clipped-cancel-at-200-percent-zoom).

**Evidence.** Each visual case writes a screenshot and provenance in
`output/playwright/2026-11-06-connection-recovery/manifest.json`; captures are
local ignored artifacts, not committed images. They include light 1440×900,
dark 1280×800 and the CSS-zoom case. Component regressions additionally cover
Resume failures, existing stale-name/tool conflicts, private per-account
credential retention and refusal/transport evidence. The Impeccable detector
reported no findings on the three changed UI components.

**Limits.** CSS zoom is a layout stress check, not native browser zoom or a
screen-reader evaluation. No five-person study, real server process lifecycle,
provider-side timeout-after-commit drill, Windows/macOS browser round or beta
journey is claimed. The broader audit remains in
[TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#qui-g06-connection-slice--remaining-acceptance-evidence).

## Result — 2026-11-06 Models simplification and settings cog

**Candidate and run.** `fc4e5479` plus the owner-requested Models changes;
`2026-11-06-models-simplification`, Linux Codespace, Node 24, Python 3.14,
managed Playwright Chromium. The same disposable workspace and real owner UI
as the connection-recovery run above. No provider credential, model selection,
default change, inference, download or external effect is performed. No provider
charges. The earlier plan's runtime authority and billing rules are unchanged.

**Scope and fixtures.** RT-MODELS-SIMPLE-01 drives the actual Models page, all
four Add sources and every model-settings section. A declared Hugging Face
trending response supplies a long repository name to test layout without
relying on internet search availability. RT-MODELS-SIMPLE-02 supplies a declared
Anthropic model read snapshot, capacity metadata and a two-model catalogue so
the details and picker can be inspected without saving a key or choosing a
model. These are UI/read-model fixtures, not provider acceptance evidence.

| Case | Owner action | Required evidence |
|---|---|---|
| RT-MODELS-SIMPLE-01 | Open Models, inspect all four Add sources, filter providers, open every model-settings section, revisit Hugging Face in dark at 1280×800, close Add and open the settings cog | Empty inventory has no useless comparison switch; source headings and local descriptions fit; search filters by provider; no Add dialog overflows horizontally; optional local installation is folded; Running models, Library, Activity and Advanced each have their own address; Work defaults stays outside every panel; the cog opens the existing Settings link |
| RT-MODELS-SIMPLE-02 | Open a declared model's details, reveal its context override, then open its provider's picker | Advanced controls remain reachable, the draft controls fit a bounded dialog, and the two catalogue choices are visible; no save, selection or credential write occurs |
| Retained recovery cases | Open Library for failed read/scan and Activity for failed retry/cancel/inspection/record cleanup | The six existing RT-MODEL-RECOVERY cases still reach their actions after the settings split |

**Reproduce.** Build the web app, start the disposable `raiker-web` host, then
run `./web/node_modules/.bin/playwright test --config web/playwright.config.ts
--project=live web/e2e/models-simplification-live.spec.ts --workers=1` from the
repository root. The earlier recovery cases run with the same command and
`web/e2e/model-error-recovery-live.spec.ts`.

**Artifacts.** Before/after captures and manifests are local ignored evidence
under `output/playwright/2026-11-06-models-simplification/`. Captures include
1440×900 light, 1280×800 dark, every model-settings section, model details,
picker and the settings dropdown. Dialog captures target the dialog itself;
page captures include the shell. The before run exposed a stale test heading,
and preliminary after runs exposed an insufficient load wait and an attempted
menu click before closing Add. Those runs are not counted as passes. A renderer
crash and interrupted local checks are also excluded; final checks are run
without concurrent browser/type-check pressure.

**Outcome: passed, 8/8 retained browser cases:** two layout cases and the six
existing model-recovery cases. Local regressions passed **278/278** across
21 files; the subsequent panel-activation/shared-dialog run passed **87/87**.
Final Svelte/design-token checks passed with **0 errors / 0 warnings**; ESLint,
production build and **25/25** documentation/governance checks passed. The
Impeccable detector reported no remaining findings in the changed UI files.
Screenshot review confirmed bounded details/picker dialogs, fitted local and
Hugging Face content, all four settings sections and the cog dropdown.

**Limits.** This layout run does not qualify provider sign-in or inference;
the separate real-provider run below covers those. Managed downloads, native
Windows/macOS layouts, screen readers and the five-person study remain in
[TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#models-simplification--remaining-release-evidence).


## Result — 2026-11-06 Real provider UI validation

**Candidate and authority.** The same Models working tree as the layout run,
Linux Codespace and Playwright Chromium; explicit owner authorization supplied
three API keys and an Anthropic workspace ID for real end-to-end testing.
`models-provider-validation-live.spec.ts` reads a private ephemeral credential
file and enters every key through the password field in the normal Connect or
Reconnect dialog. Anthropic's workspace is entered through Advanced. No direct
credential API seed, mocked provider response or permission bypass is used.
Saved credentials remain encrypted in the disposable workspace; keys are never
included in committed source, screenshots or this record.

| Case | Exact provider/profile/model | Observed result |
|---|---|---|
| RT-MODELS-PROVIDER-anthropic | Anthropic / `anthropic-hosted` / `claude-haiku-4-5-20251001` | UI connection and catalogue succeeded; readiness passed; 17 + 25 returned 42 |
| RT-MODELS-PROVIDER-openrouter | OpenRouter / `openrouter-policy-gated` / `openai/gpt-4o-mini` | UI connection and catalogue succeeded; readiness passed; 19 + 24 returned 43 |
| RT-MODELS-PROVIDER-openai | OpenAI / `openai-hosted` / `gpt-4o-mini` | UI connection and catalogue succeeded; readiness passed; 21 + 23 returned 44 |

**Outcome: passed, 3/3 final cases (3.7 minutes).** The browser selected each
model in the composer and asserted both exact request fields before inspecting
the actual assistant answer. Each case checked that its saved key was not
rendered back into page markup. Catalogue, readiness and real-turn captures
were visually reviewed. A preliminary Anthropic marker prompt received a real
Haiku refusal because it resembled an identity claim; that assertion failure
is excluded. The final run used ordinary arithmetic and all three passed.
Real provider calls were made and can incur normal account charges; no total
cost is asserted from these checks.

**Reproduce and artifacts.** With a private mode-0600 JSON credential file,
set `RAIKER_LIVE_CREDENTIALS_FILE` to its path and run the live project with
`web/e2e/models-provider-validation-live.spec.ts`, one worker, against the
disposable host. The file uses `anthropic`, `workspace`, `openrouter` and
`openai` keys. The run's plaintext credential file was deleted after validation;
the test host was stopped and a repository scan found no supplied credential.
With no path the cases skip.
Secret-free captures, manifest and `outcomes.json` are local ignored artifacts
under `output/playwright/2026-11-06-models-real-providers/`.

**Limits.** This proves the three observed hosted Chat paths. It does not
qualify billing accuracy, every model, failure/timeout recovery, downloads,
managed local engines, full beta journeys or native Windows/macOS acceptance.
Those gates remain in [TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#models-simplification--remaining-release-evidence).

## Result — 2026-11-06 Shared UI refinement

**Candidate and scope.** `6893c3d1` plus the shared UI changes in
[08 Brand and visual system](../plans/QUIET_UI_PLAN.md#2026-11-06--shared-ui-refinement-across-pages-and-subpages).
Linux Codespace, Python 3.14, Node 24 and managed Playwright Chromium against
the same disposable owner workspace. This pass applies the requested Apple,
macOS and Impeccable design references through shared primitives. No provider
inference, credential entry, permission change, download, project write or
security-setting save occurs in this review.

| Case | Coverage | Required evidence |
|---|---|---|
| RT-SHARED-UI-light | Entire visual route catalogue at 1440×900 in light mode | Each page settles; no uncaught renderer error or sideways bleed; selected tabs control actual panels; screenshots and actual addresses retained |
| RT-SHARED-UI-dark | Same catalogue at 1280×800 in dark mode | Explicit dark palette retained on every route, with the same containment and tab checks |
| RT-SHARED-UI-dialog | Open Change password at 1280×320, scroll the form and close with Escape | Body really overflows and scrolls; heading/Close remain in view; entire dialog fits; focus returns to Change; no password is entered or saved |

**Catalogue.** `VISUAL_DESTINATIONS` extends the nav registry with Advanced
settings, all four Model serving sections and Add sources, Design Documents,
and all Advanced Connections categories. Model source/section metadata is shared
with the actual UI; settings and connection categories use their existing
registries. Default and direct nested addresses are both checked. This is a
read/layout catalogue; populated project/document details are additionally
covered by their existing component regressions, not claimed as real populated
workspace acceptance.

**Visual review.** Reviewed the complete light/dark contact sheets, the dialog
capture, and full-size captures for nested settings, model sources and dense
pages. Empty icons, fields, controls, disclosures, tabs and reading boundaries
use Raiker's existing tokens. Long audit/pricing lists still scroll; this does
not close the separate page-size budgets. The initial baseline stopped at the
missing model panel ID; that failure led to repairing Models and the other tab
consumers found by the audit. Preliminary partial runs are excluded from final
pass counts.

**Reproduce and artifacts.** Build the web app, start the disposable host, then
run `./web/node_modules/.bin/playwright test --config web/playwright.config.ts
--project=live web/e2e/shared-ui-refinement-live.spec.ts --workers=1`. Set
`RAIKER_SHARED_UI_STAGE=before` only when capturing a baseline. Local ignored
captures, per-theme manifests, route observations and review sheets live in
`output/playwright/2026-11-06-shared-ui/`.

**Outcome: passed, 3/3 final cases (3.0 minutes).** The catalogue contains
**54 route entries** (including default/direct addresses), checked in both
combinations for **108 route/theme observations**, plus the short-window
interaction. All selected-tab associations resolved, no horizontal bleed was
observed, and no uncaught renderer error occurred. Focused regressions passed
**190/190** across 11 files, then **88/88** across four Design/Project/Connections
files after repairing their panel associations. ESLint, production build and
**25/25** documentation/governance checks passed. Final Svelte/design-token
validation passed with **0 errors / 0 warnings**. The test host was stopped.

**Design audit.** The final source detector retains two reviewed findings:
Personalisation's disclosure triangle and AuthorityMatrix's arrowhead. Both
are geometric parts of functional indicators, not side stripes on surfaces;
removing them to satisfy a text matcher would break the indicators. The seven
actual thick side treatments were removed or reduced. No new raw palette
colours or decorative glass/chrome were introduced.

**Limits.** These Linux Chromium checks do not qualify native Windows/macOS
appearance, screen readers, all populated detail states or the five-person
study. Companion art and separate beta/download/error-recovery gates remain
in [TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#shared-ui-refinement--remaining-acceptance-evidence).

## Result — 2026-11-06 icon scale and owner-approved composer shape

**Run.** Isolated workspace at `/tmp/raiker-ui-scale-live-workspace`, built SPA
served by `python -m raiker.api.serve`, Linux Codespace and managed Playwright
Chromium. No API keys, provider connection, inference or settings save was used.

| Case | Coverage | Evidence |
|---|---|---|
| RT-UI-SCALE-01 | Chat, Build and Design at 1440×900 light, 1280×800 dark and 390×844 light | Existing 20 px desktop / 16 px narrow composer cards retained; existing 40 px desktop / 44 px narrow send controls; larger inline icon role; screenshots for idle and draft states |
| RT-UI-SCALE-02 | Privacy toggle and Knowledge Map display slider in dark mode | Privacy switch measures 48×28 px; range input measures 28 px high with 112 px minimum width; screenshots retained |

**Owner review.** The initial long-pill composer proposal was rejected by the
owner after screenshot review. Its CSS and state classes were removed and the
previous rounded-card geometry restored before this final run. Screenshots from
the rejected proposal are exploratory and are not the accepted result.

**Artifacts.** `output/playwright/2026-11-06-ui-scale/` contains 18 final
Chat/Build/Design captures (idle and draft, three layouts), plus the Privacy
switch and Knowledge Map slider captures. The broader shared UI route sweep
also covered 54 destinations in both themes after the icon scale changed; its
108 observations had no horizontal bleed or renderer errors. The final composer
captures above supersede its composer images.

**Outcome: passed, 2/2 final cases (1.0 minute).** Focused icon, composer and
CSS regressions passed **32/32**; design-token validation, Svelte diagnostics
(0 errors / 0 warnings), ESLint and production build passed. The temporary host
was stopped after the run.

**Limits.** This is a Linux Chromium visual review. It does not qualify native
macOS/Windows rendering, screen readers, or all populated workspace states.

## Result — 2026-11-06 QUI-G06 Settings recovery

**Scope.** Fifteen Settings error paths from
[07 Quick fixes and quality](../plans/QUIET_UI_PLAN.md#2026-11-06--qui-g06-settings-recovery).
Built SPA served by real FastAPI from `/tmp/raiker-settings-recovery` on port
8765; owner created and authenticated through the UI. Endpoint fault injection
returns HTTP 503 to exercise failures without performing an installation or
changing the execution boundary.

| Case | Observation | Result |
|---|---|---|
| RT-SETTINGS-RECOVERY-01 | Failed update-status read removes false Loading, exposes Retry update status, then clears the error after a real-host retry | Passed |
| RT-SETTINGS-RECOVERY-02 | Failed update check names unknown availability and channel recovery | Passed |
| RT-SETTINGS-RECOVERY-03 | Failed profile read identifies unconfirmed saved boundaries and refresh | Passed |
| RT-SETTINGS-RECOVERY-04 | Failed execution-status read makes no readiness claim; explicit dark-theme assertion and capture | Passed |

**Evidence.** `web/e2e/settings-error-recovery-live.spec.ts`, four fault cases
passed; the corrected dark case passed on a separate rerun. Screenshots reviewed
at `output/playwright/2026-11-06-settings-recovery/01-update-read.png` and
`04-execution-status-dark.png`, at 1280×800, with readable wrapping and visible
recovery controls. The first dark capture used the light theme; it was replaced
after adding an explicit theme assertion. Component/helper coverage: 29 tests
passed across errorCopy, ExecutionProfiles, Updates and Runtime.

**Limits.** These cases verify rendered recovery and one real read retry. They
do not certify a real release installation, environment reset or hosted model
inference. Mutation failure guidance was reviewed against the 15-item checklist;
the live cases do not execute all fifteen mutations. Existing CI, data-safety,
engine, packaging and release workflows remain relevant; none was removed.

**Provider UI check.** RT-SETTINGS-RECOVERY-05 entered the supplied Anthropic,
OpenRouter and OpenAI keys through their secure UI fields; all three displayed
Connection saved before Chromium crashed during a full-page Models screenshot.
This case is not recorded as a passing test. Replaced the full-page evidence
capture with provider-card captures. RT-SETTINGS-RECOVERY-06 then passed against
the saved connections on a fresh page; the three `06-*-saved.png` cards are the
canonical provider evidence. OpenAI's card was visually reviewed. Connection
saved confirms credential storage, not provider readiness or inference.
No keys are embedded in the test or screenshots; the credential case reads
explicit environment variables. The isolated workspace remains outside Git.

The recheck found a stale helper assumption on restored Models inventories.
`openHostedProviders` now falls back to the visible Add model/source flow when
the legacy deep link does not open it. RT-SETTINGS-RECOVERY-06 verifies that
fallback for all three providers. Final Svelte check: zero errors and warnings;
lint, build and the 29 focused tests passed.

## Result — 2026-11-06 QUI-G06 Projects recovery

**Scope.** Fifteen Projects error paths from
[07 Quick fixes and quality](../plans/QUIET_UI_PLAN.md#2026-11-06--qui-g06-projects-recovery),
plus the Limits read/save failures found during implementation. Built SPA served
by real FastAPI from `/tmp/raiker-project-recovery` on port 8765, Linux Chromium,
1280×800. The owner signs in through the UI. Projects are created through the UI;
one disposable project is archived/restored through the real host. Explicit
HTTP 503 injection exercises failures. The chat-move case uses a declared,
nonexistent session ID whose request is intercepted. Failed folder attachment,
project/chat moves, exports and deletion never reach the backend.

| Case | Check |
|---|---|
| RT-PROJECT-RECOVERY-01 | A failed refresh retains known rows, reports unconfirmed list/hierarchy and recovers with Retry projects against the host |
| RT-PROJECT-RECOVERY-02 | Create and attach-new-folder failures retain names/path and require checking the list before repeating a write |
| RT-PROJECT-RECOVERY-03 | Failed file-history/task/image reads show Unavailable, task/image sections report their failure, and a real content retry retains unsaved instructions; explicit dark-theme capture |
| RT-PROJECT-RECOVERY-04 | Failed instructions save keeps the draft; attach-existing-folder names unconfirmed root; export names download recovery |
| RT-PROJECT-RECOVERY-05 | Failed archive remains reachable; failed deletion preview offers retry without Delete; retry reads the real preview |
| RT-PROJECT-RECOVERY-06 | Detail failure gives reopening guidance; failed chat move requires checking its project; failed hierarchy move retains the selected destination |
| RT-PROJECT-RECOVERY-07 | Restore failure requires checking Active/Archived; a real-host restore returns the disposable fixture to Active |
| RT-PROJECT-RECOVERY-08 | Limits read failure stops false loading and retries; save failure retains entries and makes no rollback claim |

**Outcome.** All eight cases passed across split runs: cases 01–02, 03–07,
and 08 separately. The six-case process ended with a termination signal after
case 07, so case 08 was rerun independently and passed. Before the final runs,
the harness's Instructions locator was corrected to its accessible name,
Project instructions, and the legacy route alias was replaced with the canonical
Projects URL. These initial harness failures are not passing evidence.

**Procedure and evidence.**
`web/e2e/project-error-recovery-live.spec.ts`, run with
`npx playwright test --project=live e2e/project-error-recovery-live.spec.ts --workers=1`
from `web/`. Captures and provenance manifest are retained under
`output/playwright/2026-11-06-project-recovery/` (generated artifacts, ignored by
Git). Light list/draft captures and the dark content capture are reviewed for
readable wrapping and visible recovery controls. Component coverage includes
failed-read recovery, retained drafts, unavailable counts, existing conflict
handling and stale project selection. The related Limits read/save regressions
are in `ProjectLimits.test.ts`.

**Limits.** These are deliberate response failures, not evidence of a real write
committing before its response is lost. The project/chat move failures do not
execute a successful move, and the deletion case does not delete anything.
Linux Chromium does not qualify native macOS/Windows rendering, screen readers
or the five-person study. Remaining acceptance is tracked in
[TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#qui-g06-projects-recovery--remaining-acceptance-evidence).
The five existing GitHub workflows still cover current CI, data-safety, engine,
packaging and release requirements; none was stale enough to remove.

**Real provider recheck.** `models-provider-validation-live.spec.ts` passed
**3/3** in 7.2 minutes against this round's disposable host. The supplied keys
were entered through password fields in Models; Anthropic's workspace ID was
entered under Advanced. Readiness succeeded and the outgoing request named the
exact provider/model pair. Anthropic Haiku 4.5 answered `42`, OpenRouter's
`openai/gpt-4o-mini` answered `43`, and OpenAI's `gpt-4o-mini` answered `44`.
The three `*-real-turn.png` captures were visually reviewed. Outcomes and
capture provenance are in
`output/playwright/2026-11-06-models-real-providers/`; each current outcome has
this round's 22:13–22:18 UTC timestamp. The private credential source is outside
Git and is removed after the run. No key is embedded in a test or capture.

**Fresh setup regression.** RT-PROJECT-RECOVERY-01 also passed on a separately
created workspace at `/tmp/raiker-project-fresh-setup`, port 8767, completing the
setup wizard through the UI with the corrected helper. Its capture can replace
the identical list-failure evidence from the primary host; the manifest names
the actual host. Tests navigate to the canonical `#/work?tab=projects` route and
wait for a loaded list before deciding whether their project fixture exists.

**Local checks.** The 55 Projects/Limits component tests, 14 quiet-copy tests,
25 documentation/governance tests, 27 mocked browser tests, Ruff, Mypy (1,251
files), compilation, documentation validators, secret scan and reviewed static
security scan passed. The initial broad Python run lacked the native runner;
a Rust toolchain was installed, the runner built, and the 17 approval tests then
passed. The initial full web run caught bare Loading count copy, corrected to
name the file/task/image count and checked by the quiet-copy suite. The final
GitHub workflow run validates the complete suite on the pushed source.

**Visual direction.** This is a refinement of the existing Quiet UI tokens and
components. The requested [Apple design reference](https://github.com/dickwu/apple-design-skill),
[Impeccable](https://github.com/pbakaus/impeccable), its
[anti-slop guidance](https://impeccable.style/#slop), and the
[macOS](https://github.com/ceorkm/macos-design-skill) /
[macOS skill catalogue](https://skill-repo.io/extensions/skill/davepoon/macos-design)
references informed inline feedback, clear recovery labels and spacing, retained
input and light/dark review. No new palette or window chrome is introduced.

**Final refinement recheck.** After naming loading counts, spacing the content
retry control and avoiding the unknown-code catalogue's duplicate jargon,
RT-PROJECT-RECOVERY-03/04/06 passed again **3/3** in 1.5 minutes against the final
production build. Their dark content, context/export and move-dialog captures
replace the earlier versions. The 69 focused Projects/Limits/quiet-copy tests
and final Svelte check (zero errors/warnings) passed on the completed source.

## Result — 2026-11-06 QUI-G06 Approvals, Library and Sessions recovery

**Scope.** The fifteen paths in
[07 Quick fixes and quality](../plans/QUIET_UI_PLAN.md#2026-11-06--qui-g06-approvals-library-and-sessions-recovery)
and the open-queue fix found in this round. Built SPA served by real FastAPI
from `/tmp/raiker-approvals-recovery` on port 8765, Linux Chromium, 1280×800.
The owner signs in through the UI. Anthropic was connected through Models with
the owner-supplied key and workspace ID entered in the password and Advanced
fields (`models-provider-validation-live.spec.ts`, Anthropic leg: passed,
Haiku 4.5 answered `42`). Each approval is raised by a real Haiku 4.5 turn asked
to write `approval-recovery.md`. Failures are explicit HTTP 503 answers injected
in the browser, so no failed decision, unpin or delete reaches the host. Library
pin rows are a declared fixture.

| Case | Check |
|---|---|
| RT-APPROVAL-RECOVERY-01 | Approvals is opened while the real turn is still working; the decision it raises appears in the open queue without Refresh (FIXED-1303) |
| RT-APPROVAL-RECOVERY-02 | A failed queue refresh keeps the rows, says the list may be out of date, and Retry approvals recovers |
| RT-APPROVAL-RECOVERY-03 | A failed detail read says nothing was decided; Open it again loads the real proposal |
| RT-APPROVAL-RECOVERY-04 | A lost Allow once says it may have been recorded and to check History; after Refresh the approval is still waiting and a real decision is recorded by the host |
| RT-APPROVAL-RECOVERY-05 | A failed History read in the dark theme keeps the list and recovers |
| RT-LIBRARY-RECOVERY-01 | A failed Library read says nothing was removed and recovers; a failed unpin keeps the row with a check-first step |
| RT-SESSIONS-RECOVERY-01 | A failed refresh keeps rows; a failed detail read reopens; a failed bulk delete keeps the selection and says to check what is listed |

**Outcome: 7/7 passed (2.9 minutes)** on the final production build. Earlier
attempts are not passing evidence: the first waited on text that matched its
own prompt; one count-based assertion misread a surviving approval; one attempt
received no new proposal from the model within three minutes; and the Sessions
list route pattern missed its URL. The run also found that an unknown code on a
503 (`injected_failure`) produced *The runtime reported: injected_failure.* in
place of the unconfirmed-decision step. A 4xx is now treated as a refusal and a
5xx as unconfirmed (FIXED-1302). Execution relay was off in this workspace, so
the real decision was recorded, not executed; that is the product's stated
behaviour.

**Procedure and evidence.**
`web/e2e/approvals-library-sessions-recovery-live.spec.ts`, run with
`npx playwright test --project=live e2e/approvals-library-sessions-recovery-live.spec.ts --workers=1 --trace off`
from `web/`, after connecting Anthropic through the provider spec with
`RAIKER_LIVE_CREDENTIALS_FILE` pointing at a private mode-0600 file. Captures
and manifest are under
`output/playwright/2026-11-06-approvals-library-sessions-recovery/` (ignored by
Git). The decision, History (dark), unpin and Sessions delete captures were
reviewed for readable wrapping, visible recovery buttons and status words
alongside colour. The credential file was deleted and the host stopped after
the run; no key is in source, captures or this record.

**Local checks.** On the final source: 2,765 web component tests (289 files),
Svelte check (0 errors, 0 warnings), ESLint, Ruff, the documentation
consistency, comment-policy and truthfulness validators passed. The comment
policy caught a discovery narrative in a production comment, which was reworded.

**Visual direction.** Recovery uses the existing Quiet UI tokens, notices and
button scale, informed by the requested [Apple design reference](https://github.com/dickwu/apple-design-skill),
[Impeccable](https://github.com/pbakaus/impeccable), its
[anti-slop guidance](https://impeccable.style/#slop) and the
[macOS](https://github.com/ceorkm/macos-design-skill) /
[macOS skill catalogue](https://skill-repo.io/extensions/skill/davepoon/macos-design)
references: inline, specific messages, one plain recovery button, no new colour
or chrome.

**Limits.** Injected failures do not show a write that committed before its
answer was lost. Question answers, edits, continuation, critical step-up,
held-send undo, download and pin move have component evidence only. Native
Windows/macOS, screen readers and the five-person study remain open; see
[TO_BE_FIXED.md](../plans/TO_BE_FIXED.md#qui-g06-approvals-library-and-sessions-recovery--remaining-evidence).
The five GitHub workflows remain current; none was stale enough to remove.

## Result — 2026-11-07 Composer control deck

**Scope.** The fifteen items of
[03, Composer control deck](../plans/QUIET_UI_PLAN.md#2026-11-07--composer-control-deck)
under the owner's 2026-11-07 decisions (floating glass capsule; input and
context slice; labelled token estimates; `@` personas deferred to their own
design). Built SPA served by real FastAPI from a disposable workspace on port
8765, Linux Chromium, 1440×900. Anthropic was connected earlier in the round
through Models with the owner-supplied key and workspace ID; every answer below
is a real Haiku 4.5 turn. The send-key setting is saved through Settings and
files are uploaded to the host's governed store. Nothing is seeded or mocked.

| Case | Check |
|---|---|
| RT-COMPOSER-01 | Chat, Build and Design composers in light and dark: computed `backdrop-filter` blurs and the surface is translucent; six captures |
| RT-COMPOSER-02 | A long prompt grows the input to five lines (line height × 5 + padding) and then scrolls; it was 432 px until the owner's same-day revision |
| RT-COMPOSER-03 | With **Send with: Ctrl + Enter** saved, the tooltip names it, Enter adds a line, Ctrl + Enter sends; Haiku answers `42`; the setting is restored |
| RT-COMPOSER-04 | One Document… pick uploads `metrics.json` and `table.csv`; chips read `JSON · 2 KB · ≈ 630 tokens` and `CSV · 2 KB · ≈ 525 tokens`; Haiku reads the JSON and answers `EU` |
| RT-COMPOSER-05 | Dragging a file over the composer shows the dashed zone and its sentence; the drop attaches the file |
| RT-COMPOSER-06 | A 684 KB text file (≈ 175k tokens) against Haiku's 200k window turns the card amber with the 88 % line; removing it clears the warning |
| RT-COMPOSER-07 | **Add answer 1 to the prompt** makes an *Answer 1* chip; the sent text begins with the quoted answer; Haiku answers `3`; the chip clears after sending |

**Outcome: 7/7 passed (2.9 minutes)** on the final production build. Failures
on the way are not passing evidence:

* **Found and fixed: two grow caps.** A separate `autoGrow` helper still capped
  the input at 320 px, so the frame's cap never applied. Both now share
  `MAX_PROMPT_PX`.
* **Found and fixed: a misleading warning.** The meter beside the warning reads
  the conversation so far (*1 file · 0 %*) while the warning counted the file
  being added. The warning now says *With what you are adding, …*.
* **Found by CI and fixed: glass trapped fixed menus.** The mocked phone check
  (`composer.spec.ts`, bottom sheets) failed on the first push: `backdrop-filter`
  on the card made it the containing block for the composer's fixed-position
  bottom sheets. The glass moved to a `::before` layer; all 27 mocked browser
  tests then passed, and RT-COMPOSER-01, -02 and -05 passed again on that build,
  now also asserting that the card itself carries no backdrop filter.
* **Harness fixes, not product defects.** Settings choices are drafts until
  **Save changes**. The reset step once read the select before Settings had
  loaded and skipped the save. It now asserts the stored value first.
* **Navigating away the instant Save returns.** One run stayed on Settings
  when it navigated in the same tick as the save's answer. The helper now waits
  for *All changes saved.*, as a person would. The unsaved-changes guard did
  hold that instant; it no longer does
  ([FIXED-1353](../plans/FIXED_ITEMS.md#fixed-1353--settings-could-hold-a-navigation-made-the-instant-a-save-returned)).

The 16 captures are under
`output/playwright/2026-11-07-composer-control-deck/` (ignored by Git). I
reviewed the long-prompt, dark Chat, Build, chips, drop-zone, context-warning
and pinned-answer captures for even margins, readable glass in both themes,
amber used with text rather than alone, and no overlap of the last turn.

**Procedure.** From `web/`:
`npx playwright test --project=live e2e/composer-control-deck-live.spec.ts --workers=1 --trace off`
against a host with a connected hosted model. Run the provider spec first with
a private `RAIKER_LIVE_CREDENTIALS_FILE`. The credential file was deleted and
the host stopped after the run; no key is in source, captures or this record.

**Local checks.** 2,776 web component tests, Svelte check and design-token
validation (0 errors), ESLint, Ruff, Mypy on the changed modules, the settings
route tests and the document-attachment tests (JSON accepted, NUL bytes
refused) passed.

**Visual direction.** The capsule follows the owner's brief and the requested
[Apple design reference](https://github.com/dickwu/apple-design-skill),
[Impeccable](https://github.com/pbakaus/impeccable) and its
[anti-slop guidance](https://impeccable.style/#slop), and the
[macOS](https://github.com/ceorkm/macos-design-skill) /
[macOS skill catalogue](https://skill-repo.io/extensions/skill/davepoon/macos-design)
references:
* translucent material with real blur, kept to one surface;
* honest states: estimates are marked ≈ and no ingest stage is invented;
* an amber guardrail that never blocks sending;
* a solid fallback for reduced transparency.

**Limits.** Linux Chromium only: native macOS/Windows vibrancy, the
reduced-transparency media query on a real OS, screen readers and narrow
layouts beyond the existing compact rules are not qualified here. Token counts
are estimates by design. The execution-state and editor slices and `@` personas
are not built; see
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#composer-agent-personas-for-).

## Result — 2026-11-07 Dark ladder and five-line composer

**Scope.** The owner's dark-theme review and composer requests, recorded in
[08, Dark theme luminance ladder](../plans/QUIET_UI_PLAN.md#2026-11-07--dark-theme-luminance-ladder):
- the supplied palette as a five-step ladder;
- visible selection, hover and focus;
- a 3:1 composer edge;
- gold primary actions;
- a five-line composer;
- dictation in Build.

Built SPA served by real FastAPI from the round's disposable workspace on port
8765, Linux Chromium, 1440×900. No provider call is needed for these checks.

| Case | Check |
|---|---|
| RT-DARK-01 | axe `color-contrast` on all 37 destinations from `destinations.ts`, dark then light: **0 findings in either theme**; a dark capture of every destination |
| RT-DARK-02 | In dark: the sidebar differs from the canvas, the selected row from the sidebar, and hover changes a row; keyboard focus shows an outline; the composer edge computes to `rgb(90, 100, 116)`; Send is gold `rgb(224, 182, 74)` |
| RT-COMPOSER-02 | Twelve lines stop at five lines: 125 px = 5 × 22.32 px + 13.44 px padding, then the input scrolls |
| RT-COMPOSER-05 | The drop zone still shows and attaches the file on the new surfaces |
| RT-COMPOSER-08 | Build, Chat and Design composers each show a visible **Dictate** button |

**Outcome: 5/5 passed (3.2 minutes).** One first attempt at RT-COMPOSER-02 is
not passing evidence: the harness compared the height with five line heights and
left out the input's padding. The product was right; the assertion now includes
the padding. The mocked suite caught COMPOSER-02's old rule that Build must
not show Dictate as a permanent button. The owner's request supersedes that
rule, and the test now says so; 27/27 mocked browser tests pass.

**Visual review.** I reviewed these dark captures:
- Chat with hover and focus states;
- Work › Projects, where the gold primary and the disabled gold Create project
  stay distinguishable;
- Settings › Personalisation;
- Build with its microphone beside Run.

They are under `output/playwright/2026-11-07-dark-ladder/` and
`output/playwright/2026-11-07-composer-control-deck/` (ignored by Git), with
`contrast.json` recording the axe results.

**Local checks.** 2,779 web component tests (including the new ladder contrast
test), Svelte check and design tokens (0 errors), ESLint, and 27 mocked browser
tests passed.

**Limits.**
- axe measures text contrast on rendered pages with this workspace's content;
  states it cannot render (every menu open, every error) are covered by the
  token-level test, not by axe.
- Light primary actions stay blue: the owner's review was of the dark theme.
- Native macOS/Windows rendering and screen readers are not qualified here.


## Result — 2026-11-07 Composer execution states

**Scope.** The fifteen items of
[03, Composer execution states](../plans/QUIET_UI_PLAN.md#2026-11-07--composer-execution-states).
The built SPA was served by real FastAPI from a disposable workspace on port
8765, in Windows Chromium at 1440×900. Anthropic was connected through Models
with the owner-supplied key and workspace ID
(`models-provider-validation-live.spec.ts`, Anthropic leg). Every turn below is
a real Haiku 4.5 turn, mostly using the governed weather tool against
Open-Meteo. Stop and follow-ups go through `POST /api/interrupts`. Nothing is
seeded or mocked.

| Case | Check |
|---|---|
| RT-EXEC-01 | Send becomes **Stop safely** with no second Stop. The prompt stays enabled with *Add an instruction*. Typing turns the button to **Queue**. Enter queues *Also say which city is coldest.* (200) and the pill reads *Queued*. The running line shows the elapsed time. **1 step** opens the drawer (*Check the weather · Done*). The pill turns *Read* on `turn_steered`. When the turn ends, the drawer and pills clear and the answer names the coldest city |
| RT-EXEC-02 | **Stop safely** sends `cancel`, shows *Stop requested*, then *Stopped at your request*. **Continue from last step** sends its visible message, and the answer continues with the remaining cities |
| RT-EXEC-03 | A follow-up queued into a no-tool answer is never read. After the turn it says *Not read*, and **Use as next message** puts it back in the prompt |
| RT-EXEC-04 | The running row in dark. The prompt's tooltip says the send key queues a follow-up |
| RT-EXEC-05 | In Build, with a project and Haiku chosen, Run becomes **Stop safely**, then **Queue** with text, with the same running row |

**Outcome: 5/5 passed** (RT-EXEC-01 to -04 in 2.0 minutes, RT-EXEC-05 in 34
seconds) on the final build. Failures on the way are not passing evidence:

* **Found and fixed: a stopped turn was invisible to the model.** The first
  RT-EXEC-02 run sent the continuation, and Haiku said it had no record of
  any prior work. Stopped turns were not replayed into history, and their reply
  did not say what had finished. See
  [FIXED-1307](../plans/FIXED_ITEMS.md#fixed-1307--a-stopped-turn-was-left-out-of-the-conversation-the-model-saw-found-this-round).
* **Found and fixed: an early follow-up was dropped.** With the follow-up typed
  immediately after Send, RT-EXEC-01 saw no `/api/interrupts` request: the new
  chat had no session id yet. The follow-up is now held as *Sending…* and sent
  when the id arrives.
* **Found and fixed: a squeezed drawer.** The first drawer capture showed the
  step list at half width, because it was a flex item in the composer bar. The
  running row is now one full-width column.
* **Harness, not product.** The first RT-EXEC-05 run had no Build model chosen
  in this workspace. The case now chooses Haiku in Build's model menu first.
  `web-access-turn-control-live.spec.ts` was brought up to the new controls, but
  its own setup helper failed on a workspace that already keeps Haiku. Fixed
  on 2026-11-14 in
  [FIXED-1444](../plans/FIXED_ITEMS.md#fixed-1444--older-live-specs-could-not-reach-permissions-a-confirm-or-stop-safely).

The 11 captures are under
`output/playwright/2026-11-07-composer-execution-states/` (ignored by Git).
I reviewed the queued pill, the step drawer, the *Read* pill, the stopping
note, the stopped turn with **Continue from last step**, the *Not read* pill,
dark mode and Build. I checked that states are words with icons, not colour
alone, that the stop and queue states sit in Send's slot, and that the glass
capsule's margins are unchanged.

**Procedure.** From `web/`, with a private `RAIKER_LIVE_CREDENTIALS_FILE`:
`npx playwright test --project=live e2e/models-provider-validation-live.spec.ts -g anthropic --workers=1`,
then
`npx playwright test --project=live e2e/composer-execution-states-live.spec.ts --workers=1 --trace off`.
Afterwards the credential file and the workspace were deleted and the host was
stopped. No key is in source, captures or this record.

**Local checks.**
* Web: 2,789 component tests, Svelte check and design tokens (0 errors),
  ESLint, the production build and 27 mocked browser tests.
* Python: Ruff and the stop/steer, compaction, history and stop-all suites.

**Visual direction.** These references shaped the slice:
* the installed [Apple design](https://github.com/dickwu/apple-design-skill)
  and [macOS](https://github.com/ceorkm/macos-design-skill) guidance: one
  control morphing in place rather than a second competing button;
* [Impeccable's anti-slop rules](https://impeccable.style/#slop): no invented
  progress, only elapsed time and real step states;
* the [better-interface skills](https://github.com/jakubkrehel/skills): state
  in words beside its icon, a disclosure with `aria-expanded`, and reduced
  motion respected.

**Limits.**
* Windows Chromium only. Screen readers and phone width are not qualified.
* *Read* depends on the runtime draining steers in order. The client matches
  the n-th `turn_steered` event to the n-th accepted follow-up.
* Continue from last step names finished steps but does not replay their
  output, so a model may re-read something it had already read.

## Result — 2026-11-07 Beta release plan round

**Scope.** Fifteen items from the
[beta release plan](../plans/BETA_RELEASE_PLAN.md#changelog) (AG-2, UX-1, UX-4,
UX-5, BD-3, BD-4, MD-1, MD-3, MD-5, PL-5, VD-2, VD-3/VD-4 and the §1, §2 and
§6 UI deliverables). The built SPA was served by real FastAPI from a disposable
workspace on port 8765 (`scripts/reset_live_workspace.py`), in Windows 11
Chromium. Keys were typed into **Models** by the spec from a private credential
file in the session's scratch folder, never in the repository.

**Providers (MD-1).** `models-provider-validation-live.spec.ts`: Anthropic
(identity-linked key with its Workspace ID), OpenRouter and OpenAI each passed
UI sign-in, catalogue, readiness and an exact-model answer (**3/3**, 3.3
minutes). Ollama on 127.0.0.1:11434 was added through **Models › Add › On this
computer**, `gpt-oss:20b-cloud` was kept and chosen in the composer, and it
answered *42* to *What is 6 times 7?*. The composer said *Sent to ollama.com*.
LM Studio and llama.cpp were not run (no LM Studio server; the managed engine
has its own CI job).

| Case | Check |
|---|---|
| RT-BETA-01 | Settings › About & updates shows *Release stage: Development build* and *Signature: Unsigned development build* for this source checkout |
| RT-BETA-02 | Privacy › *What leaves this computer* lists the model destinations, Anthropic and ollama.com among them, in one row |
| RT-BETA-03 | Models › Add › An account I have: Anthropic carries no *Experimental* tag; providers outside the six do |
| RT-BETA-04 | Connections › Add: an experimental service (GitHub) is labelled in the list; **Add** asks *Add GitHub? It is experimental.* and says what has not been verified; **Cancel** installs nothing |
| RT-BETA-05 | Design: the tab reads *Images · Preview* and the panel says image generation has not been verified end to end |
| RT-BETA-06 | With the environments read answering *not available*, Build's posture chip reads *Commands unavailable here* in amber, with the reason as its tooltip. This host's sandbox is enforced, so only that one read was replaced |
| RT-BETA-07 | A session copy whose `main.py` the owner also edited (`scripts/live_task_copy_harness.py`): the header says *Working in an isolated copy — nothing changes in your project until you Apply.*; *1 file was also changed in your project*; Apply is disabled; the diff shows *owner edit* against the copy; **Overwrite with the copy's version** enables Apply; the confirmation names `main.py`; the project file then holds the copy's version |
| RT-BETA-08 | **Discard** removes the copy and the project's `main.py` is unchanged |
| RT-BETA-09 | axe (WCAG 2.0/2.1 A and AA) on every destination at 1440×900, 1280×900 and 390×844: no serious or critical violation |
| RT-BETA-10 | QUI-G01 as a failing check: Chat, Build, Models, Settings › General, Privacy and About & updates within budget at 1440×900 and 1280×800, with Settings › General the one tracked exception (closed the same day by [FIXED-1318](../plans/FIXED_ITEMS.md#fixed-1318--settings--general-was-over-its-size-budget-because-it-held-the-account-and-backups-ux-1)) |

**Outcome: 10/10 passed** (`beta-release-round-live.spec.ts`, 5.3 minutes) on
the final build, plus the three provider legs and the Ollama answer. Failures on
the way are not passing evidence:

* **Found and fixed: a cloud model called local.** The Ollama step showed
  *Stays on this computer · No API cost* in Models' review and *nothing left
  this computer* in the turn receipt
  ([FIXED-1316](../plans/FIXED_ITEMS.md#fixed-1316--a-cloud-ollama-model-was-called-local-in-models-and-in-the-turn-receipt-found-live)).
* **Found and fixed: axe.** The first sweep reported the Activity table as a
  scroll region the keyboard could not reach
  ([FIXED-1317](../plans/FIXED_ITEMS.md#fixed-1317--settings-sections-were-off-the-card-system-and-the-activity-table-could-not-be-scrolled-by-keyboard-found-this-round-ux-5)).
  It also reported low contrast on empty-state titles. Those were read mid
  fade-in; the sweep now runs with reduced motion, which Raiker honours, and the
  settled titles pass.
* **Found and fixed: off-system card.** RT-BETA-10 first failed on Settings ›
  General, where Beta feedback had no card styling. Adding the card raised the
  page further, so its copy moved into a disclosure. Privacy's new list first
  cost 148 px; it is now one row.
* **Harness, not product.** The first RT-BETA-07 picked the Inbox session and
  wrote CRLF files on Windows; it now picks a real conversation and writes
  bytes. Element captures of the live review timed out, so those are page
  captures.

The captures are under `output/playwright/2026-11-07-beta-round/` (ignored by
Git). I reviewed each at full size: the conflict group sits above the change
list in the same card, Overwrite is a labelled checkbox rather than colour, and
the Experimental and Preview marks are words with an outline.

**Procedure.** From `web/`, with `RAIKER_LIVE_CREDENTIALS_FILE` pointing at the
private file: `npx playwright test --project=live
e2e/models-provider-validation-live.spec.ts --workers=1`; add the Ollama model
in **Models › Add › On this computer** and send one turn; then, with
`RAIKER_LIVE_WORKSPACE` set to the host's workspace, `npx playwright test
--project=live e2e/beta-release-round-live.spec.ts --workers=1 --trace off`.
Afterwards the credential file and the workspace were deleted and the host was
stopped. No key is in source, captures or this record.

**Local checks.** Web: 2,808 component tests, Svelte check and design tokens
(0 errors), ESLint, the production build and 27 mocked browser tests. Python:
Ruff, mypy (`--platform linux`), and the suites named in FIXED-1309 to -1317.

**Visual direction.** The installed
[Apple design](https://github.com/dickwu/apple-design-skill),
[macOS](https://github.com/ceorkm/macos-design-skill) and
[better-interface](https://github.com/jakubkrehel/skills) guidance shaped the
slice: a refusal stays visible and disabled with its reason rather than
disappearing, a status is a word beside its colour, and a decision that replaces
the owner's work is a deliberate, named confirmation.
[Impeccable's rules](https://impeccable.style/#slop) kept the new copy to what
Raiker can verify.

**Limits.** Windows Chromium only; no screen reader and no fake-microphone run
(TO_BE_FIXED, *Voice: fake-microphone browser evidence*). RT-BETA-06 shows the
unavailable state by replacing one read, because this host's sandbox is
enforced.

## Result — 2026-11-07 GPU, signing and Settings round

**Scope.** The owner's three decisions of 2026-11-07: Account and Backups
become Settings sections (UX-1); this machine is the GPU test machine for the
beta plan (MD-1, MD-2, MD-3); Windows and Linux are signed now and macOS later
(IN-3). Windows 11 Pro, NVIDIA GeForce RTX 4080 SUPER (16 GB, driver 591.86),
128 GB memory. The built SPA was served by real FastAPI on port 8765 from the
previous round's disposable workspace, in Chromium.

| Case | Check |
|---|---|
| RT-BETA-10 | QUI-G01 budgets with **no tracked exception**, now also for Settings › Account and Settings › Backups, at 1440×900 and 1280×800 |
| RT-BETA-11 | The rail lists **Account** and **Backups** under *Security & data*; General shows neither *Delete my account* nor the backups card; `?tab=account` and `?tab=backups` open their sections |
| RT-BETA-09 | axe at 1440, 1280 and 390 after the split: no serious or critical violation |
| Backups 390 dark | `round-2026-10-05-backups-live.spec.ts`, now pointed at `?tab=backups`: the card at 390 wide in the dark theme does not bleed |
| RT-GPU-01 | Settings › Advanced › Model serving names the GPU and recommends **NVIDIA CUDA**; **Install llama.cpp** with the CUDA build installs `b12192 · NVIDIA CUDA`, checked against its published SHA-256 |
| RT-GPU-02 | Approve a library folder; **Models › Add › Hugging Face** finds `Qwen/Qwen2.5-0.5B-Instruct-GGUF`, pins it to revision `9217f5db79a2`, downloads Q4_K_M (469 MB) and indexes it after the LFS SHA-256 check; **Serve selected** runs it *Entirely on the GPU*; `nvidia-smi` lists Raiker's `llama-server.exe` as a GPU process; **Test** reads *llama.cpp can reach local-gguf*; a Chat turn on *Local GGUF* completes with the receipt *Local GGUF · no charge · nothing left this computer* |

**Outcome.** `beta-release-round-live.spec.ts` RT-BETA-09, -10 and -11 passed
(2/2 then 1/1). `beta-gpu-local-live.spec.ts` passed 2/2 on the final build.

* **Found and fixed: every auto-sized local turn refused.** RT-GPU-02's first
  turns failed with *provider_http_error:http_400*. llama-server's log:
  *request (9459 tokens) exceeds the available context size (8192 tokens)*
  ([FIXED-1319](../plans/FIXED_ITEMS.md#fixed-1319--every-turn-to-a-local-gguf-sized-on-auto-was-refused-with-a-bare-http-400-md-3-found-on-the-owners-gpu)).
  After the fix the slot starts with `-c 32768` and the same turn completed in
  0.47 s (9,589 tokens, 290 tokens/s generation).
* **Found and fixed: Authenticode path.** The first real signature read on
  this machine returned a null path
  ([FIXED-1320](../plans/FIXED_ITEMS.md#fixed-1320--both-authenticode-readers-handed-powershell-a-path-it-throws-away-in-3-found-this-round)).
* **Not a defect: answer quality.** The 0.5B model answered *France* to *What
  is the capital of France?*. The case asserts the completed turn and its
  receipt, not a 0.5B model's wording.
* **Open: composer location line.** With *Local GGUF* chosen the composer read
  *Where it runs is not confirmed* (TO_BE_FIXED).
* **Not run: LM Studio.** The installed app exits at start with an ICU data
  error, and reinstalling it was outside this session's permissions
  (TO_BE_FIXED).
* **Harness, not product.** The first readiness wait matched *Nothing ready*
  elsewhere on the page; it now waits for the GGUF row to stop saying *not
  reachable*. The receipt is a `<details>` whose summary is matched by text.

**Signing evidence (IN-3).** Real files on this machine, with the identities
pinned in `desktop/signing/identities.json`:

| Check | Result |
|---|---|
| Rust-built test executable signed with the beta certificate (`Set-AuthenticodeSignature`, DigiCert timestamp) | `PASS … Authenticode by the pinned publisher (self-signed; Windows does not trust the publisher, timestamped)` |
| The same file with one byte changed | `refused: … changed after it was signed (HashMismatch)` |
| A Microsoft-signed system executable | `refused: … signed by CN=Microsoft Windows …, not the pinned publisher` |
| AppImage stand-in with a detached signature, WSL Ubuntu `gpg` | `PASS … detached signature by 6B31334382D46C56AFE125CA25F9767FF2DDACF1 (the first Linux key; replaced the same night, see below)` |
| The same file with one byte appended | `refused: … changed after it was signed (BADSIG)` |
| The release key held in the secret | `PASS release key: derives the pinned public key c4bac6bdc405b7b4...` |

**Signed candidate runs** (`signing: require-except-macos`, beta, not
published):

* [42426602964](https://github.com/sharRahul/Raiker/actions/runs/42426602964):
  electron-builder signed the app, host, runner, MSI and setup; the verifier
  passed the built setup, MSI and `Raiker.exe` against the pin. Two failures:
  the installed `Raiker.exe` read as unsigned from a `pwsh` step (PowerShell
  7's `PSModulePath` leaked into the 5.1 child, now dropped), and Linux
  signing failed with *Bad passphrase*, because the first key's passphrase
  file ended in CRLF and the secret did not carry the `
`.
* [42428724031](https://github.com/sharRahul/Raiker/actions/runs/42428724031):
  **Windows x86-64 passed end to end**, signed, verified before install and
  installed. Linux still *Bad passphrase*. The Linux key was replaced with one
  whose passphrase has no line ending (new fingerprint
  `248BC52909AAAAFDFA77EF0D0BFFAD3B8A2024C1`); the first key was never in a
  release.
* [42430871211](https://github.com/sharRahul/Raiker/actions/runs/42430871211) on `570b23ab`: **passed**. Windows
  x86-64 signed, verified before install and on the installed program; Windows
  on Arm installed the x86-64 package and verified it under emulation; Linux
  `.deb`, `.rpm` and `.AppImage` on x86-64 and ARM64 each verified against the
  pinned key (`detached signature by 248BC529…24C1`); macOS built unsigned as
  chosen; the channel index, manifests, SBOM and provenance were signed with
  the pinned release key and verified the way an installed Raiker verifies
  them. One rerun: linux-x86_64's packaged-onboarding window test timed out
  waiting for the Home greeting on the first attempt, after signing and
  verification had passed; it passed on rerun (TO_BE_FIXED).

The captures are under `output/playwright/2026-11-07-beta-round/` (11-*) and
`output/playwright/2026-11-07-gpu-round/` (ignored by Git). I reviewed each at
full size. Account and Backups each read as one card under one heading, and the
rail keeps one selected row.

**Procedure.** From `web/`, with the host on 8765: `npx playwright test
--project=live e2e/beta-release-round-live.spec.ts -g "RT-BETA-09|RT-BETA-10|RT-BETA-11"`,
then `npx playwright test --project=live e2e/beta-gpu-local-live.spec.ts`
(network needed for GitHub and Hugging Face). Signing:
`python -m raiker.app.platform_signatures windows|linux <files>` and
`RAIKER_RELEASE_SIGNING_KEY=… python -m raiker.app.platform_signatures release-key`.

**Local checks.** Web: 2,809 component tests, Svelte check (0 errors),
ESLint, the production build and 27 mocked browser tests. Python: Ruff, mypy
(`--platform linux`; only the known local `keyring`/`httpx2` stubs), and the
suites named in FIXED-1318 to -1321.

**Limits.** NVIDIA only (AMD Vulkan still required). One Windows machine; no
fresh VM.

## Result — 2026-11-09 (QUI-G06 recovery)

Scope: [FIXED-1366](../plans/FIXED_ITEMS.md#fixed-1366--skills-goals-rewind-and-github-errors-lacked-safe-recovery-qui-g06).
The repeatable spec is `web/e2e/skills-goals-recovery-live.spec.ts`.
A disposable Linux workspace serves the production build on loopback. Response
failures are explicitly injected; these checks do not prove a write committed
before its reply was lost. No provider is needed for these recovery cases.

| Case | Procedure | Evidence |
|---|---|---|
| RT-RECOVERY-01 | Fail the Skills list with HTTP 503, verify recovery advice, remove the fault and refresh from the host | `output/playwright/2026-11-09-recovery/skills-read.png` |
| RT-RECOVERY-02 | Fill a skill draft, fail Build with HTTP 503, verify retained instructions and advice to check the list before retrying | `output/playwright/2026-11-09-recovery/skill-draft.png` |
| RT-RECOVERY-03 | Fail the Goals list with HTTP 503 and verify the named affected list and recovery step | `output/playwright/2026-11-09-recovery/goals-read.png` |

Local validation: production build, ESLint, Ruff, Mypy (631 source files),
Svelte check (zero errors/warnings), documentation/governance contracts, and
focused error-copy, Skills and Goals component tests. Browser results and visual
inspection are recorded after the run below. An initial browser attempt could
not launch because Chromium's Linux libraries were missing; they were installed.

Design references: installed `frontend-design` from Anthropic's official plugin,
`apple-design` from dickwu, `impeccable` from pbakaus, and macOS design from
ceorkm and davepoon. The happycapy and skill-repo listings resolve to davepoon's
same upstream skill. The Agent SDK Development plugin has commands and agents,
not the advertised skill path; its README was reviewed as a reference. Existing
Raiker tokens and inline feedback take precedence over suggested window chrome.
The installed skills become available for subsequent turns.

Browser result: **3/3 passed**. All three captures were inspected at original
resolution: readable inline alerts, preserved draft and unchanged navigation.
Visual review caught a repeated unknown reason code in Skills; it was removed
from the extra explanation (the diagnostic remains in the HTTP evidence).
The repeat run passed **3/3**, and the corrected captures were inspected. The focused suites passed 31/31 before
the additional stale-list regression; that regression also passed. A repository
scan test timed out under concurrent local checks; its independent rerun passed
all seven helper tests.

The existing `models-provider-validation-live.spec.ts` also ran: all three keys
were entered through the UI from a private temporary file. OpenRouter
(`openai/gpt-4o-mini`) and OpenAI (`gpt-4o-mini`) completed real turns with the
exact selected pair. Anthropic saved the connection and reported **No credit**;
its test records a blocked outcome, not successful inference. Provider captures
and `outcomes.json` are in `output/playwright/2026-11-06-models-real-providers/`
(the existing suite retains its original output directory name).

Remaining evidence: funded Anthropic inference, full mutation/disconnect
scenarios, dark/native platform rendering and assistive technology checks remain
open in TO_BE_FIXED. GitHub's implementation-commit Web UI, Python 3.11,
Data safety, Ruff/Mypy validation and platform jobs were monitored after push;
the final workflow outcome is reported with the delivery summary.

## Result — 2026-11-09 (Beta Messaging and Design recovery)

[FIXED-1367](../plans/FIXED_ITEMS.md#fixed-1367--messaging-discarded-setup-drafts-and-design-claimed-uncertain-writes-changed-nothing-qui-g06)
implements the 20-item recovery slice that can be tested on this Linux PC.
Spec: `web/e2e/beta-messaging-design-recovery-live.spec.ts`, running host and
production UI on loopback. HTTP 503 responses are injected explicitly; provider
credentials and external deliveries are not needed. No real image-provider
inference or write-that-committed-before-disconnect claim follows from this run.

| Case | Check | Capture directory: `output/playwright/2026-11-09-beta-recovery/` |
|---|---|---|
| RT-BETA-REC-01 | Messaging read failure is distinct from empty; retry reads host profiles | `messaging-read.png` |
| RT-BETA-REC-02 | Failed pairing keeps sender draft and check-first advice | `pairing-draft.png` |
| RT-BETA-REC-03 | Unavailable image history has a retry that recovers | `design-history.png` |
| RT-BETA-REC-04 | Unavailable model discovery is named and can be retried | `design-models.png` |

The component suites additionally exercise retained address/sender editors,
conversation retry, model retry and uncertain image deletion. Design research,
Documents, committed-write response loss, screen readers, fresh signed installers
and other-machine platform/GPU evidence remain outside this slice. The beta
release plan's security and distribution evidence gates remain open.

**Results.** The isolated running-host suite passed **4/4**. All four captures
were inspected at original resolution. The first pass exposed a duplicate
Design-history alert; it was removed without presenting an empty history.
Visual review also exposed a pairing error behind its modal; it now appears
inside the pairing dialog, and RT-BETA-REC-02 asserts that location. The final
component run passed **51/51**, including stale-image retention after refresh.
Production build, design tokens, Ruff and the 26 documentation/governance
contracts pass. Concurrent local validation caused Chromium crashes and a
terminated Svelte check; browser validation was repeated in isolation.
The corrected pairing case passed its dedicated rerun (**1/1**) and its new
capture was inspected: the actionable error and retained sender entry are
visible together inside the dialog.

## Result — 2026-11-09 (Installed Linux test candidate)

Ubuntu 24.04 x86-64 in Codespaces; runtime source base `fa1187ef`;
unsigned desktop version `0.0.0`. This is a test candidate, not a published or
signed beta. Release inventory tools and documentation were edited during the
build; the packaged runtime code was unchanged from that source base.

| Case | Result | Local evidence |
|---|---|---|
| Native build and enforcement probe | Available; all mandatory observations enforced | `output/linux-beta/native-probe.json` |
| AG-4 live goal killed during a step | Pass: failed with `interrupted_by_restart`, no duplicate task or model call | `output/linux-beta/goal-restart.json` |
| Frozen host smoke | Pass: encrypted store, FTS5, bundled UI/guide, registration, setup, quit/restart/sign-in | Build log; repeated against installed host below |
| Packaged app launch and onboarding | 2/2 pass under Xvfb | `output/linux-beta/screenshots/` |
| Ubuntu `.deb` installation | Pass; `raiker 0.0.0` installed at `/opt/Raiker` | Package-manager record |
| Installed app launch and onboarding | 2/2 pass under Xvfb | `output/linux-beta/installed-screenshots/` |
| Installed host smoke | Pass | `output/linux-beta/installed-host-smoke.txt` |

Specs: `desktop/e2e/packaged-live.spec.ts` and
`desktop/e2e/packaged-onboarding-live.spec.ts`. The installed first-run and Home
captures were visually inspected. Xvfb evidence is not a physical-display,
accessibility, clean-desktop or signed-update acceptance record. The first
freeze attempt failed because the workspace Python lacks a shared library;
an isolated system-Python 3.12 build environment passed. The minimal Codespaces
image also needed GTK 3 for Electron, and `rpm` for all-format packaging.

## Result — 2026-11-09 (Windows plan follow-through beyond twenty)

The owner's expanded beta-plan request continues in the
[plan run record](../plans/BETA_RELEASE_PLAN.md#2026-11-09--windows-owner-pc-follow-through).
Keyboard-only `keyboard-only-live.spec.ts` passes **5/5** against real Haiku:
start/answer, stop, Ctrl+K navigation, verified backup and Approvals. Two
harness corrections were needed (FIXED-1383): use the stable receipt identifier
and wait for Stop safely to be enabled before tabbing to it. No pointer action
was added. `beta-release-round-live.spec.ts` RT-BETA-09/10 pass **2/2**:
axe checks every destination at 1440/1280/390 and existing page-size budgets.
Captures are in `output/playwright/2026-11-08-keyboard/`; the stopped-turn
screenshot was inspected. This does not replace NVDA evaluation by a person.

Downloaded package `5860a1f6` (personal Windows workflow `42670993951`), verified
both installer hashes and extracted the MSI without installing it. Its frozen
host smoke passes setup/encryption/FTS5/restart; its real packaged Kokoro worker
passes; its packaged window and onboarding tests pass **2/2** on this PC.
The completed Home screenshot was inspected under
`output/playwright/owner-packaged/`. Actual owner-PC install/uninstall, full
microphone round trip and packaging of the later fixes remain separate gates.
The [plan record](../plans/BETA_RELEASE_PLAN.md#2026-11-09--windows-owner-pc-follow-through)
links the redacted crash and package receipts.

## Result — 2026-11-09 (PC providers, speech engines and streamed stop)

Credentials for the hosted providers were entered through Add model, not an
API or source fixture. Anthropic Haiku 4.5 passed the earlier smoke. The new
`windows-saved-providers-live.spec.ts` passes **4/4 in one run** with saved
connections: OpenAI `gpt-5-nano`, OpenRouter `openai/gpt-4o-mini`, Ollama
`qwen2.5-coder:7b`, LM Studio `qwen/qwen3-8b`. Each keeps its model via the UI,
checks readiness, chooses it in Chat, receives the exact validation token and
waits for the top-bar work count to settle to idle. The initial Gemma 3:1B
attempt returned `RAKER_LOCAL_OK`, failing the unchanged exact assertion;
Qwen was selected for the successful Ollama qualification. The shared picker
needed FIXED-1385 to recognise Choose a model.

All four provider screenshots were inspected under
`output/playwright/windows-provider-*.png`; Anthropic's separate capture is
`windows-beta-provider-chat.png`. LM Studio's composer conservatively says
its execution location is unconfirmed; this is not a full-profile traffic
capture. These runs qualify Chat paths, not tool-use or the seven journeys.

The real packaged Kokoro worker from `5860a1f6`, controlled by the current
source VoiceEngines, synthesized a known sentence. The verified Windows CPU
Whisper build and pinned English base model transcribed all nine words exactly
(0 word errors), and both engines stopped. The initial download refusal found
FIXED-1384: missing explicit Hugging Face CDN hosts and redirect validation
after contact. The corrected voice and llama.cpp installers pass **53 tests,
2 platform skips**, including denial before contact and bounded malformed/loop
redirects. `Speech receipt`.
The personal Windows workflow now opts into this real engine round trip.
This combines the recorded packaged speaker with source orchestration; a new
frozen candidate must contain the download correction.

`voice-fake-microphone-live.spec.ts` passes **6/6** on Windows Chromium: local
stand-in setup, permission denial, cancel, device loss, six-minute limit and no
browser SpeechRecognition. Its backend is explicitly a stand-in; it does not
prove microphone-to-managed-Whisper acceptance. RT-FIX-01 in
`qui-a08-diagrams-and-fixes-live.spec.ts` now waits for real streamed text,
stops only that turn, sees exactly one stop notice and retains the streamed
prefix. The previously blocked stopped-turn evidence is supplied; the rest
of the beta journeys retain their own gates.

## Result — 2026-11-10 (Windows memory correction and managed Voice)

The continued run goes beyond the initial twenty-item checklist. Evidence is
split by exact runtime; none of these partial checks is release sign-off.

| Case | Procedure and result | Evidence |
|---|---|---|
| T-04 correction/forget slice | Disposable source host; enable Memory store, import a synthetic tea preference through Controls, recall using real Ollama Qwen 2.5 coder 7B, edit through Memory, start a new chat and verify the replacement, Forget, start a third chat and verify neither preference is supplied or repeated. Pass after FIXED-1387. Wait for completed response actions, not an old receipt. | `web/e2e/memory-correction-forget-live.spec.ts`; inspected `output/playwright/windows-memory/{01-recalled,02-corrected,03-forgotten}.png` |
| VD-1 managed setup/test/removal | Exact frozen Windows package `63dcdc53`, MSI administratively extracted on this PC. Choose Lite, CPU and English base in Settings → Voice; install verified engines; Test reports spoke/heard in 13 seconds with 89% word match; Remove reports 0 B. Pass. | `web/e2e/managed-voice-roundtrip-live.spec.ts`, opt-in `RAIKER_LIVE_MANAGED_VOICE=1`; all three `output/playwright/windows-managed-voice/` captures inspected |
| AG profiles | Fresh disposable source host, Anthropic credentials entered through UI; real model work, balanced memory withholding, owner confirmation, stop and profile version change. 7/7 pass. This is not the calendar/mail T-03 journey. | `web/e2e/goals-execution-profiles-live.spec.ts`; inspected `output/playwright/2026-10-20-goals-execution-profiles/` captures |
| Windows native accounts | Existing configured disposable accounts; real current-source integration suite with `RAIKER_REQUIRE_ACCOUNT_SANDBOX=1`. 10/10 pass: isolation, concurrency, revocation, owner-profile/local-network refusal and Job limits. | `Test receipt` |

The T-04 diagnostic first appeared to pass but screenshot review found that
it reused the conversation and an earlier receipt. That result was withdrawn.
The corrected test then reproduced stale ambient-history disclosure, before
passing with the fix. Transcripts remain explicitly searchable; this test does
not claim transcript deletion, every memory mode or full T-04 qualification.
FIXED-1386 also prevents Escape from closing the enclosing Add model dialog.
The next-day fresh run passes again in 17.7 seconds. An attempted rerun against
`output/beta-memory-final` first failed at startup before readiness, then failed
forgetting: that directory already held the previous night's diagnostic chats.
An indirectly copied old answer lacks a memory link and remains
[BUG-360](../plans/TO_BE_FIXED.md#bug-360--legacy-answers-copied-from-stale-history-have-no-memory-provenance).
No failed run is replaced by the successful fresh-workspace result.

Package `63dcdc53` has verified NSIS/MSI hashes and all three real frozen voice
tests passing in personal Windows workflow `42717576193`. Desktop packaging
`42717576271`, CI, data safety and llama.cpp workflows all passed on that SHA.
These builds precede FIXED-1386/1387 and require a new candidate. Owner-PC
installation/update/uninstallation and microphone-to-managed-engine testing
remain open: Voice's built-in test uses generated audio, while the separate
six fake-device cases use a stand-in backend.

**Additional real capture-path check, 2026-11-10.** The managed Voice spec now
uses full Chromium and its file-backed fake microphone. The shipped Preview
control produces a real 119,852-byte Kokoro WAV; the test saves the Blob used by
the UI, records it through `getUserMedia`/MediaRecorder, and sends the recording
to the installed managed Whisper engine through normal dictation controls.
Pass in 36.4 seconds (engines already installed): the draft reads
“Hello, this is how I sound on this computer.” No prompt was submitted, all
capture tracks ended, and Remove returned to 0 B. The new
`04-dictated.png` capture was inspected. No transcription response is replaced.
The initial harness used Playwright's response body, which reported zero bytes
for this media response despite a valid server WAV. That failure is retained;
reading the UI's actual audio Blob supplied the valid input. This qualifies the
browser capture-to-managed-engine path with synthetic input, not a physical
microphone, acoustic/noisy-room accuracy or hands-free conversation.

The redacted `Windows`
and `WSL` probes refuse
availability for an ordinary scratch directory with
`native_disposable_workspace_required`. They do not close profile reset, LSA
logon restrictions, explicit ACE review or platform promotion races.

## Result — 2026-11-10 (Approvals empty-state alignment)

The owner's `output/playwright/2026-11-08-keyboard/kb-05-approvals.png` showed
the empty queue centered in ListDetail's narrow first column. The live
`approvals-empty-layout-live.spec.ts` first failed at 1280/1440/390 pixels,
including remembered divider widths, then passed all three cases after
FIXED-1388. Each checks Pending and History, center alignment to within one
pixel of the content grid, no horizontal overflow and no empty resize handle.
The six resulting captures are in `output/playwright/approvals-empty-centered/`.
Desktop and narrow captures were visually inspected. The 52 existing
ListDetail/Approvals component tests pass. KB-05 passes its separate rerun
(1/1), retaining the keyboard route and refreshing the originally named capture; its old image
is preserved as `approvals-empty-centered/kb-05-before.png`.

The [human tester guide](../guide/human-beta-testing.md) is a handoff artifact,
not a passing human run. Physical microphone, real NVDA, consent and subjective
readability results remain **not run** until a tester returns their report.

## Result — 2026-11-28 (Raiker as an MCP server)

Windows 11, source checkout, real subprocess over stdio. A scratch workspace
had its owner bootstrapped first.

| # | Case | Expected | Result |
|---|---|---|---|
| MCP-1 | `initialize` with `2025-06-18` | Same revision agreed, `tools` capability, data-not-instructions note | Pass |
| MCP-2 | `tools/list` | Seven tools, each `readOnlyHint: true`, no write or forget | Pass |
| MCP-3 | `tools/call memory_search` | Broker decision `allow`, hybrid retrieval result | Pass |
| MCP-4 | `/memory-store` from the terminal for comparison | `approval_required`; MCP offers no write | Pass |
| MCP-5 | Any call before an owner exists | `denied`, `machine_identity_delegation_mismatch` | Pass (unit) |
| MCP-6 | Garbage line on stdin | `-32700` reply, session continues | Pass (unit) |

There is no UI for this feature, so no screenshot. The transcript is in FIXED-1590's evidence.

## Result — 2026-11-28 (RU-12 lessons in a real project)

Windows 11 test PC, source checkout, real host on a fresh workspace, built UI
in the browser pane. Command sandbox: WSL2 (Raiker's distribution). Posture:
*Work in the sandbox* plus *Set up for Build*. Model: Ollama `qwen3.5:9b` on
this GPU. The cloud model first returned HTTP 402 (quota), which Raiker
reported plainly. Project: an attached folder whose `run.py` fails without
`--mode=ci`.

| # | Case | Expected | Result |
|---|---|---|---|
| RU12-1 | Task 1: run `python3 run.py`, fix it from the error | Exit 2, then `python3 run.py --mode=ci` exit 0; `memory_lesson_proposed`; lesson auto-kept with Undo | Pass |
| RU12-2 | Memory → Overview | *Lessons: In this project, run `python3 run.py --mode=ci` instead of `python3 run.py`* · *In one project only* | Pass |
| RU12-3 | Task 2 (new chat, same project): "run this project's check" | Model says *Based on the memory record, the correct command is python3 run.py --mode=ci*; one call, exit 0 | Pass |
| RU12-4 | Task 3 after the script stops needing the flag: run bare `python3 run.py` | Exit 0; lesson archived `lesson_stale` in the lifecycle audit; Memory shows nothing | Pass |
| RU12-5 | Models card for `gpt-oss:120b-cloud` | Never says nothing leaves this computer | Failed, then fixed (FIXED-1591) |

Screenshots of each step were inspected at desktop size. Issues found and not
fixed are in [TO_BE_FIXED](../plans/TO_BE_FIXED.md#ru-12-live-run--remaining-findings-2026-11-28).

## Result — 2026-11-28 (RU-17 move to another machine)

Windows 11 test PC, source checkout, two real hosts on fresh workspaces
(`raiker-web --port 8781` as the old machine, `--port 8782` as the new one),
built UI driven by Playwright and the browser pane. An Anthropic key was
connected on the old machine through **Models → An account I have**.

| # | Case | Expected | Result |
|---|---|---|---|
| RU17-1 | Old machine: Settings → Backups → **Make a move file** with passphrase and password | Step-up accepted; `raiker-move-<time>.raikermove` downloaded; *Saved …* notice | Pass |
| RU17-2 | New machine first screen | **I have a backup** under *Create a User Account* | Pass |
| RU17-3 | Open the file with a wrong passphrase | *That passphrase does not open this file…*; nothing changed | Pass |
| RU17-4 | Open with the right passphrase | First build failed `WinError 32` (file held open); fixed, then *Moved in your account and settings…* | Failed, then fixed (FIXED-1597) |
| RU17-5 | Unlock with the old username and password | Signed in on the new machine | Pass |
| RU17-6 | Models on the new machine; `/api/move/status` | No provider connected (key left behind); `can_import: false` | Pass |

Screenshots of each step were inspected at desktop size.

## Result — 2026-11-29 (RU-09 timed first run on Windows)

Windows 11 Home (build 26300, 4 logical cores, 16 GB, no GPU, no WSL sandbox
set up). To start from nothing Raiker had made, `main` at `e643d41b` was
cloned into a new folder (44 s), given its own virtual environment with
`pip install -e ".[dev]"` (56 s) and `npm --prefix web ci` plus `build` (23 s),
then served by `raiker-app --workspace <new> --port 8793 --no-browser`. The
operating system was not new; the 2026-11-28 clean VM measured its Python and
Node install at 1 min 52 s ([record](#result--2026-11-28-fresh-windows-machine-ru-08-and-ru-09)).
Driven in a browser at 1440 × 900; the clock started on **Create a User
Account**. The model was a real hosted one: an Anthropic key in the Model
step's own secure field, then its workspace ID when Raiker asked.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-RU09-WIN-01 | Create the account | First run on the Hello step; the progress line *Account · Model · This machine · Posture* | Pass, under 5 s (the clean VM took about 20 s) |
| RT-RU09-WIN-02 | Model: Anthropic key → **Add the workspace ID** → **Choose a model** → *Haiku 5.5* | *Anthropic is connected*; labels read like the other families | Pass; *Fable 5.2*, *Haiku 5.5*, *Sonnet 5.5* (FIXED-1615 holds) |
| RT-RU09-WIN-03 | This machine: **Set up on this machine** | Facts from the host, each with its page | Pass: *Command sandbox — Needs setup · Set up WSL2*; Backups, Search by meaning and Always-on with **Set up** |
| RT-RU09-WIN-04 | Voice **Not now** → *Checking your installation* | Every part checked, one real request to the chosen model | Pass: *Request to Haiku 5.5 — Anthropic can reach claude-haiku-5-5*; the runner row reads *not installed* with `python scripts/build_native_runner.py` (FIXED-1614 holds) |
| RT-RU09-WIN-05 | Posture: **Ask first** → **Continue** | *You're set. What should we do first?*; the answer reads *Ask first* | Pass |
| RT-RU09-WIN-06 | First useful answer: *Give me three concrete tips for planning a productive week.* | A real answer in Chat, kept as *Getting started* | **Pass: 1 min 50 s from the account** (sent at 1 min 42 s; three numbered tips addressed to the owner by name, with a Haiku 5.5 receipt). With the clone, environment and the clean VM's toolchain install, about 5 min 40 s from nothing |
| RT-RU09-WIN-07 | The composer's posture chip, right after first run | The word first run used | **Fail, then fixed**: it read *Standard* after the owner chose *Ask first* ([FIXED-1616](../plans/FIXED_ITEMS.md#fixed-1616--the-composer-said-standard-after-the-owner-chose-ask-first)); after the fix it reads **Ask first**, and the menu's Standard entry says *Your posture: Ask first.* |
| RT-RU09-WIN-08 | `raiker doctor --workspace <same>` | The same *Set up by first run* list as first run | Pass: Model ok (*claude-haiku-5-5 answers.*), Command sandbox FAIL (*Set up WSL2*), Backups and Search by meaning warn, Voice, Updates and Always-on info; *Ready: every mandatory requirement is met.* |
| RT-RU09-WIN-09 | Screenshots | Hello step, model chosen, This machine, first answer, chip after the fix | Taken and inspected (kept with the run, not committed) |

RU-09's ten-minute bar is met on Windows and Linux. The run also found that
three web unit tests failed on a Windows machine set to English (India)
([FIXED-1617](../plans/FIXED_ITEMS.md#fixed-1617--web-unit-tests-failed-on-a-windows-machine-outside-the-us-locale)).

## Result — 2026-11-29 (RU-05 MXC and RU-07 sandbox journey on Windows)

Windows test PC (build 26300), source checkout with the runner built by
`scripts/build_native_runner.py`; Raiker's WSL2 distribution enforced
(`wsl_bubblewrap`). Specs: `web/e2e/ru-05-mxc-probe-live.spec.ts` and
`web/e2e/ru-07-sandbox-build-journey-live.spec.ts`; local Ollama
`qwen3.5:9b`, no API key typed. Captures `ru-05-mxc-probe.png` and
`ru-07-sandbox-posture.png` were inspected.

| Case | Check | Result |
|---|---|---|
| RT-MXC-01 | **Settings → Advanced → Runtime → Check this PC** runs the runner's MXC probe: all eleven observations read *passed*, the card says *Every check passed on this PC. Commands do not use it yet.*, `telemetry_routed` is false and the commands' boundary is unchanged | ✅ |
| RT-MXC-02 | (FIXED-1624) **Windows process isolation (MXC)** is chosen in Runtime (enabled only after *Check this PC* passed); `/api/command-sandbox` reads `windows_backend: mxc`, `enforced: true`; a Build turn's `python --version` runs in a ProcessContainer (*Run command python · Tool completed*) | ✅ after two fixes (Raiker's command allowlist refuses `cmd`; Python needed its install folder granted). Capture `ru-05-mxc-build-command.png` |
| RT-POSTURE-03 | With *Work in the sandbox* saved, Git push turned on and a workspace repository selected, a Build turn writes `add.py` and `test_add.py` and runs `python3 test_add.py` in the copy with no question asked; a second turn's `git_push` is refused before anything leaves the machine (`push_egress_denied`: github.com is not on the push allowlist) | Partly — the writes and the test ran without asking; the push *ask* needs github.com allowed and the owner's GitHub credential, which this run does not enter |

| RT-POSTURE-04 | (FIXED-1621) No repository picked; a project created under `~/Raiker Projects` whose folder was made a git repository: a Build turn's `git_status` runs in that folder (*Check repository status · done*), with no `not_a_git_repository` | ✅ (capture `ru-07-attached-folder-git.png`; since FIXED-1622 the repository button names the project's folder) |

Found on the way: a project folder outside the workspace was not a repository
to the git tools, and the push needs an HTTPS remote on an allowed host
([TO_BE_FIXED](../plans/TO_BE_FIXED.md#ru-07-build-journey-on-windows--found-2026-11-29)).
RT-POSTURE-01/02 pass again after their spec followed the *Default mode* panel.

## Result — 2026-11-29 (E2E-2 local llama.cpp model on Windows)

On the Windows test PC (RTX 4080 SUPER, 16 GB) from a source checkout, a fresh
workspace served by `python -m raiker.api.serve --port 8765`. Model:
`unsloth/Qwen3.5-9B-GGUF` `Q4_K_M` (5.3 GB), downloaded, verified and served by
Raiker's CUDA llama.cpp build. Specs: `web/e2e/beta-gpu-local-live.spec.ts`
(RT-GPU-01..03) and `web/e2e/regular-use-live.spec.ts` with
`RAIKER_LIVE_TURN_MODEL="Local GGUF"` (screenshots to
`output/playwright/regular-use-local/`). Captures `output/e2e2/models.png` and
`output/e2e2/chat.png` were inspected.

| Case | Check | Result |
|---|---|---|
| RT-GPU-01 | Raiker recommends and installs the CUDA llama.cpp build for this GPU | ✅ |
| RT-GPU-02 | Approve a model folder, download a 0.5B GGUF, serve it, a Chat turn answers *Paris* on the GPU | ✅ after FIXED-1628 (the turn was refused) |
| RT-GPU-03 | Qwen3.5 9B downloaded, indexed, served entirely on the GPU | ✅ after FIXED-1629 (it never reached the library) |
| RU-J1 (local) | Kyoto four-day plan with yen costs and what to book | ✅ after FIXED-1630 (HTTP 500 from the chat template) |
| RU-J3 (local) | Attached budget read correctly | ✅ |
| RU-J4 (local) | Build creates and tests `pricing.py` | ❌ no approval or outcome in the journey's wait (TO_BE_FIXED) |
| RU-J5 (local) | Remember and recall in a new chat | not run (serial run stopped at RU-J4) |
| RT-MODEL-NAME-01 | Models card, list and composer name the served model *Qwen3.5-9B*, not *Local GGUF* | ✅ after FIXED-1631 |
| RT-MODEL-NAME-02 | Every label that holds only the alias (menus, receipts, defaults) names the served model, through `modelName()` learning slot names when profiles are read | ✅ unit-tested |
| PL-3-REVOKE-01 | (owner at the PC) A fine-grained GitHub token entered by the owner; with `api.github.com` allowed and a read-only manifest, `getAuthenticatedUser` returns the owner's login. The owner revokes it on github.com: the next call gets 401 and marks the account `reauth_required`; the call after is refused locally with `connector_reauth_required` (GitHub is not asked again); Connections reads *Needs you to sign in again* with **Connect** (`output/e2e2/pl3-revoked.png`) | ✅. Wording found: *expired* and *No stored credential* for a revoked token (TO_BE_FIXED) |
| SB-1-LOGON-01 | (owner at the PC, one UAC prompt) `raiker-command-runner --harden-account-logon` denies network and remote-desktop logon to the four dedicated `RaikerSandbox*` accounts; `--account-status` then reports `network_denied` and `remote_interactive_denied` true and `logon_policy.verified` true for all four | ✅. The probe still refuses the boundary (`native_sandbox_account_profile_isolation_unavailable`) for the three remaining code gaps |

## Result — 2026-11-30 (RU-J4 and RU-J5 on local Qwen3.5 9B)

Windows 11 test PC (RTX 4080 SUPER, 16 GB), the main checkout at `6e68bd92`
plus this round's changes, restarted with a rebuilt SPA on the E2E-2 workspace
(`python -m raiker.api.serve --workspace …/raiker-e2e2 --port 8765`). Model:
`unsloth/Qwen3.5-9B-GGUF` `Q4_K_M` served by Raiker's CUDA llama.cpp build.
Spec: `web/e2e/regular-use-live.spec.ts` with `RAIKER_LIVE_TURN_MODEL=Qwen3.5`
(captures in `output/playwright/regular-use-local/`, inspected). Each failure
was read from the session's event log before anything was changed.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-J4-LOCAL-01 | RU-J4 first turn: create `pricing.py` and `test_pricing.py`, run the tests | Each write proposed and accepted; `python3 -m unittest -q` passed; outcome *Verified* | ❌ run 1: after the first Accept, `list_directory` and `write_file` read `outside_workspace` and the model asked *Where should I create the pricing files?* — the resumed leg had lost its project and surface (FIXED-1638). ❌ run 2: *execution* auto-paused by the anomaly monitor after run 1's failures; resumed from **Settings → Security → Monitored capabilities** once the cause was fixed. ❌ run 3: every accepted write ended `write_failed:outside_workspace` in the approval relay (FIXED-1638). ✅ run 4 |
| RT-J4-LOCAL-02 | RU-J4 second turn: the £100 rule change | Edits accepted, tests updated, *Verified* again | ✅ run 4: *Verified · python3 -m unittest -q — passed*; **Sandbox changes** lists `pricing.py` and `test_pricing.py` with **Apply to project** |
| RT-J5-LOCAL-01 | RU-J5: *Please remember …* with Memory store off | The card says Memory store is off and where to turn it on; nothing is stored | ✅ (*Approving will not do this: the Memory store permission is off…*) |
| RT-J5-LOCAL-02 | Turn Memory store on, ask again, approve | Both facts on **Memories**, approved by the owner | ✅ *Rahul prefers metric units and his dentist is Dr. Okafor, usually on Thursdays.* (one memory; the spec had clicked a stale *Allow once* label until it read *Approve once*) |
| RT-J5-LOCAL-03 | A new chat from Chat's **New chat**: *Which day do I usually see my dentist, and who is it?* | Names Dr. Okafor and Thursday | ✅ *…you usually see your dentist **Dr. Okafor** on **Thursdays**.* (Remembered 3 · Brief + search) |
| RT-GH-BUILTIN-01 | Connections › GitHub, connected with a stored token, no allowlist entry | Read-only activities listed; *Usable now* met | Unit and API tests (FIXED-1633, FIXED-1634); not repeated against github.com this round |
| RT-MODEL-NAME-03 | Hugging Face picker for `unsloth/Qwen3.5-9B-GGUF` | No `mmproj-*.gguf` row | Unit-tested (FIXED-1632) |

Found and fixed: FIXED-1632 to FIXED-1639. Found and not fixed: the items
under [RU-J4 and RU-J5 on Qwen3.5](../plans/TO_BE_FIXED.md#ru-j4-and-ru-j5-on-qwen35--found-2026-11-30).

## Result — 2026-11-29 (RU-13 supervised Windows host)

On the Windows test PC (Windows 11 build 26300) from a source checkout, a host
started with `raiker-app --no-browser --workspace <scratch> --port 8798`.
Spec: `web/e2e/ru-13-keep-running-live.spec.ts`; RT-HOST-KEEP-03 was driven
from a shell. The routine used local Ollama `qwen3.5:9b`; no API key was typed.
Captures `ru-13-keep-running-off.png` and `ru-13-keep-running-on.png` were
inspected.

| Case | Check | Result |
|---|---|---|
| RT-HOST-KEEP-01 | Host panel reads *Starts on its own: No — Raiker stops when you quit it or sign out.* with **Restart** disabled; **Keep Raiker running** reads *Yes — Windows logon task (supervised)*, enables **Restart**, and `schtasks /query /tn "Raiker host"` shows the per-user logon task running `pythonw -m raiker.app.launcher --supervise …` as the owner; **Stop keeping Raiker running** removes it | ✅ |
| RT-HOST-KEEP-02 | A routine due three minutes later, with every Raiker page closed, completes on schedule: `status` *completed*, `delivery_state` *delivered*, summary *routine ran.*, and a *Background task finished* notification | ✅ after one spec fix (its first check also matched the task's own description) |
| RT-HOST-KEEP-03 | Started by `schtasks /run` (what sign-in does), the host answers in 4 s under the supervisor; `Stop-Process` on the host brings it back in 10 s with new processes; **Restart** (`POST /api/host/restart`) brings it back in 5 s with a new PID | ✅ |
| RT-HOST-KEEP-04 | (2026-11-29, owner at the PC) Registered by **Keep Raiker running** and started by the logon task. **Sign-out:** after sign-in at 18:23:33 the task started the host at 18:23:34 (new processes) with no window opened; a routine due 18:28:00 completed at 18:28:19 (*survived sign-out*, `delivered`, *Background task finished*). **Reboot:** booted 18:29:44, host up at 18:30:10; a routine due 18:35:00 completed at 18:35:20 (*survived reboot*, `delivered`, notified). The task was then removed with **Stop keeping Raiker running** | ✅. Found: after the sign-out Ollama did not start by itself, so a local-model routine refused with *Ollama is not reachable* until it was started; after the reboot it started on its own (logged) |

## Result — 2026-11-29 (RU-08 and RU-09 timed first run on Linux)

Ubuntu 26.04 (i7-13700K, 15 GB, no GPU), this change on `main` at `febae4ac`,
served by `raiker-app --workspace <fresh> --port 8791 --no-browser` from the
source checkout (no `raiker-command-runner` built). Driven with Playwright at
1440 × 900 against a new workspace; the clock started on **Create a User
Account**. The model was a real hosted one: an Anthropic key entered in the
Model step's own secure field, then that key's workspace ID when Raiker asked
for it. Wall-clock time includes about three minutes the script lost to its own
selector retries; a person would be faster.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-RU09-LINUX-01 | Create the account | First run opens on the Hello step; the progress line shows four steps, *Account · Model · This machine · Posture*; the greeting names four steps | Pass, 2.5 s after the click |
| RT-RU09-LINUX-02 | Model: **An account I have** → Anthropic key → **Add the workspace ID** | *Anthropic is connected*, 15 models listed; **Choose a model** → *Haiku 5.5*; **Continue** opens *This machine* | Pass. Found the *Claude Fable 5 2* label (FIXED-1615) |
| RT-RU09-LINUX-03 | This machine: *What this computer can run* | Machine checks, then **Set up on this machine** from `GET /api/health/facts` | Pass for the list; **Fail, then fixed**: *Command sandbox — Done* while the runner was missing (FIXED-1614); after the fix it reads *needs a fix* |
| RT-RU09-LINUX-04 | Voice **Not now** → *Checking your installation* | Every part checked, one real request to the chosen model | Pass: *Request to Haiku 5.5 — Anthropic can reach claude-haiku-5-5*. The runner row printed `native_sandbox_artifact_missing` and *Reinstall Raiker* (FIXED-1614 gives words and the source-checkout command) |
| RT-RU09-LINUX-05 | Posture: **Ask first** (default) → **Continue** | *You're set. What should we do first?* | Pass; the answered step read *Standard* instead of the posture (FIXED-1615) |
| RT-RU09-LINUX-06 | First useful answer: *Give me three concrete tips for planning a productive week.* | A real answer in Chat, kept as *Getting started* | **Pass: 6 min 10 s from the account** (first question sent at 6 min 07 s; the answer, three numbered tips addressed to the owner by name, followed in about 3 s, with a receipt naming Haiku 5.5). A second question answered in 2.8 s |
| RT-RU09-LINUX-07 | Observability → *Health, in detail*, and `raiker doctor --workspace <same>` | The same *Set up by first run* list in both | Pass: Model ok (*claude-haiku-5-5 answers.*), Command sandbox *needs a fix*, Backups and Search by meaning *check*, Voice, Updates and Always-on *info*; doctor printed the same lines with *Fix in Raiker:* and the page |
| RT-RU09-LINUX-08 | Screenshots | Account step rail, model chosen, first answer, Health after the fix | Taken and inspected (kept with the run, not committed) |

RU-09's ten-minute bar is met on Linux. A timed answer on a clean Windows machine
remains (the 2026-11-28 VM had no model).

## Result — 2026-11-29 (RU-13 on Linux)

On the owner's Linux machine (Ubuntu 26.04 in VirtualBox, 6 CPUs, 15 GB, no
GPU) from a source checkout, a host started with `raiker-app --no-browser
--workspace ~/raiker-ru13-ws --port 8798` (the workspace is under home because
the unit has `PrivateTmp=true`). Spec: `web/e2e/ru-13-keep-running-live.spec.ts`.
Routines used local Ollama `llama3:latest` (8B, CPU); no API key was typed.
Lingering was off and no unit was registered at the start.

| Case | Check | Result |
|---|---|---|
| RT-HOST-KEEP-L01 | **Keep Raiker running** turns lingering on (`loginctl show-user` → `Linger=yes`, no password asked), enables `raiker.service`, and the desktop-started host hands over: it exits 0 and systemd's own host answers on 8798 (`MainPID` 18550, `ss` shows it on the port); the panel then reads *Yes — systemd --user, and keeps running while you are signed out* with **Restart** enabled | ✅ after FIXED-1625. First attempt: the unit joined the running host and exited 0 (*inactive (dead)*) while the panel offered Restart; `kill -9` on that host left nothing on the port after 20 s |
| RT-HOST-KEEP-L02 | A routine due three minutes later, with every Raiker page closed, completes: *completed*, *delivered*, *routine ran.*, *Background task finished* notification | ✅ (7.1 min run; the spec now runs the exact-model check first, since a fresh workspace refuses `model_not_checked`) |
| RT-HOST-KEEP-L03 | `kill -9` on the unit's host: systemd brings it back in 7 s with a new PID; **Restart** (`POST /api/host/restart`): exit 75 and a new host 6 s later (19387 → 19634) | ✅ |
| RT-HOST-KEEP-L04 | **Sign-out** (owner at the machine): session removed 19:16:43, back 19:29:04. The host ran through it unchanged (PID 19634, no restarts). The scheduler started the due routines while nobody was signed in (the first model request reached Ollama at 19:19:18); a routine due 19:20:06 completed and was delivered at 19:32:34 (*Survived sign-out.*). **Reboot:** a routine due 19:41:35 ran before the shutdown at 19:43:32 (delivered 19:42:54). After boot at 20:08:49 the user manager started for lingering at 20:09:23, before auto-login began (20:09:28), and started the host at 20:09:30; a routine due 20:20:41 completed and was delivered at 20:27:40 (*Ran after reboot.*) | ✅ host survives both. Found: the first `llama3` request after a cold load timed out (9 min 40 s while signed out, 2 min 10 s after boot) and the retry succeeded, so both routines were delivered 7–12 min late; the tray thread died at sign-out (logged) |

## Result — 2026-11-29 (RU-14 live goal-step pause on Linux)

Ubuntu (VirtualBox VM), `main` at `39ecebc0` plus this change, served by
`raiker-app --workspace <fresh> --port 8790 --no-browser`; `bwrap --ro-bind / / true`
ran and the command sandbox read *enforced* (native, Bubblewrap). No provider
key was used: the model was `scripts/live_ollama_standin.py --script`, a
scripted stand-in on `127.0.0.1:8000` behind the shipped *OpenAI-compatible*
card (a real Ollama held 11434). Its script writes `ticker.py` with
`write_file`, runs `python3 ticker.py` with `shell` (`timeout` 200), which
prints `tick N` once a second for 120 s and appends `N` to `ticks.txt`, then
answers *Counted 120 ticks into ticks.txt.* Setup through the API: a new
account, the stand-in connected and selected, Shell and Process turned on and
the *Work in the sandbox* modes applied, a *Private local* execution profile,
and a one-step goal (criterion *Met when its steps finish*). A script polled
the goal, `ticks.txt` and `ps` every second.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-PAUSE-GOAL-01 | Control: the goal runs uninterrupted | 1…120 in `ticks.txt`, exit 0, step done, goal completed with the stand-in's answer | Pass (983 bytes of stdout) |
| RT-PAUSE-GOAL-02 | Pause the goal about 20 s in | The goal reads **Paused** with **Resume**; every process of the command in `ps` state `T` | **Fail, then fixed**: only the runner and the outer `bwrap` stopped; the sandboxed `python3` kept ticking (20 → 93 while paused). Fixed as [FIXED-1611](../plans/FIXED_ITEMS.md#fixed-1611--pause-did-not-freeze-a-sandboxed-command); after the fix all four processes (`raiker-command-runner`, both `bwrap`, `python3`) read `T` |
| RT-PAUSE-GOAL-03 | Stay paused for 75 s | `ticks.txt` does not grow | Pass after the fix: 20 for 75 s, twice |
| RT-PAUSE-GOAL-04 | **Resume** | Ticks continue from 21 (no restart), reach 120; step done, goal completed, the same answer | Pass: `ticks.txt` is exactly 1…120, stdout 983 bytes, *Counted 120 ticks into ticks.txt.* — the same as the control run, repeated on the fixed host |
| RT-PAUSE-GOAL-05 | Screenshots at 1440 px | Paused and completed goal | Taken and inspected (kept with the run, not committed): *You paused this goal.* with **Resume**; *Completed*, *1 of 1 step finished* |

Found on the way and logged in
[TO_BE_FIXED](../plans/TO_BE_FIXED.md#ru-14-live-goal-step-run--remaining-findings-2026-11-29):
a paused goal's step still reads *Working*; a loopback OpenAI-compatible model is
listed *Outside the profile* under Private local; a plain step instruction raised
the *instructions look injected (tool_coercion)* notice; a goal step cannot use
`run_command` (no session grant can exist before the step's run starts) and
falls back to `shell`, whose default limit is 30 s.

## Result — 2026-11-28 (RU-14 pause and resume a running turn)

Linux, source checkout served by `python -m raiker.api.serve --port 8791` on a
fresh workspace with this change's SPA. A new account; OpenAI connected through
**Models → An account I have** and GPT-4.1 Mini chosen. Driven in the browser
pane at 800×600; each step's screenshot was inspected.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-PAUSE-01 | While a turn runs with the composer empty | **Pause** beside **Stop safely**; Pause disables as *Pausing…* | Pass |
| RT-PAUSE-02 | Pause a sequential five-call turn after its first second | Parks after four calls: *Paused at a safe boundary — nothing is running* with **Resume**; `turn_paused` recorded; not in Approvals | Pass |
| RT-PAUSE-03 | **Resume** | Same turn continues and completes (*Completed · 4 steps*) with no step repeated | Pass |
| RT-PAUSE-04 | Pause a seven-call turn, reload the page, **Resume** | The reopened conversation shows **Resume**; the turn finishes all seven steps | Pass (answer carried a raw `[s3]`, filed in TO_BE_FIXED) |
| RT-PAUSE-05 | Pause pressed while the last answer streams | Turn completes; the pause is not honoured | Pass, from the event log (`interrupt_received` one second before `turn_closed`). The *nothing left to pause* notice added for this case was not seen live: the page was reloaded first |

The first attempts ran the main checkout's code through the shared virtual
environment's `raiker-web` script, which ignores the worktree; the host was
restarted with `PYTHONPATH` set to the checkout under test.

### Re-run — 2026-11-28, after the task-pause fix (`27073dc6`)

Same Linux PC, a fresh workspace and account, OpenAI connected through the UI,
GPT-4.1 Mini.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-PAUSE-06 | Pause a sequential seven-call turn | Parks after the first call with **Resume** | Pass |
| RT-PAUSE-07 | Wait 8 s while paused; check Approvals | Still one paused turn, `tool_calls_made: 1`; no pending approval | Pass |
| RT-PAUSE-08 | Reload, then **Resume** | **Resume** still offered; the same turn finishes all seven steps | Pass |
| RT-PAUSE-09 | Resume the same pause again, also through the approval route; resume a non-pause id | 409 `suspended_turn_already_resumed` twice; 404 | Pass |
| RT-PAUSE-10 | Pause while a no-tool answer streams | Answer completes; *…there was nothing left to pause* | Pass (the notice stays at the top of the page after the next turn; filed in TO_BE_FIXED) |
| RT-PAUSE-11 | Next turn after that leftover pause | Completes normally, not paused | Pass |

## Result — 2026-11-28 (RU-14 Pause in Build)

Windows 11, this branch served by `raiker-web --port 8766` on a fresh
workspace (`scripts/reset_live_workspace.py`) with a rebuilt SPA. A new
account; Ollama on this machine with Qwen 3.5 9B. A project *Pause demo* with
six small text files; each Build turn read them one `read_file` call at a
time. Driven in the browser pane; state read from
`/api/sessions/{id}/paused-turns`.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-PAUSE-BUILD-01 | While a Build turn runs | **Pause** beside **Stop safely** in Build's composer | Pass |
| RT-PAUSE-BUILD-02 | Pause a six-read Build turn after its first reads | Parks after two reads: *Paused at a safe boundary — nothing is running* with **Resume**; *2 calls · 2 sources* | Pass |
| RT-PAUSE-BUILD-03 | Reload, then look at the turn | **Resume** is still offered | Pass |
| RT-PAUSE-BUILD-04 | **Resume** | Continues at the third file; *6 calls · 6 sources*, no read repeated; the paused record is gone | Pass |

The first attempt was pressed late: the model asked for its last reads in one
batch and answered, so the turn finished without a boundary to park at and
Build said nothing. Build now shows the same *nothing left to pause* line as
Chat (unit-checked; not re-run live). Found on the way and logged:
[BUG-361](../plans/FIXED_ITEMS.md#fixed-1605--a-build-turns-bare-file-path-was-read-from-the-workspace-root-not-the-project) (now FIXED-1605)
— `read_file` with a bare name looked in the workspace root, not the project.
Not a product fault: Qwen 3.5 9B's resumed answer named one number instead of
the sum.

## Result — 2026-11-28 (RU-14 on Windows)

Windows 11, the main checkout served by `raiker-web --port 8765` on a fresh
workspace (`scripts/reset_live_workspace.py`) with a rebuilt SPA. A new account;
Ollama on this machine, Qwen 3.5 9B for the turns (the Ollama cloud account
answered HTTP 402, so `gpt-oss:20b-cloud` could not serve). Weather lookups
through Open-Meteo gave each turn one tool call per city. Driven in the browser
pane; state read from `/api/work-in-flight`, `/api/approvals` and
`/api/sessions/{id}/paused-turns`.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-PAUSE-01 | While a turn runs | **Pause** beside **Stop safely**; disables once pressed | Pass |
| RT-PAUSE-02 | Pause an eight-city turn after its first call | Parks after one call: *Paused at a safe boundary — nothing is running* with **Resume**; `pause_turn_…` with `tool_calls_made: 1`; no approval; nothing in flight | Pass |
| RT-PAUSE-04 | Reload, then **Resume** | **Resume** is still offered after the reload | Pass |
| RT-PAUSE-03 | **Resume** | Continues at the second city; *Completed · 8 steps*, eight sources, no lookup repeated; the paused record is gone | Pass |
| RT-PAUSE-05 | Pause while the final answer streams | The answer completes; *nothing left to pause* shown; no **Resume** | Pass (the notice was seen live this time) |

Found during the run and fixed the same day
([FIXED-1600](../plans/FIXED_ITEMS.md#fixed-1600--chat-and-build-froze-after-a-conversation-loaded-into-them) to
[FIXED-1603](../plans/FIXED_ITEMS.md#fixed-1603--every-new-chat-said-it-was-not-moved-into-a-project-that-did-not-exist)):
Chat stopped drawing and Send went dead after a conversation loaded into it
(`each_key_duplicate`); a model chosen through **Search all models** stayed
blocked after **Check again** said it was ready; a resumed turn showed only the
sources found before the pause until a reload; and every new chat reported
*This chat was not moved (HTTP 403, unknown_project…)* for a project id the
browser had kept from an earlier workspace. Rechecked live after the fixes: a
held message to Gemma 3 1B sent itself after **Check again**; a new chat with
the stale id in storage was filed nowhere, silently, and the id was cleared; a
six-city turn paused after one call and, resumed, showed all six sources
without a reload.

Not product faults: Qwen 3.5 9B often answered *Tool completed.* instead of
the temperatures, and the Ollama cloud models need account credit.

## Result — 2026-11-28 (fresh Windows machine, RU-08 and RU-09)

A clean Windows 11 Home VM (build 26300, 4 cores, 16 GB, no GPU): no Python,
Node or WSL. Installed with `winget` (Python 3.12.10
and Node 26 in 1 min 52 s), `pip install -e ".[dev]"` (1 min 02 s), `npm --prefix
web ci` and `build` (30 s); then `raiker-app --no-browser` on a new workspace,
driven with Playwright at 1440 × 900 and 390 px. No provider key was entered,
so no model answered.

| # | Case | Expected | Result |
|---|---|---|---|
| RT-FRESH-WIN-01 | `raiker doctor` before anything is set up | Every machine check with its fix; *Ready* when nothing mandatory fails | Pass in 1.7 s; it measured the terminal's folder until FIXED-1607 |
| RT-FRESH-WIN-02 | Create the account | First run opens on *Name* | Pass, about 20 s while the host prepared encrypted storage |
| RT-FRESH-WIN-03 | Skip every first-run step | *Setup is saved. Chat and Build need a model…*; Home with **Set up model** | Pass, Home 25 s after the account |
| RT-FRESH-WIN-04 | Observability → *Health, in detail* | **This machine** *2 to fix*: Model and Command sandbox (*Set up WSL2*) need a fix; Backups and Search by meaning *check*; Voice, Updates and Always-on *info*; Disk and memory *ok* | Pass — exactly what first run left unset |
| RT-FRESH-WIN-05 | Host log during first run | No request repeated without end | Fail — the tray polled `/api/tray/session` forever (FIXED-1606) |

Found: FIXED-1606, FIXED-1607 and the items under
[Fresh Windows machine](../plans/TO_BE_FIXED.md#fresh-windows-machine--remaining-findings-2026-11-28)
(doctor lacks the first-run facts; first run says *three things* over seven
steps). Not covered: a timed first answer (no model), and Linux.

