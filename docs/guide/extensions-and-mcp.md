# Extensions and MCP

**Connections** has three tabs:

| Tab | What it holds |
|---|---|
| **Services** | The services you have connected — Gmail, Slack, GitHub sign-in — and **Add connection**, which holds the whole catalogue |
| **Channels** | Linked messaging channels — see [Messaging](messaging.md) |
| **Advanced** | **MCP servers**, **Skills**, **Hooks** and **Plugins**, chosen with the switch at the top of the list |

Every tab is a list on the left and the chosen item's detail on the right; the
chosen item is in the address (`?item=`), so a link opens it again. The page
used to be called **Extensions**, and its old addresses — `#/extensions`,
`#/extensions?tab=mcp` — still land on the matching tab.

## Connectors

A connector is a governed link to an outside service. Raiker keeps four facts
about each one **separate** and confirms all of them server-side before it will
call anything:

| Fact | Meaning |
|---|---|
| Installed | Present in the workspace |
| Connected | An account credential is stored (its value is never shown) |
| Enabled | Switched on for this session |
| Usable | Every condition confirmed by the server |

Each row carries all four, marked `✓` when the condition is met and `○` when it
is not, so a row can be read at a glance and in greyscale.

A connector appearing in **Add connection** is not yet installed or usable.
The Services list shows installed connections; select one to review its
readiness and account sign-in. Adding a service keeps its dialog open for
sign-in and **Done**.

Reference connectors with real, governed read paths: **GitHub**, **Gmail**,
**Google Calendar**, **Outlook**, **Slack**. Each needs, at minimum:

1. its capability gate on (`connector_github_runtime`, etc.);
2. a decision mode above the default `ask`;
3. an account: signed in from **Connect** (Gmail, Google Calendar, Outlook), or
   an owner credential in the server environment (`RAIKER_GITHUB_TOKEN`, …);
4. its host reachable: a signed-in account, or a token you stored for it on
   Connections, reaches its own service's host and no other; anything else
   needs the host on `RAIKER_CONNECTOR_EGRESS_ALLOWLIST`.

**GitHub** comes with read-only activities built in: who the account is, its
repositories, a repository, issues, pull requests and issue search. Store a
fine-grained token under **Connections → GitHub**, turn the connection on and
Raiker can read them; nothing it does with these activities changes GitHub.
Importing a manifest of your own replaces the built-in activities.
Other catalogue services list no activities until you import their manifest.

### Signing in with your browser

**Gmail**, **Google Calendar** and **Outlook** connect with **Sign in with
Google** or **Sign in with Microsoft**. The provider's own sign-in page opens in
your browser; Raiker never sees your password. After you approve, the provider
sends the browser back to Raiker on this computer, and the connection turns
*connected*. Raiker asks only for read access, and keeps the tokens encrypted
in its vault, renewing them when they expire. Sign-in works when Raiker is
opened on this computer (`127.0.0.1`). On a host without a browser, use
**Paste a token instead**.

The first time, the sign-in needs an app registered to your own account, once
per provider. The panel shows the steps:

* **Google:** in Google Cloud Console, enable the Gmail API and the Google
  Calendar API, set the consent screen to *External* with yourself as a test
  user, and create an OAuth client of type **Desktop app**. Paste its client ID
  and secret.
* **Microsoft:** in the Microsoft Entra admin center, register an app for
  personal and work accounts, add the **Mobile and desktop** platform with the
  redirect URI `http://localhost/api/connector-oauth/callback`, and add the
  Microsoft Graph permissions `Mail.Read` and `Calendars.Read`. Paste its
  application (client) ID.

**GitHub** signs in with a GitHub App. **Advanced: your own GitHub App** has
**Create my GitHub App on GitHub**, which fills in GitHub's own registration
form with only what Raiker needs: Contents write, Pull requests write, Issues
read and Metadata read, with webhooks off. Click **Create GitHub App**, turn on
**Enable Device Flow** on the App's page, then paste its Client ID and App ID
into Raiker and install the App on the repositories Raiker may use.

Miss any one and the read fails closed with a named reason —
`connector_gate_disabled`, `connector_withheld_ask`, `connector_not_configured`,
`connector_egress_denied`. Fetched content is always framed as **untrusted
data**, never as instructions.

A connected service's detail lists **What Raiker may do with** it: each
activity says, in words, whether it **Reads**, **Changes** something in the
service, or **Can't be undone** (a delete), and *Asks first* where the runtime
stops for your decision. The method and path stay underneath in small print.

**Accounts.** A connection can hold more than one account of the same service,
named by you (*Work Gmail*, *Personal Gmail*). The one you connected first is
the default; each one added has its own credential, saved from its row. Raiker
is told the names, never the credentials, and a request for an account you did
not create is refused rather than sent from the default. Every approval for a
write names the account it uses.

**Import manifest** adds a manifest-driven connector.

