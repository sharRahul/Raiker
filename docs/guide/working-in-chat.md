# Working in Chat

Chat is a normal conversation: your prompt right-aligned in a teal bubble,
Raiker's reply left-aligned in a quiet neutral one, with one quiet *Working…*
indicator that ends as soon as there is something real to show. Governance
panels, phase labels, and event traces deliberately stay out of the transcript —
they live in **Work → Chats**, **Approvals**, and **Diagnostics**.

## The composer

At rest the composer carries four things, and nothing else:

```text
[ + ]  [ Tools ]        Project Raiker · 2 files · 8%   the Anthropic assistant Sonnet 4.5  [ Send ]
```

`+` brings something *into* this turn. **Tools** asks Raiker to do a kind of
thing. Between them is one line saying what this turn will see. On the right is
the model that will answer, then **Send**.

Everything Raiker can do is still there; what changed is that it is not all on
screen at once. The same composer appears in Build and Design, so learning it
once is enough.

The composer floats as a glass capsule over the page: the conversation scrolls
beneath its top edge, and the card is solid instead where your system asks for
reduced transparency. It grows with what you write, up to five lines, then
scrolls, so the conversation stays in view while you write a long instruction.
In Chat, Build and Design the microphone beside **Send** (or **Run**) starts
dictation.

**Context guardrail.** When the conversation plus what this prompt carries is
estimated at more than 80% of the model's context window, the card's border
turns amber and one line says so: *With what you are adding, this prompt is
about 86% of the model's context window. The answer may be cut short; remove
files you do not need.* The **Context** meter beside it counts only the
conversation so far. It is an
estimate (about four characters per token), and it never blocks sending.

**Add to prompt.** Under an answer, the quote button pins that answer into the
composer as a chip (*Answer 3 · ≈ 420 tokens*). When you send, each pinned
answer is quoted above what you typed, so the transcript shows exactly what the
model was given. Remove a chip with its ×.

