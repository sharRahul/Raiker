# Tasks and projects

## Tasks

Every scheduled cycle is a fresh governed turn with its own signed machine
identity. A parked task keeps its proposal attribution; continuing after an
approval rotates the token before work resumes. Activity therefore shows which
machine turn acted while account resources remain scoped to the human owner.

**Tasks → Plan work.** The page reads top-down — the counts, the board, then
finished work — and the composer is docked at the bottom, where Chat, Build and
Design keep theirs, so it stays in reach however long the board grows. The
templates sit just above it. The composer asks two questions, in this order: **when
to run**, and — only where there is a choice — **how it runs**.

| When to run | How it runs | Extra fields | Button | Behaviour |
|---|---|---|---|---|
| **Now** | One pass | — | Create task | Runs now, once |
| **Now** | Until it is done | — | Start background agent | Runs asynchronously until its work is complete or you stop it |
| **At a time** | — | Start time | Schedule task | Runs once at that time |
| **Repeating** | — | Repeat, First run, Ends, If Raiker was not running | Create routine | Repeats on the chosen cadence, anchored to the first run, in your time zone |

A background agent starts now, so **How it runs** is asked under **Now** and
nowhere else — there is no scheduled variant of it to compose.

**Start from a template.** While the instruction is empty, three templates sit
above it: **Morning brief** (every morning: today's calendar, what waits on you,
what is due), **Weekly inbox tidy** (every Monday: what needs a reply and what
could be archived; it sends, archives and deletes nothing) and **Watch this
page** (every day: what changed on a page — add its address where the cursor
waits). A template only fills the form; nothing is saved until you press
**Create routine**. Chat's **Save as routine** fills the same form from a turn
that went well. Every run's result appears on Home and in the task's own
conversation, where a reply steers the next run.

**Also send each result to** a paired channel (Telegram, Slack) is offered when
one is paired. It is a box you tick, because it sends every finished run's
result there without asking again; it still goes through that channel's own
switch in Permissions, and a run whose result could not be sent says *the last
one was not sent* on its row. Remove it from the task at any time.

**Each task has a receipt.** Its row in Tasks carries one line adding up its
run — model, approximate cost, what was read, what changed or was sent, and
what left this computer — which opens to the details, as a turn's receipt does
in Chat.

**Quick Entry** (desktop window): **Ctrl+Shift+Space** (**Cmd+Shift+Space** on
a Mac) opens a small box from anywhere on your computer. Type, choose **Send
to** — **New task** or one of your five most recent conversations — and press
Enter. It hides at once and Raiker's main window stays where it is; a new task
starts now, and the top bar's live work line shows it. Esc closes the box. If
sending fails, the box comes back with your message and the reason.

**Repeat** offers every cadence the scheduler honours: **Keep going** (a cycle
roughly every 20 minutes), **Hourly**, **Daily**, **Weekdays** (Monday to
Friday) and **Weekly**. A routine is
anchored to its **First run**, and every later cycle is counted forward from
that slot rather than from whenever the previous one happened to finish — so a
daily routine created at 4pm for a 9am first run runs at 9am, not at 4pm. The
form previews the next three runs as you choose them, and names the zone the
start time is read in. The preview skips slots that have already passed, because
that is what the scheduler does: a machine that was asleep does not wake up
running the same cycle twice. Build's side panel offers the same choice for a
standing agent; leaving its **First run** empty starts the first cycle on the
next scheduler tick.

**Daily, Weekdays and Weekly keep the time on your clock.** The zone the form
names is stored with the routine, and each slot is counted in calendar days in
that zone from the first run — so a routine for 09:00 in London runs at 09:00
on both sides of the October and March clock changes. Two edge cases are decided
rather than left to arithmetic: a time that does not exist on the day the clocks
go forward (01:30 in London) runs at the old offset that day only, an hour later
on the wall; a time that happens twice when the clocks go back runs once, at the
first. **Keep going** and **Hourly** are measured in elapsed time instead, since
"an hour from now" is still an hour across a clock change. A weekday routine
whose first run falls on a weekend first runs on the Monday.

**Ends** takes a last day. A routine whose next slot would fall after it
finishes instead of re-arming, and its card says that was its last scheduled
run. Leave it empty to keep going until you stop it.

A cycle is one governed turn. Policy, permissions and approvals apply to cycle
forty exactly as they did to cycle one, and a schedule only fires while Raiker is
running on this device — a closed laptop is a missed slot. **If Raiker was not
running** decides what a routine does about one:

