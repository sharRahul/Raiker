# Managing the Raiker host

`raiker-app` is the normal way to start and manage a local Raiker instance. It
chooses an available loopback port, starts the API and dashboard, and opens
Raiker's desktop window (or your default browser with `--browser`). If the same
instance is already running, it opens that host instead of starting another
process over the same encrypted workspace. "The same instance" means the same
workspace: a host for a different workspace on the preferred port is passed over
and the new one starts on the next free port, so you are never shown another
workspace's sign-in page. Hosts started with `raiker-web` record themselves the
same way, so `raiker-app` joins them too.

## The desktop window

Raiker opens in its own window by default. The window is a thin native shell
around the same local host the browser talks to, so sign-in, permissions,
approvals and every governed action work exactly as they do in a browser — the
window adds a native menu, keyboard shortcuts, notifications and window
behaviour, and nothing in it can act on your workspace.

| Shortcut (Ctrl on Windows and Linux, ⌘ on macOS) | Opens |
|---|---|
| Ctrl/⌘ + N, or Ctrl/⌘ + 2 | Chat |
| Ctrl/⌘ + Shift + B / Ctrl/⌘ + Shift + D | Build / Design |
| Ctrl/⌘ + 1, 3, 4 | Home, Tasks, Approvals |
| Ctrl/⌘ + , | Settings |
| Ctrl/⌘ + K | Command palette |
| Ctrl/⌘ + \ | Show or collapse the navigation |
| F1 | This guide |
| Ctrl/⌘ + Shift + Space, from anywhere on the computer | Quick Entry |

- **Closing the window does not stop Raiker.** Scheduled work, reminders and
  approvals carry on, and the first time you close it Raiker says so. Open it
  again from your applications menu or the tray; stop the host from **Host** or
  with `raiker-app quit`.
- **Keep it in the tray.** **Settings → General → Desktop window → Keep Raiker
  in the tray when you close its window**: closing the window then hides it and
  it keeps working. The tray icon opens Raiker or Quick Entry, quits the window,
  and shows a dot — with *2 decisions are waiting for you* as its tooltip —
  while approvals wait.
- **Quick Entry.** Ctrl/⌘ + Shift + Space opens a small box over whatever you
  are doing: type, choose **Send to** (a new task or a recent conversation),
  press Enter. It never brings the main window forward. Another program that
  already owns the shortcut keeps it; Quick Entry is then on the tray menu.
- **A project in its own window.** A project's `⋯` menu offers **Open in new
  window**, beside the main one. Only Raiker's own pages open this way.
- **One main window.** Opening Raiker again brings the existing window forward.
- **It remembers where it was** — size, position and whether it was maximised —
  and reopens on a visible screen if a monitor has gone.
- **Links stay safe.** Web links open in your own browser; another Raiker
  instance on this computer opens in a window of its own; files and other
  schemes are refused. Only notifications, clipboard writes and microphone
  input (for voice) can be granted, and only to Raiker itself.
- **File → Open in browser** opens the same page in your default browser.

If the window is not available — the `desktop/` shell is not built in a source
checkout, or `RAIKER_DESKTOP_SHELL` names a file that does not exist —
`raiker-app` prints the reason and opens your browser instead. Headless
machines and remote hosts keep using `raiker-web` and a browser.

## Instance data and workspaces

Without `--workspace`, Raiker stores application data where the operating
system expects it:

| Platform | Default location |
|---|---|
| Windows | `%LOCALAPPDATA%\Raiker` |
| macOS | `~/Library/Application Support/Raiker` |
| Linux | `$XDG_DATA_HOME/raiker`, or the platform default when `XDG_DATA_HOME` is unset |

Set `RAIKER_HOME` to override the platform default. To keep the instance beside
a project, pass `--workspace PATH`; Raiker then uses `PATH/.raiker/`.

```bash
raiker-app --print-paths
raiker-app --workspace . --print-paths
```

Use the same `--workspace` value for every command that refers to that
instance. The option may appear before or after a subcommand.

## Which built-in model registry is in use

The list of model profiles Raiker ships with is packaged inside the application.
It does **not** depend on the directory you start Raiker from — launching from a
shell that happens to sit in an old checkout gives you the same registry as
launching from the applications menu.

To run a modified registry, say so explicitly. Set `RAIKER_CONFIG_DIR` to a
directory holding `model-profiles.json` (and, if you are overriding it too,
`channel-connectors.json`):

```bash
RAIKER_CONFIG_DIR=/srv/raiker/config raiker-web
```

Whichever applies, **Diagnostics → Built-in model profiles** names it: `packaged`
with the resource Raiker read, or `override` with the exact file your override
directory supplied. A file named in `RAIKER_CONFIG_DIR` that does not exist is
not an error — Raiker falls back to the packaged registry and says so on that
card.

## Start and inspect Raiker