### Recovering a failed connection change

An error names the failed action and the next check. If Raiker did not answer,
the change may already have been saved. Use **Refresh connections** and check
the service's sign-in or session access before repeating the action. An Add
dialog with an error also offers **Refresh connections**, and keeps your entry.
Failed manifest imports keep the JSON so it can be corrected or checked again.

For Advanced servers, use **Refresh servers** to check the current name,
state, held tools or secret names before repeating a change. Background refresh
keeps a failed action's message visible. A failed Stop or Resume response does
not confirm the server's state; read it again before relying on it. A Resume
whose connection test failed stays paused or stopped and names the next check.

## MCP servers

Raiker can build, connect to, and monitor Model Context Protocol servers.

**Prerequisites:** both `mcp_builder_runtime` and `mcp_connector_runtime` must
be at a **runtime** state — turn each on in **Permissions**. Until then the form
is disabled and the page says which of the two is missing.

The page leads with the two real ways a server gets here: **Offered by your
plugins**, where an installed plugin describes a server it works with, and the
list of servers already configured. Adding an offered one runs the ordinary
governed create path, so a plugin goes *through* the trust gate rather than
around it.

**Developer example**, at the foot of the page, generates a sample server so you
can watch the protocol work on your own machine. It is a demonstrator rather
than how integration normally starts, which is why it reads after the list:

1. Open **Developer example** and enter a server name.
2. Pick an example. One ships with Raiker: *Local Python sample — echo and ping
   only*. It generates a dependency-free script Raiker runs as a local stdio
   process, declaring `echo` and `workspace_ping`; the generated file opens no
   socket, writes no file and runs no shell. It inherits the account Raiker runs
   as, so read it before extending it into anything that does — which is the
   whole reason the label states its scope instead of calling it safe.
3. **Generate example server**. The generated file lands at
   `.raiker/mcp/servers/<name>.py`; writing it goes through the normal file-write
   approval path. A server name keeps only letters, digits, `.`, `-` and `_`, so
   *Protocol sample* is stored as *Protocolsample* — the notice names the one
   kept.
4. **Test** connects and discovers tools. The example exposes `echo` and
   `workspace_ping`.

Each server card leads with why you might trust it: **what it is for** — the
offering plugin's description, or the server's own sentence about its first
tool, shown as *It says: “…”* because it is the server's text, not Raiker's —
then its **risk** (*Runs code on this machine*, *Reaches your own network* or
*Sends data to a remote service*), its **source** (*Sample Raiker generated*,
*Offered by the plugin …* or *Added by you*) and **last use** with how its recent
sessions ended. The source is also a label beside the server's name: **Raiker
sample**, **From a plugin** or **Added by you**. Raiker reviews only its own
sample; a server from a plugin or added by you says *Raiker has not reviewed
this server*, so use servers you trust. The connection catalogue's *Supported*
and *Experimental* are Raiker's verdicts on its own connections and are never
given to an MCP server.

**What it can reach** is open on a server until it has been tested, because
**Test** is the step that lets it run, and an offer shows the same as **What
adding it gives it** before you add it. Each line is read from the code that
decides it, not written as reassurance: a local server runs as the account
Raiker runs as, in the workspace folder, with this machine's network and
anything that account may write — Raiker does not confine either, and the card
says so in the warning tone; it is started with the few variables named below
and no provider key; a remote one is classed by where its address points and
receives only the token you named. Raiker tells a server no folder and hands it
no file. The card lists the Permissions a call needs.

The card also shows its command, template, last connection, and recent
monitored sessions. If the monitor ever cannot evaluate a session — its own
store unreadable, say — the connection is **paused** with that reason on the
card and a notification, exactly as a serious anomaly would pause it; **Resume**
reopens it. A connection is never left running unwatched. It lists each discovered tool on a line with what that tool
takes — `echo · text · optional: uppercase` — read from the server's own
declaration. A tool that takes nothing says so; one whose server declared nothing
says *No arguments declared*, which is a different fact and is worded as one.

The card also names anything that server offers and Raiker does not use —
resources (including any `ui://` interface), prompt templates, a log stream, or
an event-stream transport Raiker reads whole rather than streaming. A server
offering only tools shows nothing there.

It names the other direction of the wire too: anything the server **asked Raiker
to do**. A connected server may send Raiker a request of its own — a keep-alive
`ping`, or a request to put a question to you (`elicitation/create`) or to spend
a model turn on its behalf (`sampling/createMessage`). The ping is answered. The
other two are refused, and the card says which was asked for and why it was
refused: a question a connected server composes is not one Raiker's runtime
raised, and a turn a server composes is not one your policy reviewed. So a
server whose feature quietly does nothing tells you it is doing nothing, rather
than looking like it works.

Controls: **Test**, **Stop** / **Resume**, **Rename**, **Delete**. Stop is an
instant containment switch — it refuses all sessions for that connection and is
revocable.