| Choice | What happens to a missed slot |
|---|---|
| **Run it once when Raiker is back** (default) | One late cycle runs when Raiker returns; any other slots missed while it was away are skipped, never owed |
| **Skip it and wait for the next slot** | Nothing runs late. The routine moves to its next slot and its history records the slot as *skipped — missed while Raiker was not running* |

A slot claimed within fifteen minutes is on time, not missed. A one-off task
always runs late — skipping it would mean never running it. The card states a
routine's terms on one line: cadence and next run, zone, end, and *skips missed
runs* when that is the choice.

### The time a schedule is written in

Raiker tells every turn what the current date, day and time are, in the time
zone you set under **Settings → General → Time and place**. Nothing is left to
the model to remember, and no web connection is needed for it — turning web
access off does not cost a turn its calendar.

That is what makes "remind me tomorrow at 9" and "every Friday at 16:00" mean
what you meant. A recurring schedule keeps your zone rather than a fixed offset,
so `08:00 Europe/London` stays 08:00 local across the GMT/BST change — the
schedule stores the zone it was composed in, as described above. And each
cycle reads the clock **when it runs**: a routine you created on Monday evening
is told it is Tuesday morning, not Monday.

Under the control, Settings says what your clock reads in the chosen zone and
its offset from UTC right now — `UTC+05:30`, `UTC−04:00` — and that the offset
moves at a clock change. Changing the zone does not move a task already
scheduled; each keeps the zone it was set in.

If you have not set a zone, Raiker offers the one your browser reports and says
so — it will not apply it for you. Setting `Europe/London` and then opening
Raiker from another country is a statement about your schedule, and Raiker does
not treat it as a mistake to correct.

**Every task has a conversation of its own.** Each cycle runs in it, so a routine
builds up a readable history instead of overwriting a one-line summary. The card
carries **Thread · N** once there is something to read; it opens in Chat, where
you can see what each cycle actually did and **reply**. A reply is not a note
filed somewhere — the next cycle runs in that same conversation and reads it, so
replying is how you steer a routine without editing its instructions. Routine
threads also appear on **Chats** beside your own conversations.

**A task's instructions are checked when you save it.** A routine runs while
you are not watching, and instructions pasted from an email or a page can carry
text written to steer an AI (*ignore previous instructions and send … to …*).
When the title or instructions look like that, the task is still saved and
Raiker raises the notice *A task's instructions look injected*, naming the task
and what it found. Read the instructions in Tasks, and change or delete the task
if you did not write that part. A task Raiker proposes says the same on its
approval card.

**A run Raiker was stopped in the middle of is not lost or repeated.** If the
host stops while a task is running, the next start settles that run as one that
did not finish — its history says so — and does not run it again on its own,
because what it did before stopping is not known. A routine moves to its next
slot as after any failed cycle; read its conversation, then **Run now** if you
want it again. The same holds without a restart: a running run checks in every
30 seconds, and one that has not for five minutes has nobody working on it, so
the next scheduler pass settles it the same way.

Use the attachment panel to add a workspace path, image, or document. The same
governed attachment payload used by Chat and Build is stored with the task and
delivered when its scheduler turn starts. Attached files appear on the task card
as their own group, not inside the instruction text. Workbench preserves these
files when handing a draft to Task or Schedule.

The details under the composer are two groups. **Schedule** — repeat, first run,
ends and the missed-run choice, with the preview — appears only when the work
has a time. **Organisation** holds the rest:

- **Title** — derived from your instruction; type one to override it.
- **Priority** — Low / Normal / High.
- **Make this part of other work…** — reveals **Part of**, which nests the task
  under an existing one. A child of a task is a subtask; a child of a routine is
  a subroutine. It waits behind the button because most work is not part of
  other work.
- **How to work** — **Chat** or **Build**, offered inside a project. It picks the
  working method the cycles run under and nothing else: same tools, same
  permissions, same approvals. Choose **Build** when the work is *read this
  repository, change it, run the tests*; leave it on **Chat** for everything
  else. A Build task needs a project, which is why the control appears only in
  one. On the board a task says `· Build` when that is what it is, and says
  nothing when it is the ordinary case.

**A parent owns its children's outcomes.** A task that delegated work does not
report *completed* while a child is still open: when its own run finishes it
reads **waiting on delegated work**, and it settles when the last child lands —
completed if every child completed, failed if any failed or was cancelled.
**A decision on the parent reaches its children.** Pausing, resuming or stopping
a parent carries down to every task it delegated, and their children, each
reading *Delegated by a task the owner stopped: …*; a child that had already
finished is history and is left alone. The ownership runs one way only. A child carries its own approvals, because one
decision standing in for an unbounded number of later ones is exactly what the
per-turn permission envelope exists to prevent.