```bash
raiker-app                         # start the default instance
raiker-app --workspace .           # start a project-local instance
raiker-app status                  # host and background-work status
raiker-app --workspace . status    # status for a project-local instance
```

`status` reports whether the host is running, paused, waiting for attention, or
stopped, and summarizes background work in flight.

## Start automatically at sign-in

In Raiker, open the **Host** panel from the top bar and choose **Keep Raiker
running**; **Stop keeping Raiker running** removes it again. From a terminal:

```bash
raiker-app service install
raiker-app service status
raiker-app service uninstall
```

The service command uses the platform's user-level startup mechanism: launchd
on macOS, `systemd --user` on Linux, and a per-user Task Scheduler logon task
named *Raiker host* on Windows. None needs administrator rights or installs a
system-wide service. Include `--workspace PATH` when the service should operate
a non-default instance.

On Windows the task runs Raiker under a small supervisor: **Restart** starts it
again at once, and a crash restarts it after a short pause (after five crashes
in ten minutes it stops trying). Inspect it with `schtasks /query /tn "Raiker
host"`. An older Startup-folder entry is removed when the task is installed.
The task runs while you are signed in and starts again at the next sign-in;
macOS's LaunchAgent runs while signed in.

On Linux, registering also turns on *lingering* for your account
(`loginctl enable-linger`), so the host keeps running while you are signed out
and starts at boot before anyone signs in; the Host panel then reads *Yes —
systemd --user, and keeps running while you are signed out*. systemd restarts
the host after **Restart** or a crash. If Raiker was already running when you
chose **Keep Raiker running**, it hands itself over to systemd and the page
reconnects a few seconds later. **Stop keeping Raiker running** leaves the
current host running until you quit it, and turns lingering off again only if
registering was what turned it on. Inspect it with
`systemctl --user status raiker.service` and `journalctl --user -u raiker.service`.

The registration points to the current Raiker executable and workspace. If you
move or delete the source checkout, virtual environment, or workspace later,
remove the registration first and install it again from the new location.
Status matches the executable, workspace and port in the registration; a
registration for another instance is not reported as this instance's.

## Open Raiker from the applications menu

Starting at sign-in and having an icon to click are different things. For the
icon:

```bash
raiker-app desktop install
raiker-app desktop status
raiker-app desktop uninstall
```

| Platform | Entry | Where |
|---|---|---|
| Linux | `raiker.desktop` | `~/.local/share/applications` |
| macOS | `Raiker.app` | `~/Applications` |
| Windows | `Raiker.cmd` and a shortcut | Start Menu → Programs |

Everything is written under your own home directory; nothing system-wide is
touched and nothing asks for elevation. The entry runs `raiker-app`, which
starts the host if it is not running and opens its window either way.

While the host is running it also has a system-tray icon carrying its status,
Open Raiker, Pause or Resume, Restart, and Quit. **Open Raiker** opens the
desktop window. On a machine with no display there is no tray; the host says so
once and keeps running, and the **Host** control in the window does the same
jobs.

## Pause, resume, and stop

```bash
raiker-app pause
raiker-app resume
raiker-app quit
```

Pausing prevents new background work from starting. Work that is already
approved may finish. `quit` reports waiting work before stopping the host. The
**Host** menu in the dashboard top bar exposes the same lifecycle controls.

The dashboard's **STOP** control is different: it requests cancellation of
queued, running, paused, and approval-waiting tasks at the next safe boundary.
It is governed and audited; it is not a process force-kill. It reads how much
work it would reach and shows the count, so it is loud only when there is
something to be loud about — and it is in the same place either way.

## Update and roll back

### The desktop app

A desktop installation reads the signed **desktop** channel
(`desktop-<channel>.json`, published with each release). Pin it once:

```bash
raiker-app update --channel-url https://<your channel host>/desktop-stable.json --channel-key <release public key>
```

Then **Settings → About & updates → Check for updates**. An offered update is
downloaded into Raiker's data folder and checked against its Ed25519-signed
manifest — file name, version and SHA-256 — before anything runs. Then:

| How Raiker was installed | What **Update and restart** does |
|---|---|
| Windows `setup.exe` | Runs the verified installer silently for your account; it replaces the app, keeps your data and opens Raiker again |
| macOS `.dmg` | Unpacks the verified `.zip` beside `Raiker.app`, checks its code signature (signed builds), swaps it in and keeps `Raiker.app.previous` |
| Linux AppImage | Replaces the AppImage file atomically and keeps `<name>.previous` |
| `.deb`, `.rpm`, `.msi` | Says an update is available (`desktop_update_manual`); install the new package with your system's installer |