**Resume checks before it trusts.** Resuming re-runs the same connection test
**Test** runs — the handshake, the endpoint's network rules, the tool list and
the review of any tool the server added or reworded while it was stopped. A
server that passes is active again, and any tool it now holds for your review is
named. One that fails stays stopped, and its card says what failed — *the server
did not complete its handshake*, for one whose program no longer starts — so the
button cannot put a server back that is not the one you stopped.

### What a local server is started with

A local (stdio) MCP server is a program Raiker starts, and it is started with a
**constructed environment** rather than Raiker's own. It receives what a program
needs to run — `PATH`, `HOME`, the locale and the Windows variables without which
a process will not start — and nothing else. Your provider keys, vault
passphrase and other Raiker settings do not travel to it.

That is not a restriction on you: you never asked for your Anthropic key to be
in a weather server's environment, and a server does not have to be malicious for
it to matter — a crash dump, a debug log or a process listing leaks whatever a
process was handed.

If a server genuinely needs a named variable, grant it by name:

```
RAIKER_MCP_ENV_ALLOWLIST=MY_SERVER_TOKEN,NODE_PATH
```

Every name listed is passed through to every local MCP server. To give a secret
to **one** server instead, use **Secrets for this server** on its card: a
variable name and its value, which Raiker keeps in the encrypted vault and adds
to that server's environment when it starts it — no other server gets it, the
page only ever shows the name, and Raiker replaces the value in whatever the
server writes back before anything reads it. Names Raiker sets itself (`PATH`,
`HOME` and the rest) cannot be used, and removing the server removes its
secrets. *What it can reach* lists them as this server's own.

The two variables
that configure this boundary — `RAIKER_MCP_ENV_ALLOWLIST` itself and
`RAIKER_MCP_COMMAND_ALLOWLIST` — cannot be passed through it, so a line written
to make one server work cannot quietly widen the rule it is written against.

Remote (HTTP) servers are unaffected: they never share a process with Raiker, and
their token is still resolved from the single environment variable the connection
names.

### Where a remote server may be

A remote server is a URL you typed, and Raiker names which of three places it
points at rather than calling all of them *remote*. The card and the Add form
both say it, together with whether the wire is encrypted:

| What the card says | What it means |
|---|---|
| **This machine (unencrypted HTTP)** | A server on `localhost` or `127.0.0.1`. The ordinary case for a tool server you run yourself, and there is no network to encrypt. |
| **Your network (unencrypted HTTP)** | A private address or a `.internal` / `.lan` / `.local` / `.home.arpa` name — a NAS, a workstation, a box in the next room. Your own machine on your own network, and named as unencrypted so the choice is visible. |
| **Remote (HTTPS)** | A public endpoint, reached over TLS. |

Four endpoints are refused, and each says why. None of them is a choice you
made — each is a destination that is not the thing you typed:

- **A public name that answers with a private address.** This is how a request to
  a tool server becomes a request to your router or a cloud metadata service. If
  the server really is on your own network, add it by its address or its
  `.internal` name.
- **A cloud metadata service** — `169.254.169.254`, `metadata.google.internal`
  and the rest. They answer with the credentials of the machine Raiker is running
  on. They are not tool servers.
- **A public endpoint over plain `http`.** Your token and every tool call would
  travel in clear text, and typing a hostname did not ask for that. Loopback and
  your own network are exempt, because there is no public wire to protect.
- **A URL carrying its own username and password.** That is a credential in every
  log that ever prints the URL. Put the token in an environment variable and name
  that variable instead.

Two things then happen at the moment of connection rather than at the moment you
typed the URL, because a name can answer differently a minute later:

- **The connection is pinned.** A public name is resolved, checked, and then
  dialled at an address that passed — while TLS and the `Host` header keep the
  original name, so certificate validation is unchanged. A name cannot be moved
  between the check and the socket.
- **A redirect is re-checked as a destination of its own.** Raiker follows at
  most three, each one held to everything above, and your token is **not** sent
  on after the origin changes. A server cannot send a session somewhere the
  endpoint itself could not go, and cannot collect a token by redirecting.

### Can Raiker actually call it?

A connected server's tools are callable in Chat and Build as
`mcp__<server>__<tool>`, under the same policy review, containment, and audit
path as everything else. **Two owner controls stand between "connected" and
"callable", and the page states both** rather than leaving you to infer the
second from the first:

- the `mcp_connector_runtime` **capability gate**; and
- that capability's **decision mode**. The default `ask` withholds a tool call
  for a decision a running turn cannot wait for, so tools are projected only at
  **Allow** (or at **Auto** with a low-risk floor).

When Raiker cannot call them, a banner names the exact reason and links to the
control that changes it. When it can, the same place says how many tools are
available and in what form. Each connected card carries the matching **Callable
by Raiker** / **Not callable yet** chip, so a card can no longer disagree with
the runtime.