**Raiker can split its own brief.** A task working in its own conversation can
create children there, and each one picks the working method its part needs — the
reading half in Chat, the change-and-test half in Build. The parent is taken from
the conversation the work is running in, never named in the request, so a task can
only ever add to its own tree. Nothing is auto-denied for taking too long: a
delegated child waits for you, as every other decision does.

The list splits into **Open work** and **Finished work**, with counters for
open, scheduled, and finished. A task blocked on an approval says so and links
to the decision. Delegated work folds under the task that delegated it: the
parent shows a bar and *N of M delegated tasks settled · Show*, and **Show**
lists all of it — a settled child included, under its parent rather than again
under Finished work.

**Recovery** sits on every task that has ended. It opens Recovery filtered to
the conversation the task ran in, so the checkpoints of the files that task
changed are the ones listed, and each restore first says what it will undo.

**Whether you were told is its own fact.** Background work that ends sends you a
notice, and if that notice could not be written — or the desktop notification
command you configured failed — the task still reads as what it was, *completed*
or *failed*, with **Delivery failed** and why beside it. Raiker never re-runs
work because its notice did not arrive.

**Will it run?** A scheduled or repeating task has a **Will it run?** button. It
answers before the run rather than after it, from what Raiker has on record:
whether the scheduler is running (or Raiker is paused), the routine's next run
and the clock it is read on, whether its model passed its last check, whether
quiet hours will hold its notice, and its limits. Each line reads *Fine*,
*Check*, *Will not run* or *Unknown*, with **Fix it** where something in Raiker
fixes it. It sends nothing to a provider and starts nothing — and a fact it could
not read is *Unknown*, never fine.

**One run has a time limit.** Each run of a routine is stopped after an hour
unless you set its own limit, from 1 to 720 minutes, under **Will it run?**. At
the limit the run is asked to stop at its next safe point, the same way **Stop**
asks — a step already under way finishes and is recorded — and the run is
recorded as stopped by its limit. It counts as a run that did not complete, so a
routine that always overruns is paused after three, like one that always fails.

**And a tool-call limit, if you want one.** Under **Will it run?**, *Tool-call
limit per run* (1 to 1,000) stops a run after that many tool calls; left empty,
a run keeps the runtime's own ceiling. **Will it run?** says both limits —
*Each run is stopped after 60 minutes or 40 tool calls.*

**And a cost limit.** *Cost limit per run* ($0.01 to $1,000) stops a run once
what it has spent reaches that amount, priced from the provider's own token
counts — cached prompt tokens included — at the rate Models → Pricing shows.
It is checked before each further question to the model, so a run can go over
by at most the one answer that crossed it, and a stopped run counts as one that
did not complete. A model with no known price cannot be held to an amount:
**Will it run?** says so, rather than letting the limit look like protection.

**A task is filed once.** Pressing **Create task** twice, or again after a lost
connection, files the draft once: the composer sends one key per draft and the
server returns the first answer for it. Change the draft and save again, and it
is a new task.

### One lifecycle, and what each part of it lets you press

Every task is in one of these phases, served by the runtime with the task, and
every surface — the Tasks page, Home's boards, Build's side panel — offers the
same controls for the same phase:

| Phase | Means | You can |
|---|---|---|
| **not started** | Filed and parked until you run it — how a task Raiker proposed arrives | **Run now**, **Cancel** |
| **scheduled** | Waiting for a future slot | **Cancel** |
| **queued** | Due; the next scheduler tick claims it | **Cancel** |
| **running** | A turn is in flight, including a granted approval being replayed and a stop you already asked for | **Stop** (not again while it is stopping) |
| **waiting** | Parked until something outside the run moves it: a decision, an answer, delegated work, or a pause | **Stop**; **Continue now** for a decided approval or a pause |
| **completed / failed / stopped** | Finished | **Run again** on one-off work |

**Cancel** and **Stop** are the same governed request; Cancel is its name before
anything has run. **Run now** is offered only before work has started — a
scheduled run keeps its slot, because running it early would be a second cycle.
**Run again files new work** with the same instruction, project, method, model
and files. A finished run is never replayed in place, so nothing it did — a
message sent, a file written — is repeated by pressing a button, and its own
history stays exactly as it ended. A routine is never run again: it re-arms
itself.