The window closes itself so the new version can open. Your data is in your
profile folder, never inside the app, so an update cannot move or remove it,
and an older Raiker refuses a database a newer one migrated rather than opening
it. To go back after a macOS or AppImage update, put the `.previous` copy back
in place of the current one; on Windows, run the previous release's installer.
The channel host must serve files directly: a URL that redirects (such as a
GitHub release download link) is refused.

### Payload and source installations

```bash
raiker-app update
raiker-app update --check
raiker-app update --apply
raiker-app update --rollback VERSION
```

The first command identifies whether this instance came from a signed release,
an unsigned build, or a source checkout. Checking for an update makes an
outbound request only after an update channel has been configured. No signed
Raiker artifact has been published yet, so source-checkout users normally
update through Git and rebuild the dashboard.

The same thing is in the app, at **Settings → About & updates**. It names this build's
provenance, the pinned channel, the last explicit check and any recovery point,
and — for a signed package on a pinned channel — offers **Update and restart**.
Each recovery point says whether that build can open this workspace's data. An
older Raiker refuses a database a newer one has changed, so a point from before
an update that migrated the database reads *would refuse this workspace's data*:
roll back to it only with the backup Raiker took before that update.

**Installed build** is the one identity: the release, the commit it was built
from, and when it was built. Beside it, **This page** names the build of the
dashboard you are reading, which is a separate fact — a browser can hold a page
from before an update — and the card says so when the two differ. A source
checkout reads *Unreleased build* rather than a version number, because it has
never been released and pretending otherwise is the failure mode this page
exists to avoid.
Opening the page contacts nothing; only **Check for updates** does. Applying
never happens inside the web server: a short-lived helper waits for the host to
stop, verifies the release again, swaps the installation atomically, and
restarts the registered service. A source checkout says so and offers no apply
path. The host-status panel links here rather than repeating a command line.

An offered release says how large its download is and what it changes, both
from the signed channel index; a release published before either was recorded
says it does not state them. The download reads no more than the size the index
signed.

Applying refuses, before it changes anything:

- **not enough space** (`update_insufficient_space`) — the volume must hold the
  unpacked release and a copy of the running version, with room to spare;
- **a release that could not open this workspace's data**
  (`update_schema_incompatible`) — one built before the database's last
  migration would refuse it at start.

After the swap, the installed files are checked against the version the signed
release named. If they do not match, the previous version is put back and the
update is refused (`update_health_check_failed`); in the rare case the swap
back cannot complete, the command names the `--rollback` that restores it. A
failed attempt leaves nothing behind that would refuse the next one.

## Uninstall

### The desktop app

| System | Remove the app | What happens to your data |
|---|---|---|
| Windows | **Settings → Apps → Raiker → Uninstall** | The uninstaller asks whether to also remove your Raiker data; **No** is the default. It stops Raiker and removes its start-at-sign-in entry first. A silent uninstall (`/S`) and every update always keep data |
| macOS | Quit Raiker (Host → Quit), then move **Raiker** from Applications to the Bin | Kept. To remove it too, first use **Settings → General → Delete my account**, or delete `~/Library/Application Support/Raiker` |
| Linux | `sudo apt remove raiker`, `sudo dnf remove raiker`, or delete the AppImage | Kept for every user; delete `~/.local/share/raiker` to remove it |

The llama.cpp engine and the speech models Raiker installed for you live inside
its data folder, so removing the data removes them too.

Never removed by any uninstaller: models and runtimes you installed with other
tools (Ollama, LM Studio, your own llama.cpp), folders you attached to projects, and
backups you made to another drive. Removing an instance's data also removes its
provider-key protection entry from the Keychain or Secret Service.

### From a terminal or a source checkout

Start with a preview:

```bash
raiker-app uninstall
```

The preview states what will be removed and retained. To proceed, add `--yes`
and explicitly choose what happens to instance data:

```bash
raiker-app uninstall --yes --data keep
raiker-app uninstall --yes --data export --export-to PATH
raiker-app uninstall --yes --data erase
```

Use `--print-paths` first and keep or export data unless you are certain the
owner account, conversations, configuration, audit records, and credentials are
no longer needed. `--data export` requires `--export-to`; the preview prints the
resolved destination before anything changes.

Uninstall removes the per-user startup registration, the applications-menu
entry, and applies the selected data disposition.

From a source checkout it also names what `pip uninstall raiker` would leave
behind — `node_modules`, `dist`, `build`, `*.egg-info`, and the size of each.
Those are **not** removed by default: they are in your repository, and deleting
out of a git checkout is more than "uninstall Raiker" can be read to mean. Add
`--source-artifacts` to remove them:

```bash
raiker-app uninstall --yes --data keep --source-artifacts
```

The checkout itself and its virtual environment are never removed. The preview
names both, with the space the environment is using, so you can delete them
yourself if you want the disk back.

## Explicit web-server control

`raiker-web` is the lower-level service entry point:

```bash
raiker-web --workspace . --no-browser
```