### When a server's tools change

A server says what tools it has every time Raiker connects to it, and it can say
something different next time. Raiker does not take its word for the change.
What you accepted is remembered per tool — its name, its description and the
arguments it takes — and the model is offered a tool only while it still reads
the way you accepted it.

- The first **Test** of a server is where you see its tools, so those are
  accepted. A server you added before this keeps offering what it offered.
- A tool that appears later is **held** as **New**. A tool that keeps its name
  but changes its description or its arguments is **held** as **Changed** — a
  reworded description is a different promise to the model.
- A held tool is not offered to the model, and a call to it is refused, from
  every path. The server's card lists each held tool with the server's own
  sentence about it, and **Accept** (or **Accept all**) takes it as the card
  shows it. If the server rewords it between the card appearing and your click,
  nothing is accepted and the card shows what it says now; if it changes after
  you accept, it is held again. Each acceptance is recorded in the
  audit log by tool name.
- **Rename** and **Delete** act only on the server as this page shows it: if
  another tab renamed it meanwhile, nothing changes and the page says so.
- **Test** says how many it held, and the notification centre tells you once
  when a reconnect holds something new. The card's purpose line only ever
  quotes a tool you have accepted.

The monitor's own *tool set changed* finding, which can pause the connection, is
separate and still applies: resuming a paused server does not accept its held
tools.

A call's arguments stay out of the audit trail — the record keeps
`arguments_length` and `content_redacted: true`, not the payload. Reaching a
registered server runs code Raiker does not own, which is why the call carries
the same risk band as a connector read.

A connected server's tools are projected into the turn on top of Raiker's own
core set, each with the arguments its server declared. Tools beyond that core are
**deferred**: the model is told every name and fetches the schema it wants with
`tool_search`, which keeps a long tool list from spending the context window
before the turn starts. Your MCP tools follow the same rule under a size budget —
a small catalogue rides along, a large one is deferred whole and still named, so
one server with two hundred tools cannot crowd out your prompt. That is a context
decision, not a permission one: a deferred tool is refused by nothing and reached
in one call. The **Context** panel in either composer says how many are sent and
how many are on request.

### Add a server on this computer

**Connections › Advanced › MCP servers › Add a server on this computer** adds a
local stdio server by the command that starts it — the same three things Claude
Desktop's `mcpServers`, Cursor's `mcp.json` and Codex's `[mcp_servers]` hold:
the **command** (`uvx`, `npx`, `python`, or a full path), its **arguments** one
per line, and its **variables** as `NAME=value`, which are kept as that server's
secrets. **Paste from Claude Desktop or Cursor** takes the whole `mcpServers`
block and adds each server in it.

A server you add this way **runs as you, on this computer**, outside the command
sandbox. That is how Claude Code ("local MCP servers … run with your full
access"; its sandbox "covers shell commands only") and Codex run one, and it is
what lets a server drive your applications — Blender, a browser, Office, the
desktop — on Windows, macOS and Linux alike. What governs it instead of a
sandbox:

* **You added it.** Only you can, never the agent, and a shell (`cmd`,
  `powershell`, `bash` …) is never accepted as a server.
* **You accept each tool** it declares on **Test** before Raiker is offered it,
  and a tool that changes is held again.
* **Permissions and approvals** decide every call (the MCP decision mode), and
  every call is recorded.
* **Its environment is built, not inherited:** who you are, your profile and
  program folders and, on Linux, the display — never a provider key or a Raiker
  setting.

Servers Raiker generates from a template (the developer example) still run in
the command sandbox.

**Use its accepted tools without asking.** Each server's card has this switch.
The MCP permission's decision mode applies to every server, and its default,
*Ask*, keeps their tools away from a running turn. Turning the switch on for one
server you trust lets Raiker call the tools you accepted on it, without changing
the mode for the others — Codex keeps an approval mode per server and Claude
Code an allow rule per server for the same reason. A new or changed tool still
waits for your review, and *Deny* still refuses every MCP call.

### On Windows, with WSL2 chosen

With **WSL2** chosen as the command sandbox (Settings › Advanced), MCP servers
and hooks run in Raiker's own WSL2 distribution under the same boundary as
commands, on the distribution's `python3` and `node` (setup installs both; the
sandbox status lists them). A server written for Windows is started by name:
`C:\Python313\python.exe server.py` runs as `python3 server.py`. A server
that needs a Windows program is added under **Add a server on this computer**
instead, where it runs as you.

### A server whose Python or Node is in your home folder