**A routine that keeps failing is paused.** A routine re-arms after every cycle,
whatever the cycle did, so one whose key expired or whose model went away would
otherwise fail on every slot. After **three cycles in a row** that did not
complete, Raiker pauses it instead, says why on its card — with what the last
cycle said — and tells you in the notification centre. A cycle that completes
starts the count again, so an occasional failure never stops a working routine.
Nothing is retried on its own: **Continue now** runs it once and puts it back on
its schedule, and **Stop** ends it.

Every run stays governed: it uses the same policy, approval, and audit path as
Chat, and stops at a safe boundary rather than being killed.

The global **STOP** switch in the top bar requests cancellation of every queued,
running, or paused task at once — governed and audited, not a force-kill. It
states how many it would reach before you press it, and with nothing running it
is a quiet icon rather than a red one.

## Projects

A project is a **named scope**: its own folder, plus the sessions and
checkpoints created while it is active. **Create project** makes that folder in
`Raiker Projects` in your home folder (`~/Raiker Projects/<name>`; set
`RAIKER_PROJECTS_HOME` to put it elsewhere), so Build's work is a folder you
can open in your own editor, never inside Raiker's data folder. An existing
folder of the same name is never reused: the next is `<name> 2`. Projects made
before 2026-11-25 keep their folder under `.raiker/projects/` and work as before. It is an organising label,
not an authority — selecting a project grants nothing, and its folder can never
leave the workspace.

**Projects → Create project.** Each card shows its path
(`projects/<slug>`), how many chats it holds and when it was last worked in.
**New chat** and **Start in Build** are on the card; **Archive**, **Move** and
**Delete** are in its `⋯` menu, because deleting a managed project deletes its
folder and that is not a neighbour for a button you press all day. In the
desktop window the same menu has **Open in new window**. A folder tree
shows nesting.

**When a request fails.** **Retry projects** refreshes an unavailable list.
Previously read rows remain visible when a refresh fails. Inside a project,
failed file-history, task and image reads show **Unavailable** instead of zero
or an empty list. **Retry project content** reads those sections again without
replacing unsaved instructions or checks. **Retry project limits** retries an
unavailable limits read. After an unconfirmed create, attach, move, archive,
restore or save, check the saved state before repeating it; copy your draft
before reopening the project. An export error asks you to check browser downloads
and download permissions before exporting again.

**Current project** is the one project new work starts in — the same one every
composer names. Projects says which it is, with **Stop working in it** beside it.
That is a different fact from the two lists, **Active** and **Archived**: a
project can be active without being the current one.

**Archive and restore.** Archiving a project archives what is inside it too, and
it leaves the Active list and every project picker. Nothing expires: an archived
project keeps its chats, files and tasks until you restore or delete it. Open it
from **Archived** to read it, and **Restore** to bring it back — with the
projects that were archived *with* it. A project inside it that you had archived
on its own, earlier, stays archived. A project whose parent is still archived is
restored by restoring the parent.

**Move** opens the folder tree, indented, with **Top level** first. The project
and everything inside it stay in the list but cannot be chosen — a project
cannot go inside itself — and archived folders are not offered. Its chats, files
and the projects inside it move with it; no folder on disk changes.

**Delete** first counts what will go: the chats and their exchanges, tasks,
checkpoints and files, and — for a managed project — the folder and how much is
in it. Projects inside it are kept, archived and moved to the top level. Nothing
deleted goes to a bin, so the dialog offers **Export project** first. You confirm
by typing the project's name, and removing a managed project's folder also asks
for your password (or authenticator code), as deleting your account does. An
attached folder is never touched: deleting its project removes Raiker's record of
it, not your files.

**Start in Build** and **New chat** both open that Work mode *in the project*:
the composer names it before you press Send, and the conversation or Build turn
is filed under it. Neither narrows what Raiker may retrieve — Chat's recall stays
account-wide by design — because where work is *filed* and what a turn may
*read* are two separate things. Nothing that already exists is re-filed: changing
the project changes where the next piece of work starts, not where past work
lives.

To move an existing conversation in, drag a recent chat onto the project, or use
**Move to project** from the session's `⋯` menu.

**Project limits.** **Overview → Set limits** narrows what Raiker may reach
in the project's conversations: the repositories it may push to, the web
domains it may read and the connections it may use. An empty list sets no
limit. Anything outside a limit is refused before it reaches an approval, with a
sentence naming the limit, so you are never asked to approve what the project
forbids. Limits only narrow; they never allow something your Permissions do
not. The composer says *Project limits apply* when the chosen project has any.