It binds to `127.0.0.1:8765` by default, and that listener is always for this
computer only. `--allow-public` and a non-loopback `--host` are retired: other
devices reach Raiker through **Remote access** below. This does not turn Raiker
into a supported hosted multi-user service.

Running the host this way inside **WSL2** or on a **VPS** you control — a
systemd unit, an SSH tunnel, or a private VPN address — is walked through in
the README's
[Running Raiker under WSL2 or on a VPS](../../README.md#running-raiker-under-wsl2-or-on-a-vps).

### Remote access

Open **Settings → Security → Remote access**. It is off by default
(*This device only*). To reach Raiker from another device:

1. **Turn on two-step sign-in** in the same section, if it is not on. Remote
   access cannot be set up without it, and is suspended whenever it is off.
2. Choose **Set up** and a way in:

   | Mode | Use when | You provide |
   |---|---|---|
   | **Private network** | your devices share a home network or a VPN such as Tailscale or WireGuard | a private address of this computer (`10.x`, `172.16–31.x`, `192.168.x`, `100.64–127.x`, or an IPv6 `fc00::/7` address), a port, and a TLS certificate and key file — Raiker serves HTTPS itself |
   | **Reverse proxy** | Caddy or nginx on this computer already serves HTTPS | a port on `127.0.0.1` (or a Unix socket path on Linux and macOS) for the proxy to send requests to |

3. **Check**, read what Raiker found, then **review and apply** with a fresh
   code from your authenticator. Applying is possible only on this computer.
4. **Restart Raiker.** A host registered as a service restarts from Settings;
   otherwise quit and open it again. Until it restarts, Settings says
   *Waiting for a restart*; it never shows a setting as active before the
   running host reports it.

From another device, sign in with your password **and** a code. Password
alone is not enough, and a session made on this computer does not work from
another device. Password recovery, instances, host Quit and Restart, and
remote-access changes are refused from other devices. **Turn off** works from
any signed-in device and takes effect at once; **Details → Go back** restores
the previous setting for the next start. If a saved setting cannot open at
start, Raiker falls back to the previous one or to this device only, and says
why in Settings and Diagnostics — an invalid setting never leaves Raiker more
exposed.

**Signed-in devices** lists every session: the browser as it describes itself
(a label, not an identity), this computer or another device, whether it was
verified with a code, and its last activity. Sign one out, or every other
device.

Start options open a remote listener for one start without saving it, for a
service unit or a script. Settings shows such a listener and does not change
it:

```bash
# Reverse proxy on a local port (or --proxy-socket /run/raiker/proxy.sock)
raiker-web --workspace . --proxy-port 8766 --no-browser
# Private network with Raiker's own HTTPS
raiker-web --workspace . --private-host 100.64.0.10 --private-port 8443 \
  --tls-cert /etc/raiker/cert.pem --tls-key /etc/raiker/key.pem --no-browser
```

Two-step sign-in must already be on, or the listener is not opened. The host
refuses to start with `RAIKER_TRUSTED_PROXY` set; `RAIKER_OWNER_TOKEN` is no
longer read and only prints a notice.

### Behind a reverse proxy

Raiker decides what is local by **where a connection arrives**, not by what a
request says about itself:

| Listener | For | What a request there is |
|---|---|---|
| `127.0.0.1:8765` | This computer | Local. A request carrying a forwarding header (`Forwarded`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto`, `X-Real-IP`) is refused with `proxied_request_refused` |
| The reverse-proxy port or socket | Your proxy | Always remote, with or without headers; HTTPS is required and `X-Forwarded-Proto: https` is believed here only |

Point the proxy at the remote listener and have it say HTTPS was used. Caddy
does this by default; for nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:8766;
    proxy_set_header X-Forwarded-Proto https;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

Requests through the proxy share one rate-limit bucket until they sign in
(the proxy is the only peer Raiker sees there); once Raiker has accepted your
session, your requests count in a window of their own, so other traffic through
the same proxy cannot throttle you. A forged session never earns one.

A **renewed TLS certificate** (Private network) is picked up without a
restart: Raiker looks at the certificate and key files every 30 seconds and
loads a new pair for the next connection. A pair that does not load together —
a half-written renewal — leaves the old certificate in use until the files
change again. A Unix socket is created with mode `0660`,
so the proxy's user needs Raiker's group; a stale socket left by an earlier run
is replaced; a socket another process is serving, or any other file at that
path, is not. Unix sockets are not offered on Windows.

**Never point a proxy at port 8765.** If it sends a forwarding header, Raiker
refuses the request and **Diagnostics** shows *Requests through a reverse proxy
are being refused*. If it sends none, nothing in the request tells it apart
from a browser on the server itself. That is why the proxy has a listener of
its own. An SSH tunnel needs neither.

For installation failures or stale dashboard builds, see
[Troubleshooting](troubleshooting.md).