The sandbox never sees your home folder, which holds keys, tokens and mail. An
interpreter that **uv**, **pyenv**, **nvm**, **mise**, **asdf** or **Volta**
installed there is the exception: the one version folder it lives in (for
example `~/.local/share/uv/python/cpython-3.12.8-…`) is reachable read-only, and
only when nothing inside it looks like a credential (`.npmrc`, `.netrc`,
`credentials*`, `*.pem`, `id_*` …) and no link in it leads elsewhere. On Linux
that folder is mounted read-only; on Windows and macOS, whose sandbox is a
separate account, it is copied once into Raiker's toolchain cache in the
sandbox's own folder and run from there, so nothing in your profile is
re-permissioned. An interpreter anywhere else in your home is still passed over.

### Using Raiker from another agent

Raiker can also *be* an MCP server, so Claude, ChatGPT, Cursor or Hermes Agent
can look things up in it. Add this to that agent's MCP settings (the
`mcpServers` format Claude Desktop and Cursor use):

```json
{
  "mcpServers": {
    "raiker": {
      "command": "raiker",
      "args": ["mcp-serve", "--workspace", "<Raiker's data folder>"]
    }
  }
}
```

It offers seven tools, all read-only: `memory_search`, `memory_get`,
`note_search`, `note_read`, `conversation_search`, `library_list` and
`tasks_list`. Each call goes through the same permissions and audit as
Raiker's own reads, under the client name `raiker-mcp-server`. Nothing can be
written this way. To store or change something, use Raiker itself. The server
refuses every call until the owner account exists.

## Skills

A skill is a `SKILL.md` document — instructions Raiker follows when the task
matches. Installing one adds guidance and nothing else: **it grants no
capability, opens no gate, and Raiker never runs code a skill ships.** That is
why this tab needs no capability gate, unlike Connectors and MCP.

### What a skill looks like

Markdown with a `---` frontmatter block carrying at least `name` and
`description`:

```markdown
---
name: release-notes
description: Draft release notes. Use when cutting a release or summarising a diff.
metadata:
  version: 1.0.0
---

# Release notes

1. Read the diff since the last tag.
2. Group changes by what a user would notice.
```

`name` must be a lowercase slug. The `description` is what decides *when* the
skill applies, so it carries the triggers rather than a summary. A version goes
under `metadata:`, which is where the standard puts it — Raiker also reads a
top-level `version:` for skills written before the standard existed, and says on
the card that a strict reader elsewhere would drop it.

A `*.skill` file is a zip holding `<name>/SKILL.md` plus any supporting files —
`references/` for detail loaded only when needed, `assets/` for templates, and
`scripts/`, which is where the format expects executable code. **Raiker stores a
`scripts/` file and never runs it.** A script in a Raiker skill is readable text
the agent may open through `skill_load` like any other bundled file, and running
what it says still means proposing a `shell` command that passes its own gate,
its own decision mode and your approval. Bundles are capped at 2 MB.

### Skills written elsewhere, and skills written here