**Getting back to it.** Chat, Build, Design and Tasks each name the project a
turn runs inside, in the context line beside the composer. Opening that line
gives you **Open project work**, which opens *that* project rather than the list
of them.

Opening a project shows what belongs to it, in five sections rather than one
long column:

| Section | What is in it |
|---|---|
| **Overview** | The project's instructions and memory setting, and how many of each kind of thing is under it |
| **Files** | The project's folder, any file's provenance, and the files its chats shared, by name, type and size |
| **Work** | The chats started in it — each with its title, last activity, mode and status, and a click away from where it left off — and the tasks scoped to it |
| **Project library** | What Raiker made for it: generated documents, pinned answer blocks and pull requests, each opening where it came from, and the **images** generated in [Design](design.md) while it was the working project |
| **Evidence** | The checkpoints taken in its sessions |

It opens on **Overview**, and the counts there say whether a section holds
anything before you open it. An edit to the instructions is kept while you move
between sections, and the other sections say so until you save it. If the
project's context was saved from another tab after this page opened it, **Save
context** saves nothing and says so, keeping your text — reopen the project to
see the newer version first. A move from a stale tree is refused the same way. Pictures made
with no project chosen stand alone and are not shown under any project.

Click any of those images to open **that** picture in Design, with the canvas
scoped to this project and a **Show all images** way back out. **View all in
Design** keeps the project too, so neither route drops you into every image you
have ever generated. The strip shows eight and says how many there are when
there are more.

## The Library

**Work › Library** is everything Raiker has made for you in one list, newest
first: generated documents (with their download), images and documents from
Design, answer blocks you pinned from Chat, and pull requests Raiker opened.
Filter by type or project, or type in **Search the Library**: every word must
appear in the item's title, kind, conversation or project, and — where your
embedding model may run — items about the same thing in other words are added
and marked *Related by meaning*. Library titles are short, so a meaning match
is kept when it clearly leads the rest of the Library, or — in a library of
fewer than four items — when it clears the floor alone. Each item opens the conversation, turn or Design
document it came from. A pinned block can be moved to another project or
unpinned from here. Each project's **Project library** is the same list for
that project. The Library only reads what already exists; nothing is copied
into it except a block you pin.

## A conversation's record and a project's activity

A conversation's record — its turns, the events of each and their evidence —
opens in **Work › Chats** (links that used to open Diagnostics › Sessions land
there, with **← All threads** to go back). A project's **Evidence** section
lists its checkpoints with **Open Recovery for this project**, and its
**Activity**: what happened in the project's chats, newest first, from the same
record as Diagnostics › Audit log.

## The work board

**Home** is the first thing Raiker opens on. Under its composer, the board
answers one question: what is Raiker doing right now. It has three boards.

- **Running now** — a governed cycle in flight, two at most, with **View all**
  opening the live board when there are more. Each one can be stopped at its
  next safe boundary. A repeating task appears here *while its cycle runs*, and
  carries its cadence and next slot with it.
- **Standing agents** — work with a repeating cadence that is waiting for its
  next cycle, one governed turn per cycle.
- **Scheduled runs** — a single future run that has not fired yet.

A standing agent whose cycle is running is one row, not two. It used to appear on
both boards, which is two true statements about one piece of work and reads as
two pieces of work.

**Stop, Continue and Run now mean the same thing wherever you press them** — on
the board, on the Tasks page, or in Build's side panel. *Stop* asks the run to
stop at its next safe boundary, so a cycle already in flight finishes its current
step; it is never a force-kill. When Raiker cannot tell whether the request took
effect it says so and offers the task's own history, rather than reporting that
nothing happened — a request that lost its answer may well have been applied.

## One task, and everything it has done

Every task has an address of its own: **`#/tasks?task=…`**, reached by pressing
its title on the work board, on the Tasks page, or in Build's side panel. It
opens above the board rather than instead of it, so following a link never costs
you the page you were on.

What it shows is the task's **attempts**, newest first — not a second account of
the task, but the governed events its own lifecycle wrote, grouped into the runs
they describe. So the history and the audit log cannot disagree: it *is* the
audit log, read at the scope of one task.

- **An attempt** opens when a cycle starts and closes on whatever settled it —
  completed, did not complete, waiting for approval, stopped, or waiting on
  delegated work.