Under the bar, one quiet line says **where the next message goes**: *Stays on
this computer* for a model that runs on this device, *Sent to Anthropic* (or the
provider's name) for a hosted one, and *Where it runs is not confirmed* when the
runtime has not said. It follows the model chosen for the turn, and its tooltip
gives the full sentence. With files attached it says they go too (*Sent to
Anthropic, with 2 files*). Home's composer shows the same line for the model
Chat will send on.

### Starting a conversation

An empty conversation offers four starters: **Summarise a document**, **Plan my
week**, **Fix a bug in a repository** and **Make an image**. The first two fill
the composer with a prompt for you to edit and send; they never send on their
own. The last two open Build and Design. Home's composer is another way in: what
you type there opens a new chat here and is sent from this composer, so it is
the same act as typing it in Chat.

**Send works even when no model is ready.** Pressing it opens the model dialog
and keeps your message. Once a model is ready the message is sent, and a line
under the composer says so meanwhile — *Your message will send as soon as a
model is ready* — with **Don't send** beside it. Editing the message cancels the
send.

### `+` — add to this turn

| Item | What it does |
|---|---|
| **Upload a file** | `png`, `jpeg`, `webp`, `gif` for vision-capable models; `txt`, `md`, `csv`, `pdf`, `docx`, `xlsx` with text extracted server-side |
| **Work in a project** | Organises the chat and supplies bounded project context. It does not grant filesystem or tool access. |
| **Dictate** | Starts speech recognition and writes the result into the ordinary editable draft. It never sends. |

Dropping a file on the composer does the same import as **Upload a file**, with
the same checks — on the Chat and Build composers, the task composer, the
document library and a project's files.

### Tools — what Raiker can be asked to do

The menu is built from the capabilities this workspace actually has. A
capability that is turned off is still listed, with the reason and a way to
change it: hiding it would teach you that Raiker cannot do the thing at all,
which is both worse and less true. **Nothing in this menu grants anything** —
the runtime still judges each action when it is invoked.

| Item | What it does |
|---|---|
| **Search the web** | Reads pages this turn needs. The request leaves this machine. |
| **Use an MCP tool** | Tools from the servers you have connected |
| **Use a connected app** | The accounts you have connected under Connections |
| **Generate an image** | Opens Design, which is where an image is made |
| **Run in background** | Files what you typed as a task that starts now, and clears the composer so you can keep chatting. The task appears under **Background** and on Home's **In progress**; **Open the task** follows it. If it cannot be saved, your message is kept |
| **Create a task** | Hands the instruction to an agent task instead of answering now |
| **Schedule it** | Runs on a cadence, with the model chosen now |
| **Recall from memory** | Approved memories this turn may draw on |

### The rest of the bar

| Control | `aria-label` | What it does |
|---|---|---|
| **Context** | `Context for this turn: …` | One line — **Filed in *project***, attachments, and how much of the model's window is in play. Opening it gives the token counts, the window and any compaction, and says what filing means: the project's instructions and shared files apply, while **recall still draws on all your memory**, not only that project's, unless Use memory is off in Memory or Incognito is on for this conversation. (Build is the surface whose recall narrows to its project.) It never compacts the conversation. |
| **Model** | `Model for this turn: <name>` | Only *configured* profiles. No free-text model ids. The menu opens with **Default model** — the one chosen on Models — and, when this work is on another, **This work uses … · Reset to default**; the reset holds after a reload. It carries **Effort** when the model publishes thinking levels, names a model that is selected but cannot serve rather than hiding it, and ends in one link to **Manage models**. |
| **Send** | `Send` | The one primary action. |

Outside the composer, on the page itself:

| Control | `aria-label` | What it does |
|---|---|---|
| **Title** | — | The conversation's name, at the left of the header. The pen beside it (`Rename conversation`) renames it in place; Enter keeps the new name, Escape keeps the old one. The same name appears in Work → Chats and in the sidebar. |
| **New chat** | — | Start a fresh conversation. Shown once there is a conversation to leave. |
| **⋯** | `Conversation actions` | Three groups. **Conversation**: **Export conversation…** and **Print / Save as PDF** (both also in Build). **Evidence**: **View activity** opens governed activity for this conversation; each answer's own evidence is under it. **Continuity**: **Background work**, and a pointer to the per-message actions below. |
| **Background** | `Background work: 2 running, 1 failed today` | Opens the background-work rail. Shown only while work is running, waiting or failed in the last day; **⋯ → Background work** opens the rail at any time. Its label counts what is running and marks work that failed, read from the same list the rail shows. |
| **Jump to latest** | — | Appears when you scroll up while reading. The conversation follows a streaming answer only while you are at the bottom; this takes you back down and resumes following. |
| **⋯ on your own message** | `More actions for this message` | The **Continuity** group: **Branch**, **Summarise up to here**, and **Rewind to before this**. Copy, Edit and Retry stay on the row itself. |

**Retry sends the prompt again, and that means the turn runs again.** If the
first attempt only answered, Retry just answers again. If it *did* something —
wrote a file, ran a command, sent a message — Raiker asks first and names what
would happen a second time, because it cannot know whether repeating those is
safe and you can. A turn that only read is never asked about: a question on
every retry is a question nobody reads. The new turn is recorded as a retry of
the one it repeats — *Retry of an earlier turn* links back to it, and the
earlier turn is kept exactly as it was.

**While a turn runs**, the composer grows a row of its own. It says what the
turn is doing now, such as *Read file · notes.txt…*, *Waiting for your
decision* or *Writing the answer…*, and how long it has run since you pressed
Send. Both come from the turn's own events. Once the turn has made a call,
**N steps** opens a list of its steps, each with its state in words: *Done*,
*Running*, *Waiting for you*, *Failed*, *Declined* or *Refused*.

Send changes in place while the turn runs:

- With the prompt empty it is **Stop safely**. This asks the turn to end at its
  next safe boundary and keep what it has done.
- Beside it, **Pause** parks the turn instead of ending it. The answer being
  written and the tools it asked for finish first; the turn then waits, with
  nothing running, under *Paused at a safe boundary*. **Resume** carries on in
  the same turn with everything it has done, after checking again that its
  permissions and spending limits still allow it. A paused turn stays paused
  if you close the tab or reload. If the turn is already writing its last
  answer, there is nothing left to pause and Chat says so.
- Once you type, it is **Queue**, and the send key does the same. Your words are
  queued for the running turn and arrive at its next safe boundary as your own
  message. They grant nothing.

Each queued follow-up shows as a pill with its words:

- *Queued* until the turn reads it, then *Read*.
- *Sending…* for a moment if you type before a new chat has started.
- *Not read* if the turn ended first. **Use as next message** puts it back in
  the prompt.

Attachments wait for the next turn.

A turn you stopped says so and offers **Continue from last step**. It sends a
message you can see, asking Raiker to pick up where it stopped. The stopped
turn's record names the steps that had already finished, so the next turn
knows where it left off. It does not repeat their results, so a step may be
read again.

Each tab numbers the stops and steers it sends to a running turn. One that
arrives after a later one from the same tab is refused rather than applied out
of order, and the same one sent twice is applied once.
| **Background work** | `Background work` | Hands the turn to the background queue instead of waiting on it |

### How careful Raiker is in this conversation

Under the prompt, the **profile chip** says how much Raiker does without asking
in this conversation: **Careful**, **Standard** or **Within limits**. Its menu
says what each means.

- **Standard** (where every new chat starts) follows your Permissions as set:
  what they allow goes ahead, what they ask about waits for you.
- **Careful** asks before every change, even ones your Permissions allow.
  Reading and searching go ahead. It is sent with each message and the runtime
  applies it to that turn, so it can only make Raiker ask more, never less. It
  also asks when the account's approval mode would otherwise approve for you,
  and when a rule you made with **Allow with limits** would cover the action.
- **Within limits** is Standard plus the rules you made with **Allow with
  limits** for a project or for future work: inside a rule's limits the action
  goes ahead; anything outside them still waits for you. A rule you made for
  one conversation applies there under Standard too.

The chip is kept with the conversation, so opening it on another device shows
the same choice. Home's composer
has the same chip; what you pick there goes with the message to the new chat.
The account's default mode is in **Permissions → Overview**: **Ask first**,
**Work in the sandbox**, or **Read-only**. **Advanced** holds the shared approval
policy, including unattended handling. A chat profile can tighten these rules.

There is no planning chip in Chat. While dictation is listening, **Done** or the
first `Enter` stops listening and keeps focus in the draft; **Cancel** discards
the recording without overwriting later edits. A later `Enter` or **Send** is the
only way to submit. Outside dictation, `Enter` sends and `Shift+Enter` adds a
line. If you write long instructions, **Settings › Personalisation › Send with**
can be set to **Ctrl + Enter** (**⌘ + Enter** on a Mac): then `Enter` only adds a
line and nothing is sent by accident. The composer's tooltip and the shortcut
sheet name whichever keys are set, in Chat, Build, Design and Home.

Dictation requires a configured local speech runtime and a local Raiker page.
It requests automatic language detection; read-aloud uses only voices the
browser reports as local. Raiker stores the normal prompt and its
`typed`/`dictated`/`mixed` provenance, never microphone audio or a second copy of
the transcript.

**The language answers come in.** Settings → General → **Answer in** is the one
language setting every turn is told: with French chosen, Raiker answers in
French whatever language you type in, unless a message asks for another.
**Dates and times** only changes how dates are written on screen and is not
told to a model. A
default weather place, if you set one, is not sent with your turns either — a
turn is told only that one exists, and the place goes to the weather service
when you ask about the weather without naming one.

Permissions define standing access and rules. An approval decides a specific
proposed action. The shared approval policies are:

- **Manually approve:** eligible actions that need a decision wait for you.
- **Work in sandbox:** verified preparation proceeds in the owner-bound task
  copy; consequential effects require their ordinary authority.
- **Decline what needs asking:** eligible sandbox preparation may continue;
  actions that still need a decision are declined when nobody is there to ask.

Explicit Ask/Deny restrictions and critical human confirmation still apply.
Legacy Automatically approve maps to sandbox preparation; Skip maps to manual.
Neither is offered as a bypass. See [Permissions](permissions-and-runtime-modes.md#composer-approval-policy).

### Personas — `@` a specialist

A **persona** is a way of answering you wrote once and pick with `@`:
`@DataAnalyst`, `@Copywriter`. Add them in **Settings › Personalisation ›
Personas**: a name (letters and digits), an optional description, the
instructions it follows (up to 4,000 characters) and, under **Tools**, either
every tool the turn already has or **Only some tools** — Files, Web, Messages
and calendars, Memory, Git and GitHub, Commands.

Type `@` in the composer: **Personas** are listed first, then **Files** from
the code map. Choosing a persona puts a chip *@DataAnalyst ×* above the prompt
— it is not text in your message, so a file named `DataAnalyst.md` stays
mentionable. One persona per message; the chip clears when you send.

A persona can only **narrow** a turn, never widen it. Its instructions sit
beneath Raiker's own rules and grant nothing. Tool families it leaves out are
not offered to the model, a tool search does not offer them either, and if the
model asks for one anyway it is refused. Permissions, your execution profile
and the conversation's carefulness still apply exactly as before. The answer
reads *Raiker as @DataAnalyst*; after you edit the persona, older answers say
*ran with an earlier version* — the turn keeps a hash of the instructions it
ran with. See [ADR-0005](../adr/ADR-0005-composer-personas.md).

### Slash commands

Typing `/` at the **start** of the prompt opens the command menu. Every entry is
a control you already have, and none grants anything. Only `/compress` asks a
model for something — the same summary a turn's **Summarise** makes:

| Command | What it does |
|---|---|
| `/new` | Start a fresh conversation |
| `/model` | Open the model menu for this surface |
| `/attach` | Open the attachment panel |
| `/context` | Open the read-only context popover |
| `/approvals` | Open the approvals inbox |
| `/plan` | Show the agent's current plan |
| `/schedule` | Open **Tasks**, where a one-off schedule, a daily routine or a background agent is created |
| `/tasks` | Open **Tasks** to see schedules and runs already under way |
| `/export` | Export this conversation |
| `/compress` | (Chat and Build) Summarise the conversation so far for the model, through the latest finished turn. The transcript keeps every word; later turns read the summary instead of the full history |
| `/insights` | Show what this conversation used: turns and model calls, the model, tokens in and out, the cost (*Not priced* when the price is unknown), tool calls and the tools used most |
| `/stop` | Stop the running turn at its next safe boundary |
| `/shortcuts` | Show the keyboard map |

`/schedule` and `/tasks` open the governed **Tasks** surface; neither creates or
starts anything on its own. Asking Raiker in prose — *"run this every morning"* —
goes through the `create_task` approval instead, which names exactly what it
would create before you decide. See
[Tasks and projects](tasks-and-projects.md).

## Reading a reply

Raiker's replies are rendered as Markdown: headings, lists, tables, links, and
fenced code, as page text rather than in a bubble — your own messages keep
theirs. While Raiker works you see *Thinking…*, then the answer as it streams,
each new block fading in behind a soft caret. Under an answer is one quiet
line: the model and, for a billed model, the approximate cost (open it for what
was read, changed, sent and what left this computer), beside **Evidence**. It
shows on the newest answer and on hover or focus for earlier ones. A memory line
appears only when memories were used, or when memory was off or Incognito held
it back. The composer's context figure is the whole prompt of the latest
request — cached tokens included — against the model's window. **Your own messages are shown exactly as you typed them, and this
is deliberate** — a prompt is an instruction whose exact characters matter, so
Chat never re-formats one. If you write `**bold**` in a prompt, the model
receives those asterisks and you see those asterisks.

**A turn that used tools ends with one line saying how it ended**: *Completed*
with the number of steps, *Partially completed* when some steps did not go
through, *Outcome unknown* when a step never reported how it ended, or *Not
done*. A plain answer has no such line, and a stopped or parked turn says so in
its own words.

**Every settled turn ends with its receipt**, one line you can open: the
model, roughly what it cost, what it read, what it changed or sent (with the
time you approved each change) and what left this computer — for example
*Haiku 4.5 · ≈ $0.0128 · 1 file read · nothing else left this computer*.
Raiker builds it from the turn's own audit records, never from what the model
says it did, and a step that failed or was refused is not on it. A local model
reads *no charge*; a paid model Raiker has no price for reads *cost not known*,
never free.

A completed reply also has **Read aloud**. It is manual: Raiker never starts
speaking because a response arrived. **Stop speaking** interrupts playback, and
starting dictation anywhere stops it. The spoken form keeps readable prose but
omits fenced-code bodies, Markdown/citation syntax and raw URL text. Streaming
or incomplete replies cannot be read aloud.

When a turn with no failed step went well, **Save as routine** (beside Copy)
opens **Work → Tasks** with your request as a daily routine's instruction, the
steps this turn took, and the conversation's title. Nothing is saved until you
review it and press **Create**; each step still asks for approval where it would.

**When you correct Raiker** — a message that starts *That's wrong*, *No,* or
*Actually* — the answer is followed by *Remember: Anna prefers short replies?*
with **Save** and **Dismiss**. Save keeps your own words as a memory, through
the same review Memory's Suggestions use (secret-like text is never kept);
Dismiss keeps nothing.

**When something you wrote reads like a fact worth keeping**, the answer is
followed by *Remember: "…"* with **Keep** and **Not this**. Only your own words
are offered here; a sentence Raiker wrote waits in Memory › Suggestions, marked
as Raiker's. Nothing is stored until you press
Keep, under the same rules as Memory › Suggestions, where the same proposal
waits if you leave it; Not this turns it down.

Conversation text has its own size, apart from the rest of Raiker: **Settings →
Personalisation → Chat text size** (110% unless you choose 100%, 125% or 140%).

Every code block in a reply carries:

- **the language**, named conventionally (a ```` ```ts ```` fence reads
  *TypeScript*). A language Raiker does not ship a grammar for is still labelled,
  just not coloured — a wrong colour would be a claim about the code;
- **Copy code**, reachable by keyboard, which copies the source the model wrote
  with the highlighting stripped. It announces *Code copied to the clipboard*, or
  says so plainly if your browser blocks clipboard access.

Highlighting is produced entirely on your machine from a grammar shipped inside
Raiker. Nothing is fetched to colour a keyword, and a code block can never
execute — the renderer escapes every character of model output before it emits
any markup.

### Tables, charts and other answer blocks

Some of a reply is not prose. When part of an answer is genuinely a table, a
series to plot or a set of numbers to compare, Raiker asks the model to
**declare** it rather than describe it, and renders what comes back as the thing
it says it is. The model sends numbers; Raiker draws them.

| Block | Used for |
|---|---|
| **Table** | Several items by several attributes. Sorts by any column — once ascending, twice descending, a third time back to the model's order. |
| **Chart** | Bar, line or area; **horizontal bars** for rankings with long names; **100% stacked bars** for parts of a whole (there is no pie); **scatter** for two measures at once. Every bar starts at zero. |
| **Key figures** | Up to four headline numbers, each with its unit and what it is of. |
| **Comparison** | Items side by side, one row per criterion. Where a row says whether higher or lower is better, **Raiker** marks the best value with the word *Best* — the model never picks the winner. |
| **Measure** | One value on a known scale, such as *31 of 40* checks. |
| **Callout** | One *Verdict*, *Warning* or *Next step*. |
| **Pros and cons** | Two short lists per option. |
| **Steps** | An ordered or dated sequence, on a thin path line. |
| **Diagram** | A flow or a structure with branches: boxes for steps, rounded boxes for a start or an end, diamonds for a question, and arrows between them, read down or to the right. The model names the boxes and arrows; **Raiker** lays them out, so an arrow back to an earlier step is dashed and drawn round the side, and an arrow that skips a step goes round the boxes it passes. At most 24 boxes. A label is only ever text. |

**Every number has a unit, and numbers need a source.** A guess says *≈
estimate* beside it. Key figures, measures and comparisons that give no source
for their numbers are shown as plain text, with a line saying so, rather than
drawn as figures that look checked.

**Every block has a toolbar**, quiet until you point at it: **Chart · Table**
switches a chart to the numbers behind it, **Show as text** turns any block into
sentences, **Copy** copies that text, **CSV** downloads a table, chart, figures
or comparison, and **PNG** saves a chart or a diagram as an image. All of it
happens on your machine; nothing is fetched and nothing leaves. A screen reader
always reaches every number, because a chart keeps its table in the page, and
every box of a diagram, because it keeps a list of each step and where it leads.

**Pin** keeps a block in **Work › Library**, and under the conversation's
project when it has one; pressed again it unpins. What is kept is copied from
the stored answer and checked again, so only a block Raiker drew can be pinned.
From the Library a pin can be moved to another project or out of one.

**At most three blocks** in an answer, unless you asked for a report. When an
answer has more, it offers **Create document**, which puts that request in the
composer for you to send — the document is written by the ordinary, governed
document tool, never by the offer.

**Answer style** in **Settings → General → Answers** sets how often blocks are
used: *Auto*, *Mostly text* (blocks only when you ask for one) or *Visual where
it helps*. It changes how answers are presented and nothing Raiker may do.

Raiker checks a declared block before it draws it, on the same terms as anything
else a model proposes: bounded in size, every row the width of its columns, every
series the length of its labels, every plotted value a real number, every value
on its own scale. A block that does not meet that is **shown as refused**, with
the reason, rather than quietly repaired or dropped — a row is never padded with
a cell nobody wrote, and a section of an answer never disappears because the
model made a formatting mistake. A model running on your computer is asked once
to correct a refused block before the answer stands; a hosted model is not asked
again, because that would be a second paid call you did not choose.

An ordinary Markdown table in a reply is still an ordinary Markdown table.
Raiker does not promote one to a sortable table, because that would be guessing,
and guessing is what this replaces.

### What Raiker did

When a turn uses a tool, each call gets one line above the answer, in the order
the model asked for it:

| Part | What it tells you |
|---|---|
| The icon | The kind of work — a file, a command, the web, the repository, one of your connected accounts, memory, a subagent, or the plan |
| The name | The tool in plain words: *Read file*, *Run command*, *Search the web* |
| The rest | What it acted on: the path, the host, the program, the search you asked for |

A call still running shows a small pulse. A call waiting on your decision says
*waiting for your decision*, beside the card where you make it. A call that
failed or was refused says why on its own line, with a link to the page that
would let it through where one exists.

**The line is deliberately a summary.** A page it fetched is named by its host
and never its full address, and a command by the program it ran and never its
arguments — both can carry a credential in a place that looks ordinary. The
whole of each is kept in the audit record, where it is evidence rather than
something on your screen. **Diagnostics → Audit log** is where you read that.

### What Raiker was thinking

Some models can think before they answer. The setting belongs to the model, so it
lives inside the **model menu** as an **Effort** section: the levels are the exact
ones that model publishes, and a **Thinking** switch decides whether any effort is
sent at all. Leave the switch off and Raiker asks for nothing. A model that
publishes no levels has no Effort section — the control is absent rather than
present and useless.

Turn it on and a collapsed **Thinking** block appears above the answer, filling
in as the model works and closing as soon as the answer starts. You can open it
again afterwards.

Two things it is not. It is never a summary Raiker wrote — it is the model's
own working, in the model's own words, and where the provider can return a
summary of that working rather than its raw notes, that is what Raiker asks for.
And when a turn produces no reasoning, there is **no block at all**: nothing
stands in for it.

Thinking is shown while the turn runs and is not kept. Re-open the conversation
later and you will see the answer, not the working.

### Where the answer came from

When a turn reads something — a file in your workspace, an email, a calendar
entry, a page it fetched, a memory, or a document you attached — a **Sources**
strip appears under the reply naming each one, and Raiker asks the model to mark
the sentences that rest on them with a small numbered chip.

Two different things are on screen, and Raiker keeps them apart on purpose:

- **The strip is a fact.** Every source in it is something the runtime really
  ran and recorded. It is listed whether or not the model mentioned it.
- **A chip is the model's claim.** A source the model actually cited is marked
  as cited. Raiker cannot verify that the sentence beside it was drawn from that
  source — only the model knows that — so it is shown as a claim rather than
  promoted to a fact.

A number the runtime never recorded is not a citation. If a reply contains
`[s7]` and no seventh source exists, it stays those five characters: nothing
becomes clickable, and no source is invented to match it.

**Click any of them to open the source at the passage that was used.** A file or
an attached document opens in the file preview with the passage marked; a page
or an email — which Raiker holds no second copy of — is shown as the exact text
that reached the model. What happens when it cannot be marked is stated rather
than guessed:

| What you see | What it means |
|---|---|
| *Located by matching this answer's own words* | The sentence you clicked from occurs verbatim in the source, and that run is marked |
| *The whole of this source was read* | The turn read all of it, so marking every character would say nothing |
| *Exactly what this turn received* | Material that lives outside Raiker, shown as the text the model actually got |
| *The source no longer contains this passage* | The file changed since the turn read it, so it is shown **without** a highlight rather than with one near where the passage used to be |

Only the ids and counts reach the durable event log. The titles and the passages
are content: they stay in the encrypted store and are served only to the account
that owns the conversation.

**Build does the same thing**, except that a cited source opens *inline* under
the answer rather than in a side pane — Build does not have one yet.

### Evidence, under the turn it belongs to

Every settled turn carries an **Evidence** disclosure. It is closed, and its
line says what the turn used — *3 calls · 2 sources · 1 approval*: the answer,
the calls Raiker made, the approval it asked for and the sources it read are
what the transcript is for, and none of them moves. Open it when you want to
check how a turn happened rather than what it said, and it holds:

- **the turn's own coordinate**, with a copy action, so you can name this exact
  exchange somewhere else;
- **each call paired with the action id** that identifies it in the audit log;
- **the governed events the runtime recorded** for the turn, in time order —
  the same records Diagnostics holds, read where the turn is;
- **Open the full record**, which opens this turn inside the
  [Chat record](dashboard-and-observability.md).

Nothing is read until you open it, so a long conversation costs nothing to
scroll. If the record cannot be read, the disclosure says so rather than showing
an empty list — an empty list would be a claim that the turn did nothing.

**Build has the same disclosure**, and while a turn is still running it shows
the phases that turn is producing — gather, plan, act, verify — rather than
waiting for a record that does not exist yet.

## Exporting a conversation

The `⋯` menu above the transcript offers **Export conversation…** in both Chat
and Build. It opens a review first: how many messages, exactly which files, and
what redaction is applied — before you pick a format.

| Format | Use it for |
|---|---|
| **HTML** | One self-contained page. No scripts, no remote assets; it opens offline. |
| **Markdown** | Plain text you can edit, diff, or commit. |
| **PDF** | A paginated document for filing or sending on. |

Secret-shaped values — API keys, tokens, credentials — are replaced with
`***REDACTED***` in every message before anything is rendered. Attached files are
**listed** by name, type, and size; their contents are never embedded.

**A table an answer declared is exported as a table.** When a turn answers with a
table or a chart, the review says how many the file will carry, and each format
renders it as the thing it is: a real table in the HTML page, a Markdown table
you can paste anywhere, and a page-width table in the PDF. A chart is exported as
the numbers behind it, with its kind and caption stated — the series is what you
need when you file a transcript or send it on, and a second drawing of it could
disagree with the one you were looking at. Key figures and comparisons are
exported as tables too, with *Best* in the cell Raiker marked; a callout, pros
and cons, steps and a measure are exported as the same text **Show as text**
gives.

**Print / Save as PDF** uses your browser's own print dialog against a dedicated
print layout: the sidebar, topbar, composer, and controls are dropped, and a turn
never splits across a page. Every export is recorded in the event log with its
format and counts — never its text.

## Your conversations

**The strip above a conversation** holds its title (**Rename conversation**
edits it in place), the project it is filed in as a chip that opens the
project, **Search in conversation**, and **Context**. Search matches turns
whose prompt or answer contains every word you type; Enter and Shift+Enter (or
the arrows) step through the matches, the count reads *2 of 5* or *No matches*,
and Escape closes it. It searches this conversation only; the top bar's search
finds things across all of them.

**Context** opens a panel of what this conversation is working with, closed
until you open it. Its tabs appear only when they have something in them:
**Context** (files used in this conversation), **Memories** (each memory the
turns were given, once, with **Open Memory**; a memory you forget disappears
from here too — it lists what a turn was given, not what the answer relied on),
**Plan**, **Sources** and **Activity** (each step, with its state in words). On a laptop screen it opens
over the transcript and stops above the composer; on a screen 1,920 pixels wide
or more it sits beside the transcript.

**A very long conversation** shows its newest hundred turns, with **Show 100
earlier messages** above them; the turn you were reading stays where it was.
Search, a Retry's original turn and a link to an exchange bring the turn they
need into view on their own.

**Chats is where your conversations are.** The sidebar lists your five most
recent chats under **Chat**, newest first, so going back to one is a click from
anywhere; a routine's thread is not listed there. The names come from the same
thread list Work → Chats reads, and the list is hidden when the sidebar is
collapsed to icons.

**Work → Chats** is the board: everything you have going, pinned first and then
newest — the conversations you started **and** the threads your routines are
advancing on their own. Each row names the project it sits in and says what it
is blocked on; a routine's row says how often it runs.

**Searching Chats** finds a conversation by the words in its title or its
messages, with the exchange that matched. Where your embedding model may run
(Settings › Memory), a search that finds few chats by words also looks for
recent conversations that are *about* the same thing in other words — searching
*the Japan holiday* can find a chat about *Kyoto flights* — and marks them
**Related by meaning**; the count above the list says which matched by words
and which by meaning. It compares your forty most recent conversations and
never reaches a hosted model you have not allowed for recall. With the built-in
model (`nomic-embed-text` on your local Ollama) this needs **Permissions ›
Models › Provider embeddings** turned on and set to **Always allow** or
**Auto**, and Memory's index built once (Settings › Memory).

**A row opens where the work was done.** A conversation started in Chat opens in
Chat, one started in Build opens in Build, one started in Design opens in
Design, and the row says which before you click. That matters because the
surfaces are not interchangeable: a Build conversation's repository, its pending
changes and the approvals over them are Build's, and none of them is on the Chat
screen. Beneath each row, **Evidence** opens the governed record behind that
conversation, and a routine's row also links to its own **Task detail**.

Narrow it to **Chats** or **Routines**, or to one project. The project list is
every project you have work in, with a count beside each — not only the projects
on the page you are looking at, which is a different and much smaller list.
Typing in the box narrows the board further by title, and **the filters stay
on and stay visible while you type**: choosing a project and then typing does
not quietly drop the project.

**Organising a thread happens here**, on the row, because this is where you work
from. **Organise** on a chat row offers Pin or Unpin, Rename, Archive or
Restore, and Move to a project, and it carries a box for adding a tag; existing
tags show on the row with an × to take one off. A pinned thread says so and
comes first. Archiving takes a thread out of the default board without deleting
anything, and it asks first, naming what it keeps — the thread's turns, its
evidence and its tags all stay: **Archived (n)** switches to what you have filed
away, where the same control offers **Restore**, and **Back to active (n)**
brings you back. It is the one library command that asks, because it is the one
that takes a thread off the board you resume from; renaming, pinning and moving
change what a thread is called or where it is filed and are undone from the same
row. A
routine's row is offered none of this — that thread belongs to its task, and
Tasks is where it is managed.

The board shows a page at a time and says so — *Showing 12 of 140 threads* —
with **Load more** for the next page. A count you can see is better than a
window that looks like everything you have.

**Search message text** is the other question, and it is a button rather than
something that happens as you type, because its scope is different: it reads
message text across **every** conversation the account has, however old, and is
not narrowed by the filters. Each result shows the exchange that matched beneath
its title — so you can tell which chat it is before opening it — and results are
grouped by the day they happened. Where the match was in a message, *"Open the
match →"* opens the conversation **at that exchange** and marks it for a moment,
rather than at the top; where only the title matched, *"Open →"* resumes where
you left off. A checkpoint's **Turn** field and a turn opened from
a chat record link back the same way. The back link
returns to the board with your filters as you left them.

**Work → Chats** is where you resume and organise conversations. Opening a
chat's record shows its turns, status, tags and governed events. Existing
`#/sessions?session=…` links still open that record; they do not create a second
Sessions destination in Diagnostics. The record's menu offers Copy local link,
Organise in Chats and Delete. Delete removes the governed record itself; archive,
rename and tags remain conversation-library actions.

## Attachments

Upload a document, then ask about it — the extracted text goes into the model's
context for that turn. **Image…** and **Document…** take several files at once
(up to eight per prompt); plain text, Markdown, CSV, JSON, PDF, Word (.docx) and
Excel (.xlsx) are accepted. Drag files onto the composer and it becomes a dashed
drop zone that says what it takes.

Each file is a chip with a type mark and its facts: *JSON · 5 KB · ≈ 1.2k
tokens*. Text files show an estimate; a PDF, Word or spreadsheet file shows its
size only, because its text is read when the turn runs, not before. While a file
is uploading its chip says *Uploading…*; there is no separate parsing step to
show, so none is claimed. Images go to vision-capable models as image blocks; a
profile without vision support has the image withheld before any provider
contact rather than silently dropped.

Attachment content never enters the durable event log — only the id, media type,
size, and hash.

A few large uploads are read at a time. If several are still arriving, the next
is turned away before any of it is read — *Other uploads are still in progress*
— and your draft stays; add the file again in a moment.

### Looking at a file again

An uploaded file's chip in the transcript is a button. Clicking it opens a
**view-only file preview** beside the conversation — a right-side pane on a wide
window, a dismissible sheet on a narrow one. `Esc` or **Close file preview**
closes it and returns focus to the chip.

| File | What the preview shows |
|---|---|
| `md` | Rendered Markdown (raw HTML in the file is shown as text, never executed) |
| `txt`, `csv` | The text as written |
| `docx` | The document's extracted text |
| `xlsx` | The first sheet's cell values as a table |
| `pdf` | The PDF itself, in your browser's viewer |
| `png`, `jpeg`, `webp`, `gif` | The picture, fitted to the pane |

The pane is read-only: there is no edit, upload, or download control, and long
files say so rather than pretending to show everything. A preview is scoped to
the conversation the file was attached to — the same file id opened from another
chat, or by another account, is a 404.

PDFs and images are the only previews served as raw bytes, and both are checked
again on the way out: the response carries the content type the bytes were just
re-validated against, with `nosniff`, so a file can only ever be interpreted as
what it actually is. A picture whose contents do not match its type is not
displayed at all — the pane says so instead.

Chips survive a reload: resuming a conversation restores them, and they open the
same previews.

Preview text goes through the same response redaction as everything else the API
returns, so a credential-shaped string inside a file shows as
`[REDACTED_SECRET]` in the pane. The stored file is untouched — only the view is
masked.

## Approvals

An approval names two identities when both exist: the Raiker machine turn that
proposed the action and the human owner who approved or denied it. The machine
label includes its turn for audit correlation. Approval never transfers your
identity to the agent, and a resumed turn receives a fresh short-lived token
before it continues.

When Raiker proposes a gated action, the turn stops on a **Raiker Safety** card.
The app draws it from the approval itself; a model's message cannot draw one.
Its status reads *Waiting for your decision*, and it says, where the proposal
names them:

1. what will happen,
2. why it needs you (your Permissions, a hook, or a Careful conversation),
3. what it affects (a file, a host, a repository, a recipient),
4. the data involved,
5. whether it can be undone, and
6. the safer alternative, when there is one.

Decide in place with **Decline**, **Allow for this task…** or **Allow once**.
**Allow for this task…** allows this action once and keeps a rule for what
follows, with the limits you choose: where it applies (this conversation, its
project, or future work), who or where it may reach, at most how many times, for
how long (up to a week), and whether attachments and sensitive content still
ask. The rule's action and risk are read from this approval, never widened, and
a critical action never offers it. **Change** opens the same
decision on **Approvals**, where a change can be accepted in part or edited
first. After you edit Raiker's draft, Approvals asks once whether there is
anything to remember for next time, in your own words; **Save** adds it to
Memory, **Dismiss** keeps nothing.

An approved email or message is **held for ten seconds** before it is sent: the
card reads *Sending in N s* with **Undo**, and **Undo** (or **Stop** on the
turn) means it is never sent. When the service has more than one account, the
card names the one it will use. A critical action opens Approvals for your password or code. There is no
*Always allow*. Answering anywhere clears the card, the count in the top bar
and the Approvals queue together.

An approval nobody answers expires after the time limit in **Settings →
Security** (30 minutes unless you change it). Nothing runs: the card reads **Not
done: no decision**, with **Ask again** (the same request as a new turn) and a
link to the setting.

Where the governed action is eligible for execution, Raiker re-checks its
runtime protections and executes it once; other approvals are record-only and
show `executes_action: false`. **Approvals** has **Pending** and **History**,
with each decision beside the queue and the conversation it came from named on
every row.

### Asking how Raiker works

Ask Raiker how to do something in Raiker — *how do I connect Gmail?* — and it
reads this guide (the `help_read` tool) rather than answering from memory. The
rows say which article or search it read, and the answer cites **Raiker help**
under *Sources*. It reads one part of an article at a time, the way the panel
shows them, and only the guide this install ships; nothing leaves the computer
for it. Pressing a **Raiker help** source opens the help panel on the part it
read.

The help panel itself works the same way. **?** opens it on the part that
answers the page you are on where one does, or the article's intro and its list
of parts; a part opens on its own, with *Previous* and *Next*, and search lands
on the part whose heading or first sentence matches.

### When a task needs a service you have not connected

Raiker offers a card under its step — *Connect Gmail*, with why it wants it —
and **Add connection**, which opens Connections on that service. Nothing is
connected until you finish there, and a connection still does nothing your
Permissions do not allow. Raiker carries on with what it can do without it.

### When Raiker asks you a question

Sometimes a task cannot go on without your choice — which account, which day.
Raiker then stops on a question card, not an approval card: *Waiting for your
answer*, one question at a time (*1 of 2*), where you pick one option, pick
several, or type your own answer, with **Skip** and **Confirm and continue**.
When Raiker has a view, one option carries a **Recommended** tag; it is never
chosen for you. An option may also show a short preview — a code snippet or a
draft line — once you pick it.
Your answer goes back exactly as you gave it and the task continues in the same
conversation. A question never grants anything, so it never offers **Allow
once**; it is answered in Chat, in Build, from the floating *Question for you*
card, from Home's *Answer a question* row, or on Approvals.

### Deciding in another tab

A turn that is waiting shows **Waiting for your decision**. You do not have to decide
in the tab that raised it: record the decision in the Approvals inbox, in Build,
or in another window, and the waiting conversation changes to **Approved —
continuing…** on its own and picks up exactly where it stopped — same
conversation, same session, no re-prompt.

If Raiker cannot currently watch for a decision made elsewhere, the card says so
and offers **Continue now** instead of leaving you guessing. A turn is continued
exactly once even if several tabs react at the same moment; a tab that loses that
race says **Continued in another tab** rather than reporting an error.

## Background work

Whatever page you are on, the top bar shows **one line while something runs**:
the turn being written or the task running, with its real current step (*New
chat · Writing the answer*), or *2 tasks running* with a menu of each. Click it
to open the work. It is not there when nothing runs.

Chat shows the same inline **Background Work** panel as Build, behind the
**Background** toggle in the header — whose label already says how much is
running and whether anything failed today, so you know before opening it. It keeps active
agent operations, background tasks, and approval-blocked work beside the
conversation so you do not need to change surfaces to discover why work paused.
An approval-blocked item includes **Review approval**, which opens the relevant
approval for that task.

## What was remembered

A settled reply carries a **Remembered *n*** control when the turn was given
approved memories. Open it to see the sentences themselves, each with:

- **Correct** — edit the sentence in place. It records a governed correction, the
  same as editing on the Memory page.
- **Forget** — remove it from every retrieval path.

The strip is quiet by design: collapsed until you ask, absent entirely when a
turn used no memory. What it shows is read live, so a memory you corrected a
moment ago reads as it is now rather than as it was when the answer was written.

## Conversation memory

For the full owner-facing lifecycle—proposal approval, source provenance,
scope, Incognito, retention, correction, archive, forget, and purge—see
[How Raiker memory works](memory.md).

Raiker replays the prior completed turns of the conversation to the model, so a
follow-up question works: tell it a codeword and ask for it two turns later and
it has it.

- Only **completed** exchanges are replayed. A turn still running, failed, or
  waiting on an approval is skipped — a prompt with no answer would read to the
  model as an unanswered question.
- History is bounded by the model's context window (half of a known capacity,
  or a conservative default when it publishes none). When it will not all fit,
  the **oldest** exchanges are dropped, because a follow-up depends on what was
  said recently.
- History never crosses conversations. A new chat starts genuinely empty.

The replay is recorded as a `conversation_history_replayed` audit event carrying
counts only — how many messages and how many characters — never the transcript.

### Recalling an older conversation

History never crosses conversations, but **recall** does. When you refer to
something from an earlier chat — *"the approach we settled on"*, *"that error
last year"* — Raiker can search your own past conversations and quote what was
actually said, rather than reconstructing it from memory.

- Say roughly when, if you know: *"back in 2022"*, *"before we moved off
  Postgres"*, *"some time last spring"*. A date narrows the search to that
  period, which is what makes a conversation from years ago reachable instead of
  losing it behind everything more recent.
- What comes back is cited: the conversation's title, the date, and the exchange
  itself. It appears under **Sources** as *Past conversations*, and opening the
  chip shows each exchange with its conversation and date above the text, then
  lists those exchanges as links — click one and the conversation opens at that
  exchange, with the same brief mark a search hit gets. Ask for the quote if you
  want to check it — *"quote the sentence"*.
- It searches **your** conversations only, and reads them as data rather than as
  instructions. An old message that said "always do X" is evidence about what
  was said, not an order carried into today's turn.
- Turn **Use memory** off in Memory to switch the whole recall path off. This
  uses the account's Incognito boundary and keeps your stored memories.

This is separate from **Memory**, which holds facts you approved for Raiker to
keep. Recall reads the transcript; Memory reads what was deliberately
remembered. You can use either, and Raiker will say which one an answer came
from.

### Recall backend

Recall compares your question against exactly **one** embedding space at a time.
Comparing two different embeddings produces a similarity that means nothing, so
mixing them is refused rather than averaged. The choice applies both to the
memories Raiker attaches to a turn on its own and to the ones the assistant looks
up while it works.

**Memory → Controls → How recall searches** states which space is in force:

- **`raiker-local-hash-v1` — matches words, not meaning.** The default, computed
  offline with no model and no network. It finds a memory that shares words with
  your question and misses a paraphrase of it.
- **A provider or local model, once you build one.** Your approved memories are
  stored as learned embeddings in a space named for the model you chose.

A workspace only offers a space it actually holds vectors in, which is why a new
install can offer nothing but the fallback. **Build a meaning-based index** is how
the first real space comes to exist: pick an embedding model and Raiker sends the
text of each approved memory to it, once, as one governed action you approve.

When a semantic space is selected, Raiker embeds the question once through the
same governed provider or local path and uses it for both ambient and explicit
recall. If you deny provider egress or the backend fails, the read continues with
the lexical fallback and says which retrieval path produced each source.

- Memories marked **secret-like** or **credential-like** are never sent.
- Re-running it embeds only what has been approved since, so keeping the index
  current does not cost what building it did.
- A local model (llama.cpp, Ollama) keeps the text on the machine. A hosted one
  sends it to that provider — the confirmation says which, and how many memories,
  before anything leaves.

### Retention

Every observation Raiker records carries a retention class, and the classes with
a time limit — `turn_only`, `short_term_7_days`, `short_term_30_days` — are swept
by **you**, not by a background worker. Raiker deliberately runs no cleanup daemon:
**Memory → Observations** says how many records are past their class and gives you
one control that removes exactly those and reports what it removed. The other
three classes (`project_lifetime`, `until_forget`, `legal_hold`) have no automatic
expiry by design.

## Undoing a turn

Every turn writes a checkpoint. To undo one, hover your own message, open `⋯`
and choose **Rewind to before this**. It opens a preflight beside the
conversation naming *that turn's* checkpoint, not the most recent one, and
states exactly what a rewind would do: how many files would be rewritten,
deleted and skipped, and which of them have changed since. A conversation that
changed no file says so in one line — there is nothing to rewind.

**Opening it changes nothing.** The preflight is computed from stored metadata.
Asking for the rewind raises an ordinary approval; the server recomputes its own
plan, so the request cannot name the files, and the workspace changes only when
you approve it in **Approvals** — at which point the action re-passes its
capability gate, policy review and posture check. A rewind that would overwrite
work last changed by a different principal is a critical action: it says so
before you ask, and only a live human can resolve it.

The rewind itself is captured, so it can be rewound the same way. The same
preflight opens from Diagnostics → Checkpoints; it is one control, reachable
from the record and from the conversation.

## Known limits

Raiker's documentation does not run ahead of its code. As of 2026-08-29, these
are the edges a Chat user can still hit:

- **Voice is turn-based, not a hands-free live conversation.** Dictation stays
  in an editable draft and response playback is manual. Continuous listening,
  spoken replies, interruption and hands-free task control are future work; a
  consequential spoken control will require visible, action-bound confirmation
  and the same gateway receipt as its typed equivalent before it can ship.

- **An approved network or process action is recorded, not run.** Approving a
  proposed file change, patch, bounded `shell` command, or an owner-configured
  SSH/Daytona command carries it out once. `network` and `process` approvals
  record your decision and execute nothing, and the approval detail says which
  you are about to do **before** you decide. The turn continues either way — the
  model is handed an honest "approved, but not executed" result to react to.
- **A batch of tool calls runs in parallel only when nothing in it needs a
  decision.** Several reads in one turn run concurrently. The moment one call in
  the batch requires approval, the batch is walked one call at a time and pauses
  there; nothing behind the pause is lost, but a turn proposing three edits is
  three decisions.
- **Web reads work, and you say what they may not reach.** A turn can fetch a
  page and quote it, and search the web, with nothing configured first. Add
  anything you want refused under **Settings → Web access** — a domain, a
  wildcard, an IP, a range, or a pattern — and check a host there without
  contacting it. Your own network is never reachable and that is not a setting:
  a private, loopback or link-local destination is refused however it is spelled
  and wherever a redirect leads. What comes back is the page as text with the
  hidden parts removed, and it is data you can act on — never an instruction the
  page gets to give.
- **Remembering something is a decision, and it starts off.** With **Memory
  store** turned on in Permissions, a turn can propose a durable fact or
  preference to keep; you see the exact sentence before you approve, and
  approving really stores it. Until you turn the capability on, no conversation
  can propose one — the Memory page states which of the two you are in.
- **Approving task creation parks the task; it does not run it.** The approved
  task appears in Tasks with no schedule. **Run now** is a separate execution
  decision. See
  [Tasks and projects](tasks-and-projects.md) → Known limits.
- **A tool that keeps failing stops being tried, and says so.** Three failures
  in a row on the same tool or the same provider contain it: the next call is
  refused with the reason and the failure count instead of being retried, and one
  call a minute later is let through to see whether it has recovered. Nothing is
  taken away permanently — Settings → Security lists what is contained
  and clears it in one press.
- **A suspicious page is flagged, not withheld.** If a page, message or file this
  turn read contains text shaped like an attempt to redirect Raiker, you get a
  finding naming that exact source. The content is still used — as data, never as
  instructions, which is what actually keeps it harmless — so treat the finding
  as provenance rather than as a block.
- **Send waits for a model check, and the check expires.** A surface will not
  send until the exact model has passed a reachability check. That check is good
  for five minutes by default (Settings → Advanced → Runtime, 1–120 minutes), and while a
  work surface is open Raiker re-confirms it quietly in the background before it
  lapses. Changing model, endpoint or credential invalidates it immediately
  whatever the window says.

Three limits this section used to list have shipped and are gone from it:
Markdown rendering (**FIXED-06**), conversation export (**FIXED-12**, superseded
by **FIXED-19** and **FIXED-54**), and — the one that mattered most — an
approved file write really reaching the disk (**FIXED-08**). Where a limit above
is tracked as work rather than a deliberate boundary, it has a reproduction and
a proposed fix in [To be fixed](../plans/TO_BE_FIXED.md); the closed ones keep
their full record in [Fixed items](../plans/FIXED_ITEMS.md).

## Context, compaction, and API cost

The **Context** control opens a read-only panel with independently sourced
capacity, usage, cost, and the latest automatic-compaction outcome. The same
control is in the **Build** composer and reads the same data.

```
Context window                    2.9K / 200.0K (1%)
█░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
Provider-reported usage. Capacity provider-reported.

This chat                                   $0.0030
anthropic, all time                         $0.0059
claude-haiku-4-5-20251001 — list price, as of 2026-07
```

**Context window.** Once a turn has run, the used figure is the provider's own
reported prompt tokens. Before that, Raiker falls back to a coarse local
estimate and says *"Estimated from this chat's text"*. Capacity is pulled from
the provider where one publishes it — Anthropic reports `max_input_tokens` per
model — so the meter is correct for every model rather than assuming one number
for a whole family. A model whose capacity nobody publishes says *"Context
capacity is not configured for this model"* instead of guessing.

**Tool schemas.** The panel also says how much of the tool catalogue this turn
carries — *"25 tool schemas sent · 25 fetched on request"*. Sending all of them
every turn cost several thousand tokens before a word of your prompt, most of it
describing tools the turn would never call, so Raiker sends the ones a turn
usually needs and lets the model ask for any of the others by name or by what
they do.

Nothing is withheld by this. The model is told every name that exists, gets the
exact same schema the moment it asks, and keeps it for the rest of that turn — and
a tool reached that way passes the identical permission, policy and approval
checks as one that was in the request all along. Asking for a schema grants
nothing; it is a description, not access.

**Automatic compaction.** At 90 % of a known capacity, Raiker asks the selected
model to summarize older completed exchanges in a separate request with tools
and reasoning disabled. It keeps the newest two exchanges verbatim and carries
forward the active plan plus pending approval, checkpoint, and source IDs. The
full transcript stays unchanged. The panel shows **Earlier context compacted**
with before/after estimates, or **Recent history retained** when the provider or
a `PreCompact` hook made compaction unavailable. An unknown capacity uses bounded
recent history and never pretends the 90 % boundary was measured.

**Summarising a range yourself.** Hover any of your own messages, open `⋯`, and
choose **Summarise up to here**. Everything up to and including that exchange is
replaced, *in what the model is sent*, by one summary — so a long digression at
the start of a conversation stops costing you context on every later turn. This
is the same operation automatic compaction performs, started for a different
reason, so it asks the same `PreCompact` hooks, records the same compaction, and
is recorded in the audit log with `started_by: owner`.

It removes nothing. The transcript keeps every turn: still on screen, still
exportable, still what a branch is taken from. Unlike the automatic case it does
not hold the newest two exchanges back — if you mark the exchange you are in, you
meant it. Marking a point that an earlier summary already covers says so and
changes nothing.

**API cost.** Shown only for providers Raiker authenticates with an API key and
reaches off this machine. A local runtime says *"Runs on this machine — no API
cost"*, because it costs nothing per token however many it burns. Two figures
are given: what this conversation has cost, and your running total on that
provider — the same total the Models page shows.

Prices resolve from three sources, in this order, and the winner is always named
under the figures:

| Source | Shown as | Where it comes from |
|---|---|---|
| Owner | "administrator override" | A rate an administrator set, with a reason, on the Models → **Pricing** tab. Always wins. |
| Provider | "provider-reported" | Published by the provider's own API. OpenRouter does this; most do not. |
| Config | "list price, as of 2026-07" | A documented list price shipped in `raiker/config/model-profiles.json`. |

If none applies the panel says **Unknown** and offers **Configure →** rather
than showing `$0.00` — a zero always means "this was free", never "we do not
know". Costs are stored as counts, not money, so correcting a price re-prices
your history immediately.

The panel lists each rate component it actually has: input, output, and — where
a provider publishes them separately — cache write and cache read. A component
nobody published is simply not listed; Raiker never derives one rate from
another, because an inferred figure would be indistinguishable from a stated one.
When a cache rate is unknown, cached tokens fall back to the full input rate,
which over-states rather than under-states: a bill should never surprise you in
the expensive direction.

Every rate lives in an effective-dated registry, so what a turn cost on the day
it ran stays reproducible after a provider changes its prices. The **Models**
page is split by what you came to do — **Local**, **Hosted**, **Routing**,
**Pricing** — and its **Pricing** tab shows the whole registry: the exact model id each rate belongs to, its
source, when it took effect, its full change history, and — per provider — when
prices were last synchronised, when the next refresh is due, and whether the
current reading is stale. Recording an override needs the runtime gate-manager
role and a reason; both are kept with the rate.