The `SKILL.md` format is an open standard —
[Agent Skills](https://agentskills.io), with a published
[specification](https://agentskills.io/specification) — implemented by a reference chat assistant,
external coding assistant, reference chat assistant and local subscription client, reference personal agent, reference platform and around forty other
products. Raiker reads the same file, requires the same two fields, and loads
skills the same way (index first, body on demand), so a skill from elsewhere
generally installs here.

**Every installed skill is measured against the standard, and the answer is on
its card.** Open **Details** on any skill and the *Agent Skills standard* block
says whether it would install in the other forty products, names any field that
would stop it, and shows its `license` and `compatibility` if it declares them.

**The measurement never refuses a skill.** Raiker's reader is deliberately
*looser* than the standard — it accepts `.` and `_` in a name where the standard
allows only `a-z`, `0-9` and single hyphens, and keeps a description up to 2000
characters where the standard caps it at 1024 — and a skill you already rely on
keeps working. What changes is that you are told, rather than finding out when
you try to use it somewhere else. The card distinguishes:

| What you see | What it means |
|---|---|
| **standard** | It should install in any tool that reads the format |
| **portable, with notes** | It installs everywhere; a strict reader may drop a field, such as a top-level `version:` that belongs under `metadata:` |
| **N portability issues** | It works in Raiker and another tool may refuse it. The finding names the field and the rule |

Two differences are deliberate rather than gaps:

- **Raiker runs nothing.** The standard permits an agent to execute a skill's
  bundled scripts, and several products do. Raiker does not, and this is a
  decision rather than an omission: a skill is instruction text, and instruction
  text that can also execute is a capability arriving without a gate.
- **`allowed-tools` is read and refused.** A skill pre-approving its own tools
  is exactly the grant this tab's "grants no capability" promise exists to
  prevent. Raiker parses the field, lists the tools it names on the card under
  *Not pre-approved*, and says plainly that it is not honoured — which is
  stronger than ignoring a field its author believes is doing something. Every
  tool call a turn makes while following that skill is governed exactly as it
  would be otherwise.

If you want a skill that travels, the card's findings are the checklist;
[`skills-ref validate`](https://github.com/agentskills/agentskills/tree/main/skills-ref)
is the standard's own validator and will say the same thing.

### Adding one

| Route | What happens |
|---|---|
| **Upload** | A `SKILL.md` or `*.skill` file, validated server-side before storage |
| **Import from a link** | A GitHub URL to a raw `SKILL.md`; fetched, verified, then stored |
| **Build a skill** | Write name, description, and body in place; held to the same contract |

Import reaches only `raw.githubusercontent.com`, `github.com` (blob URLs are
rewritten to raw), and `gist.githubusercontent.com`. Any other host is refused
by name — `skill_unsupported_source` — without a request being made. A `.skill`
archive **cannot** be imported from a link (the fetch path is text-only);
download it and upload the file.

Uploads fail closed with a named reason: `skill_missing_description`,
`skill_invalid_name`, `skill_missing_skill_md`, `skill_unsafe_member_path` (an
archive member that would escape its own folder), `skill_too_large`.
Re-installing a skill under a name you already have refreshes the stored
document in place and **keeps your active/inactive choice** — an update never
silently re-enables something you turned off.

### Managing them

Each row offers **Activate** / **Deactivate**, **Add/Edit command**, **Rename**,
**Download**, and **Delete**, plus a details panel with the checksum, source, and
file list. The optional slash command is unique among your skills and appears in
Chat and Build. An uploaded archive downloads byte-for-byte; a skill that
arrived as a bare document is packed into `<name>.skill` on demand.

Deactivating keeps the skill stored and withholds it from every turn — the fast
way to test whether a skill is helping.

### How a skill reaches a turn

Only the **index** — one line of `name: description` per active skill — goes
into a turn's system context. When one applies, the model calls the `skill_load`
tool to read its body, and can pass a `file` from the skill's own file list to
read one bundled reference. Ten installed skills therefore cost ten lines, not
ten documents.

Typing an active skill's command, such as `/release version 2.0`, asks the
runtime to load that skill and passes the remaining text as owner input.
Deactivating the skill also disables its command. A command is only a handle for
reviewed instructions: it grants no capability, opens no gate, and changes no
decision or approval mode.

### Shipped skills

Six install on first visit:

| Skill | What it is for |
|---|---|
| **algorithm-creator** | Designing and verifying an algorithm before writing it |
| **code-review** | Reviewing a diff or a pull request, and reporting only findings worth acting on |
| **mcp-builder** | Building, debugging, or migrating an MCP server, against the current protocol revision |
| **plugin-dev** | Designing, building and validating a plugin, manifest included |
| **security-review** | Auditing a change for exploitable defects, agent-surface classes included |
| **skill-creator** | Writing a new skill, or diagnosing one that never triggers |

Delete or rename one and it stays gone — Raiker records that it was offered once
and does not restore it.

### Pasting a skill link into Chat or Build

Paste a GitHub skill URL into either composer and a notice appears offering to
**Verify skill**. Verifying fetches and validates the document and reports its
real name and description; nothing is stored until you then choose **Add to
Skills**. Dismissing leaves your prompt exactly as typed.

## Hooks

A hook runs your own logic at a point in a turn. It can only make an action
**stricter**: a hook may deny a tool call or turn it into a decision you answer,
and it can never allow one the runtime refused, skip an approval, or reach past
the tool broker.

Hooks are configured in a file, not on this page. Raiker reads four, in this
order of authority:

| File | Scope | For |
|---|---|---|
| `config/managed-hooks.json` | managed | Rules nothing below may override |
| `config/hooks.json` | project | Rules that travel with the repository |
| `.raiker/hooks.json` | local | Rules for this machine only |
| `.raiker/plugins/<id>/hooks.json` | plugin | Rules an installed plugin contributed |

A lower scope can never override a higher-scope deny — so a plugin can make an
action stricter and can never loosen one you set.

```json
{
  "schema_version": "1.0",
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "shell|process",
        "handlers": [
          { "id": "guard", "type": "builtin", "builtin": "block_destructive_shell" }
        ]
      }
    ]
  }
}
```

`matcher` takes `*`, an exact tool name, `a|b` alternatives, or `re:<regex>`. An
optional `"if"` narrows further on the arguments — `"shell(rm -rf *)"` fires only
for a command matching that glob. A malformed guard fails closed rather than
widening the rule.

### Handler types

| Type | What it does |
|---|---|
| `builtin` | Raiker's own reviewed logic, so it always carries decision authority |
| `command` | A bounded program inside your workspace, under a timeout |
| `prompt` | One tool-free call to your selected model. Advisory context only — never a decision |
| `http` | Posts the event to a URL you name, and reads a decision back |

An `http` handler needs one more thing than a URL: the host must be in
`RAIKER_HOOK_EGRESS_ALLOWLIST`.

```json
{ "id": "notify", "type": "http", "url": "https://hooks.example.com/raiker" }
```

```
RAIKER_HOOK_EGRESS_ALLOWLIST=hooks.example.com,127.0.0.1:*
```

The list is empty until you set it, so adding an `http` rule — including one a
plugin contributed — cannot by itself make a request leave your machine. Clearing
it revokes every `http` rule at once without editing any hooks file, and the
Hooks tab says which rules the grant does not cover. What leaves is the bounded,
redacted event: the same thing a `prompt` handler sends to a model, with no
credential and no identity attached. What comes back can deny or ask; it can
never allow.

**A guard that cannot answer does not wave the action through.** A hook you
gave decision authority — a built-in check, or a `command` or `http` handler
with `decision_authority` — that times out or fails counts as **ask**: the
action comes to you for a decision, and the Hooks tab's line says *sent to you
for a decision*. A hook without authority is an observer; its failure is
recorded and work carries on, because it could not have stopped anything had it
run.

`mcp_tool` and `agent` handlers are refused: reaching an MCP tool from a hook
would let it use authority the turn itself might have been denied, and an agent
handler needs its own budget and permissions before it could be governed at all.

### Turning them off

**Turn every hook off** on the Hooks tab stops all of them at once. It is your
setting, not a fourth configuration file — `config/hooks.json` travels with a
repository, so a project you clone can bring rules that run commands on your
machine, and refusing them should not mean editing someone else's checked-in
file. A file a project ships cannot re-enable itself.

The rules stay listed while the switch is on, and the page says they are loaded
and will not run, so you can see what you turned off. The setting takes effect on
your next turn; nothing needs restarting.

### What the Hooks tab tells you

Connections → Advanced → **Hooks** reports what the runtime actually loaded, which is not
always what you wrote. Three states are worth knowing, and each is one the file
alone cannot show you:

- **A file that did not parse.** It contributes no rules — Raiker will not guess
  at a config it cannot read — and the tab names the file and where the parse
  stopped. Everything else keeps working; fix the file and reload.
- **A rule that never fires.** Every event this build's schema accepts is now
  emitted, so there is nothing on the list marked dead today. The state is still
  reported, because the schema and the emitted set are allowed to diverge again:
  a rule on an event a later build accepts before wiring parses cleanly and never
  runs, and would be shown as such rather than left looking enforcing.
- **A rule that cannot change anything.** Only `PreToolUse`, `PreCompact` and
  `ConfigChange` decisions are honoured, and only from a handler holding decision
  authority — a builtin always has it, a `command` handler only when you set
  `"decision_authority": true`, and a `prompt` handler never does. Everything
  else observes. The tab labels each rule **Can deny or ask** or **Observes
  only**, and warns when a rule names a builtin this build does not have.

The tab also lists every event a rule may name and every builtin handler that
exists, because you are writing the file by hand and guessing a name produces a
rule that fails every time it matches. There are twenty events: the session
starting and ending, a prompt being submitted, the turn's two possible endings
(`Stop` when it produced an answer, `StopFailure` when it failed, was stopped, or
is parked on an approval), compaction either side, every tool call and its
approval outcomes, the end of a proposed batch of them, a delegation starting and
stopping, a task being created and reaching a terminal state, the standing
context a turn was given, a notification reaching you, and an owner setting about
to change.

Three of those are worth separating out, because they are the newest and the
easiest to misread:

- **`ConfigChange`** runs before an authenticated settings write and *can* refuse
  it. It is told which setting keys changed and never what they changed to or
  from. Your global hook off switch is above every rule: turning hooks off is the
  one settings change no configured rule is consulted about.
- **`InstructionsLoaded`** and **`PostToolBatch`** observe. The first says what
  standing context a turn was assembled with — counts, source types and whether
  it was truncated or redacted, never the content itself. The second fires once
  per batch of tool calls the model proposed, after every call in it reached an
  outcome, and says how many ran, how many were refused, whether they ran
  concurrently, and whether the batch parked on an approval.
- **`Notification`** observes a notification that has already been delivered. It
  carries the kind and the ids, never the title or body.

Two limits worth knowing before you write a rule. Only `PreToolUse`, `PreCompact`
and `ConfigChange` decisions change an outcome — every other event is
observation, and the tab says which a rule is. And a hook may only ever make an
action **stricter**: it can deny a call or turn it into a decision, and nothing it
returns can allow one the runtime refused.

Every match, run, decision, timeout and failure is in **Diagnostics → Audit
log** as `hook_matched`, `hook_executed`, `hook_decision`, `hook_timeout` and
`hook_failed`. The tab shows the recent ones inline.

A `command` handler is argv only — never a shell string — its program must
resolve **inside the workspace**, it runs with a minimal environment and a
bounded timeout, and its output is truncated. A timeout or an error is recorded
and the action falls through to normal policy rather than being blocked by a
hook that did not answer.

## Plugins

A plugin runs **no code of its own**. It contributes through a surface that
already governs the thing contributed, and the first of those is hooks.

To contribute hook rules, a manifest declares the permission and the rules:

```json
{
  "id": "acme-guard",
  "version": "1.2.0",
  "permissions": ["event:hook"],
  "contributes": {
    "hooks": {
      "PreToolUse": [
        {
          "matcher": "shell",
          "if": "shell(rm -rf *)",
          "handlers": [
            { "id": "acme-block", "type": "builtin", "builtin": "block_destructive_shell" }
          ]
        }
      ]
    }
  }
}
```

`event:hook` is required. Without it the rules are refused and the plan says so
by name — and because that permission is never auto-approved, you read it in the
permission diff *before* installing rather than discovering it afterwards.
Installing writes the rules to `.raiker/plugins/acme-guard/hooks.json`, where you
can read them; they load at `plugin` scope, below every scope you control.

Install and inspect from the CLI:

```
/plugin-plan path/to/raiker-plugin.json
/plugin-plan path/to/raiker-plugin.json --install
```

The plan states the permissions, the reasons, and what would be contributed. A
malformed `contributes.hooks` block is refused there, with the parse error named,
rather than written and silently loading nothing.

**Revoking a plugin deletes its rules.** Not flags them — deletes them, so there
is no state where the page says revoked and the runtime still runs the rule.
Re-installing replaces rather than adds, so an upgrade that dropped a rule drops
it here too.

Connections → Advanced → **Plugins** states what each installed plugin provides, read from the
files the runtime loads rather than from the manifest that described them. It also
lists what a plugin *may* contribute:

| Contribution | Available |
|---|---|
| Hooks | yes — rules at `plugin` scope, below every scope you control |
| Skills | yes — instruction text, installed **switched off** and credited to the plugin |
| MCP servers | yes — a plugin may *offer* one; adding it is your action |
| Panels | not offered — plugins do not draw pages; interface from an extension is planned through MCP Apps (a server you add, sandboxed, with a permission you grant) |

so "provides nothing" and "may not provide anything" read differently.

No plugin code runs in your browser.

Each plugin's card also says, under **Code**, where its own code would run on
this machine, if you allowed it to run at all:

- **not enabled** — plugin code does not run yet. The container runtime was
  removed with Docker, and plugin code will run only once the native sandbox
  can host it.

Allowing a plugin's code names *which bytes* as well as which plugin:
`RAIKER_PLUGIN_RUNTIME_DIGESTS` takes `<plugin_id>:<sha256>` entries, and the
entrypoint is hashed again immediately before it runs. A plugin with no pin, or a
file that changed since you pinned it, does not run.

### Updating a plugin

`/plugin-plan <manifest>` reads a new version against the installed one:
`updates_installed_version`, `permissions_added` and `permissions_removed`. A
version that asks for the same or less installs with `--install` as before. One
that asks for **more** is held — *Install held: this update asks for …* — until
you run it again with `--install --accept-permissions`, which accepts exactly
the permissions the plan listed. If the manifest changes between the plan you
read and the install, it is held again.

### A plugin's skills

A plugin that asks for `skill:contribute` may ship `SKILL.md` documents. They go
through the same validator an upload does, land in
`.raiker/plugins/<id>/skills/<name>/SKILL.md`, and appear on Connections → Advanced → Skills
marked **from plugin** with the plugin's id.

They arrive **inactive**. Installing the plugin was consent to *offer* the skill,
not to run with it — you switch each one on yourself, and that is a second,
separate decision.

Rename and Delete are not offered on a plugin's skill, because the next sync
would undo either. **Download** is, so you can read exactly what it says. To
remove one, revoke the plugin: that deletes the file, and the row goes with it.

A plugin's skill never overwrites one of yours. If the names collide, yours stays.

### A plugin's MCP servers

A plugin that asks for `mcp:server` may **offer** a server — a name, a transport,
an HTTPS endpoint or a reviewed template, and the name of the environment
variable holding the token. It is a description, not a connection: nothing is
added, connected, or reachable until you press **Add server** on Connections →
Advanced → MCP servers, and that runs the same governed create path as typing it in.

An offer can never carry a credential. A plaintext `http://` endpoint, a URL with
a username or password in it, or an `auth_ref` that is not an environment
variable name is refused at install, and re-validated when the offer is read — so
hand-editing the file afterwards cannot smuggle one in.

An offer is also held to [where a remote server may be](#where-a-remote-server-may-be),
which is the same rule a URL you type yourself meets. A plugin offering a server
gets no destination you could not have added by hand.

## Channels

Channels moved to their own page and their own guide: see
[Messaging](messaging.md). A connector, an MCP server, a skill, a hook and a
plugin are all things the agent *uses*; a channel is a place a person writes to
it from, which is a different kind of thing and answers to a different contract.