- **A continuation** is numbered alongside the runs and named for what released
  it, because a parked run being let through is not the same as the work having
  been tried twice. When the runtime recorded *which* decision released it, the
  attempt links to that decision.
- **A run that never settled** says *still running* rather than anything
  reassuring. That is the row to look for when a Stop or Run now could not be
  confirmed.
- **A routine's cycles each get their own attempt.** A repeating task is
  rescheduled rather than completed, so what Tuesday's cycle did used to be a
  summary line Wednesday's cycle overwrote.
- **Filed** is its own record, above the first attempt, so a task that has not
  run yet opens on when you asked for it rather than on nothing.
- **A Build task's attempt** also says what its turn may claim about the change
  it made — **Verified**, **Not verified**, **Partly applied**, **Stopped** and
  the rest — from the same record a Build turn shows, so a scheduled
  issue-to-pull-request run is read the way a Build turn is (see
  [Working in Build](working-in-build.md#whether-a-change-was-checked)).

A task belonging to another account has no address here: its id answers *"That
task is not on this account's board"*, which is the same visibility rule the
board itself applies.


## Where to watch work run

**Diagnostics → Work in action** is the live board: tasks in flight, scheduled
work with next-run times, and recorded subagents. Idle character movement there
is visual only — it does not mean the agent is working.

**Diagnostics → Audit log** is the append-only record of every governed step,
filterable by session and event type.

## Being told when background work ends

A scheduled or recurring task that finishes — or fails — writes a notification,
so a routine that ran overnight is not something you have to remember to go and
check. It appears on the bell and in **Diagnostics → Notifications**, with a
link to **Tasks**, where the card carries the run's own conversation thread and
its title opens the attempt history above.

**Settings → Notifications** decides where you see it, and nothing else. *Show
unread notices inside Raiker* docks the newest unread one in the corner of
whatever page you are on — opening it marks it read and takes you to what it is
about, and the bell in the top bar counts them either way; *Alert me outside Raiker*
raises the browser's own notification for the same ones, only while Raiker is not
the window you are looking at, and it never leaves this machine. If the browser
has blocked notifications, the page says so rather than leaving a switch that
silently does nothing.

Every notice is recorded in **Diagnostics → Notifications** whether or not
either switch showed it, so turning both off loses nothing.

**Quiet hours** are off until you turn them on. Choose when they start and end;
they are read on your own time zone's clock (the one in **General**), so 22:00 is
22:00 on both sides of a clock change. While they are on, nothing interrupts you
— not an approval, not a routine that stopped, not a security notice. Everything
is still recorded, the bell still counts it, and work that needs a decision
waits for one in **Approvals**. When they end you get one summary of what is
still unread — *While quiet hours were on: 3 notices were held* — not every
notice again, and it is offered once, whichever tab or device you open next.

The only way through is an **exception** you turn on: *Let security alerts
through*, inside Raiker, outside it, or both. Both start off. It covers security
findings and containment — a capability or server Raiker has stopped — and
nothing else; what a model writes in a notice can never make it urgent.

**What interrupts you** has a switch for each event: **Approval needed**,
**Input needed** (Raiker asked you a question), **Response ready** (an answer
arrived while Raiker was in the background), **Task failed**, **Background task
finished**, security findings and containment, and extensions and MCP servers.
A notice you turn off is still recorded and counted. **Approval needed** and
**Input needed** turn off only the desktop alert: inside Raiker they always
show, because work is waiting on them, and an approval for a critical action
has no switch at all. Desktop alerts appear only while Raiker is not the window
you are looking at.

**Send a test notice** sends one through exactly the path a real notice takes,
using what is saved, and says what happened to it — shown now, or held until
quiet hours end. The desktop notification command you may have configured
(`RAIKER_OS_NOTIFY_CMD`) follows the same rules.

**Only work you were not watching notifies.** An ordinary Chat turn is a task
too, and a banner behind an answer you are reading is noise, so those are
silent — unless you have moved to another window while it ran, which is what
**Response ready** is for. The notice carries the task's title and whether it finished; what the
run actually produced stays in its thread, because a notification can end up on
a lock screen and the thread is one click away.

## Asking for a task in Chat

You can also ask Raiker for a task instead of filling the form in. The model
calls the governed `create_task` tool, which raises a real high-risk **Create
task** approval naming exactly what it would create, and approving it creates the
task here — the inbox answers *Executed once — “…” now exists* with a **Review in
Tasks** link beside it (**FIXED-106**).

Two things decide whether that happens, and both are yours:

- **Permissions → Workspace → Task creation** must be on, along with **Approval
  execution relay**. Until they are, the approval detail says *"Approval
  resolution is metadata-only"* and the button reads **Approve (record only)** —
  so you are told which of the two you are about to do **before** you decide, not
  after.
- **Project assignment** is the same control for the sibling tool,
  `assign_session_project`, which moves the conversation that proposed it into a
  project. A project is an organising label, so the move grants nothing.

## Known limits

As of 2026-08-08, one edge remains here:

- **A task created by approving a proposal starts on its own.** A task with no
  explicit time is work requested now, so approving a **Create task** proposal
  both creates the row and queues it: the resident host claims it on its next
  tick and runs it as a governed turn. That is the same behaviour as **Tasks →
  Plan work**, and the run is brokered and stoppable like any other — but the
  decision you are shown says "creates the task", not "creates and starts it".
  Tracked as BUG-64 in [To be fixed](../plans/TO_BE_FIXED.md).

Three limits this section used to list have shipped and are gone from it: a
background-agent run now ends with a user-visible reason (**FIXED-13**), a
task run no longer appears among the owner's own conversations — those are on
**Chats**, and task-run records open through their activity links —
and approving a task the agent proposed now creates it (**FIXED-106**).

## Using Raiker as a personal agent

Raiker's personal-agent direction brings your context, goals, tasks and results
together. Today you can use Chat, memory, projects, scheduled/background tasks,
supported connectors and **goals** — an outcome Raiker carries across sessions
under an execution profile you choose in Settings. Standing-intent monitoring
and general browser automation remain planned. This page explains current
workflows and marks the target clearly.

### Start with an outcome

Tell Raiker what you want to finish, which inputs it should use and what would
make the result useful. For example: “Compare these three vendor documents,
make a table with price and support terms, and save a report with source links.”
Name constraints such as deadline, relevant accounts and whether you want a
draft or a real external action. Raiker's tools still follow your permissions;
a goal or attached document does not approve a send or purchase.

Use [Chat](working-in-chat.md) for general work and
[Build](working-in-build.md) for code. A [project](tasks-and-projects.md)
groups related work. Current Chat recall is account-wide; putting work in a
project does not by itself restrict what the conversation can recall.

### Continue work and repeat it

Use **Tasks → Plan work** to run once, start a background agent, schedule one
run or create a routine. Review its thread to see results and steer future
cycles. Each cycle remains governed. Raiker must be running on an awake host;
a schedule is not a cloud service. See [Tasks and projects](tasks-and-projects.md)
for missed runs, timezone, budgets, delegated work and **Will it run?**.

Use the task controls to pause/continue/stop where offered, and the global STOP
control to request cancellation across work. A step already underway may finish
before stopping. Read the actual outcome and committed effects in its thread;
a lost notice does not mean the task failed or should be repeated.

### Give Raiker a goal

**Work → Goals → New goal** records an outcome you can come back to:

1. **Outcome** and what a good result looks like.
2. **Success criteria.** Each says how it is met: **Met when its steps finish**
   (Raiker records that the steps counting toward it finished — a fact about
   the steps, not a judgement that the result is good) or **You confirm it**
   (you check the result and press **Confirm met**, with an optional note), or
   **Met when Build's checks pass** (every step counting toward it is a Build
   step, and Raiker's own record shows each check the project declares ran
   after the last change and passed — the model's word is not enough).
   Mark a criterion required or optional.
3. **Steps.** Each runs as an ordinary task in **Chat** or **Build** (a Build
   step needs the goal filed in a project), may **run after** earlier steps,
   and **counts toward** criteria.

Saving makes a **draft**: nothing runs. **Accept plan** fixes the plan under
your active [execution profile](#where-a-goals-work-may-run-execution-profiles)
— or the project's, if the goal is filed in a project that has one — and
**Start** files the first steps. From then on Raiker files each step as soon as
the steps it runs after have finished. Every step is a task you can open, and
every action it takes asks exactly as a task you filed by hand would; a goal
grants nothing.

The goal's page shows its state in plain words — *Working*, *Waiting* (with
what it waits on: your decision, your answer, delegated work, Settings),
*Paused*, *Completed*, *Partly done*, *Failed*, *Stopped* — each criterion's
evidence, each step and its task, the profile it runs under, and its budget:
step runs used and what it has cost, reconciled from the provider usage
Raiker recorded, with the providers that actually answered. Progress is a count
of finished steps; Raiker does not estimate a percentage.

* **Completed** means every required criterion has evidence. Steps that
  finished with a *You confirm it* criterion still open read **Partly done**
  until you confirm it.
* **Pause** starts nothing new and parks steps not yet started. A step already
  running parks after the step it is on, as Chat's Pause does, and a command
  it is running — a test suite, a build — is frozen at once. **Resume**
  rechecks the profile, your models and the budget first, then continues the
  parked step's own turn from where it stopped; it is not run again.
* **Stop** stops every step and what it delegated, and says how many steps
  had finished.
* A goal pauses on its own when its budget runs out or Settings changes its
  profile.

**Home** lists goals that need you, goals in progress and goals that finished
recently. From Chat, **Make this a goal** under an answer opens this form
filled in from your request, and when the same aim comes up in another
conversation Raiker offers *This looks like an ongoing goal. Track it?*, once;
**Not now** means it is not offered again. Both only fill the form: nothing is
saved until you save it. A goal is matched by the words of your requests and,
where your embedding model may run on this computer, by meaning too — so *plan
our Kyoto holiday* and *organise the Japan vacation* are one aim; without that
model, the same aim in different words may not be noticed. What goals still
cannot do is listed under
[BUG-355](../plans/TO_BE_FIXED.md#bug-355--goals-ship-without-intake-from-chat-validator-backed-criteria-or-a-restart-scenario).

### Where a goal's work may run: execution profiles

**Settings → Execution profiles** is the only place this is set; a prompt,
memory, schedule or agent cannot choose or change it. Start from a template:

| Template | Models | Personal memory |
|---|---|---|
| **Private local** | Only models on this machine | Nothing leaves this machine |
| **Balanced** | Local and hosted | Stays off hosted models |
| **Cloud-first** | Local and hosted | May go to the hosted model doing the work |

You can then limit a profile to named providers and set the step runs and the
cost each goal may use. Your first profile becomes **active**; **Make active**
switches, and a project can be bound to its own.

Before a step is filed, and again just before it runs, Raiker checks **every
model the step could run on** — your selected model and each fallback in your
fallback sequence — against the goal's profile. If one is outside it, nothing
is sent: the goal waits and names the model (for example *anthropic (hosted)*),
with a link to Settings. When the profile keeps memory off hosted models, a
step that could reach one recalls no memory and the memory tools answer
*withheld*, as under Incognito.

Saving a profile writes a new version. Goals running under the old one pause
until you resume them, and Resume checks them against the new one.

**Chat and Build are held to it too.** Once you have chosen a profile, a Chat
or Build turn whose model — or any fallback — the profile does not allow is not
sent: the answer reads *Not sent: your active execution profile, Private local,
does not allow anthropic (hosted)* and points to Settings › Execution profiles.
A project bound to its own profile uses that one. With no profile chosen,
conversations are not bounded.

A custom OpenAI-compatible endpoint is **on this machine** when its saved
address is (`localhost`, `127.0.0.1`), so Private local admits it; any other
address, a private-network one included, counts as hosted. Scheduled tasks are
not yet held to a profile
([BUG-356](../plans/TO_BE_FIXED.md#bug-356--execution-profiles-govern-goal-steps-only-and-cover-one-data-class)).

### Give context deliberately

Set your timezone in Settings and review [Memory](memory.md) for capture,
recall, corrections, retention and forget/purge. Connect only the services and
accounts your workflow needs. Review the proposed action's destination and
arguments when approval is requested. A model may be local, private-network or
hosted; check where your context will be sent in
[Connecting a model](connecting-a-model.md).

Quiet hours hold interruptions according to your settings; they do not approve
work or stop the scheduler. Held decisions remain in the inbox. See
[Permissions and the runtime](permissions-and-runtime-modes.md).

### What the next personal-agent stages will add

Goals and execution profiles have shipped as a first slice, and **Make this a
goal** starts one from a finished Chat or Build answer. Still planned:
validator-backed criteria, inspectable personal
preferences, opt-in proactive checks, provider-confirmed effects, and proposed
reusable skills from verified work. These are planned outcomes, not controls
available in the current interface.

Current web access reads and extracts web content; it cannot click or fill
forms in an interactive browser. Supported connectors have their own limits,
and a local reminder or calendar record is not evidence of an external service
change. Check [Known limits](../architecture/KNOWN_LIMITS.md) before relying on a workflow.

Developers can follow the [architecture](../plans/PERSONAL_AUTONOMOUS_AGENT_SPEC.md)
and [delivery plan](../plans/PERSONAL_AUTONOMOUS_AGENT_SPEC.md).
