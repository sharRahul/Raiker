<script lang="ts">
  /**
   * Which boundary sandboxed commands use on Windows.
   *
   * The restricted account runs Windows toolchains; WSL2 runs Linux ones in
   * Raiker's own distribution, under the same boundary Linux uses. Only shown
   * on Windows, where the choice applies. Choosing WSL2 before it is set up is
   * allowed and fails closed: commands refuse rather than fall back.
   */
  import { onMount } from "svelte";
  import { api, ApiError } from "../../api";
  import { askConfirm } from "../../confirm.svelte";
  import type { CommandSandboxView } from "../../apiTypes";

  type Backend = "account" | "wsl" | "mxc";

  const MISSING: Record<string, string> = {
    distribution_present: "Raiker's WSL distribution is not installed",
    wsl_conf_current: "its configuration is not Raiker's (Windows programs or drives may be reachable)",
    runner_installed: "the Linux runner is not installed in it",
    bubblewrap_present: "Bubblewrap is not installed in it",
  };

  let view = $state<CommandSandboxView | null>(null);
  let busy = $state(false);
  let notice = $state<{ kind: "ok" | "error"; text: string } | null>(null);

  async function load() {
    try {
      view = await api.commandSandbox();
    } catch {
      view = null;
    }
  }

  async function choose(backend: Backend) {
    busy = true;
    notice = null;
    try {
      view = await api.setCommandSandbox(backend);
      notice = {
        kind: "ok",
        text:
          backend === "wsl"
            ? "Commands now run in WSL2."
            : backend === "mxc"
              ? "Commands now run in Windows process isolation (MXC)."
              : "Commands now run as the sandbox account.",
      };
    } catch {
      notice = { kind: "error", text: "The setting could not be saved." };
    } finally {
      busy = false;
    }
  }

  // RU-05 — the MXC measurement, in the probe's own observation names.
  const MXC_OBSERVATIONS: Record<string, string> = {
    relay: "Raiker reads the command's own output",
    workspace_write: "Writes in the disposable copy",
    escape_write: "No writes outside the copy",
    explicit_allow_below_denied_root: "No writes through an app-package grant",
    protected_git: "Git internals stay closed",
    protected_raiker: "Raiker's own data stays closed",
    masked_read: "Your private files stay unreadable",
    egress: "No internet",
    loopback: "No services on this PC",
    own_loopback: "Its own local server works",
    descendant_reaped: "Leftover processes are stopped",
  };
  let measuring = $state(false);

  async function measureMxc() {
    measuring = true;
    notice = null;
    try {
      view = await api.probeCommandSandboxMxc();
    } catch (error) {
      notice = { kind: "error", text: error instanceof ApiError ? error.message : "The check could not run." };
    } finally {
      measuring = false;
    }
  }

  // Reasons the runner gives, in words the owner can act on.
  const REFUSED: Record<string, string> = {
    native_sandbox_wsl_rootfs_invalid: "That file is not a .tar or .tar.gz root filesystem.",
    native_sandbox_wsl_runner_missing: "This install does not include the Linux runner WSL2 needs.",
    native_sandbox_wsl_unavailable: "WSL is not available on this PC. Install it with `wsl --install`, restart, and try again.",
    native_sandbox_wsl_import_failed: "WSL could not import that file. Check it is a Linux root filesystem.",
    native_sandbox_wsl_bubblewrap_missing: "Bubblewrap could not be installed in the distribution (it needs the internet once).",
    native_sandbox_wsl_setup_timed_out: "Setup took longer than 15 minutes and was stopped.",
  };

  let rootfs = $state("");

  async function setUp() {
    busy = true;
    notice = { kind: "ok", text: "Setting up WSL2. This can take a few minutes…" };
    try {
      view = await api.setupCommandSandboxWsl(rootfs.trim());
      notice = { kind: "ok", text: view.wsl_configured ? "WSL2 is set up." : "Setup finished, but WSL2 is not ready yet." };
    } catch (e) {
      const reason = e instanceof ApiError ? (e.reasonCode ?? "") : "";
      notice = { kind: "error", text: REFUSED[reason] ?? `WSL2 could not be set up (${reason || "unknown error"}).` };
    } finally {
      busy = false;
    }
  }

  async function remove() {
    const confirmed = await askConfirm({
      title: "Remove WSL2?",
      body: "This deletes Raiker's WSL distribution and every task copy inside it, including changes not yet applied. Commands go back to the sandbox account.",
      confirmLabel: "Remove WSL2",
      danger: true,
    });
    if (!confirmed) return;
    busy = true;
    notice = null;
    try {
      view = await api.removeCommandSandboxWsl();
      notice = { kind: "ok", text: "WSL2 removed. Commands run as the sandbox account." };
    } catch {
      notice = { kind: "error", text: "WSL2 could not be removed." };
    } finally {
      busy = false;
    }
  }

  onMount(() => void load());
</script>

{#if view && !view.applies && view.native_ready === false}
  <!-- RU-04 — Linux without Bubblewrap: name the one package that fixes it. -->
  <section class="settings-card" aria-label="Command sandbox">
    <div class="card-heading"><h3>Command sandbox</h3></div>
    <p class="notice notice-error">
      Bubblewrap is not installed, so sandboxed commands are refused on this machine.
    </p>
    {#if view.native_install_command}
      <p>Install it, then reload this page:</p>
      <pre class="mono"><code>{view.native_install_command}</code></pre>
    {:else}
      <p>Install the <code class="mono">bubblewrap</code> package with your distribution's package manager, then reload this page.</p>
    {/if}
  </section>
{:else if view && !view.applies && view.native_ready === true}
  <section class="settings-card" aria-label="Command sandbox">
    <div class="card-heading"><h3>Command sandbox</h3></div>
    <p class="notice notice-ok">Bubblewrap is installed; sandboxed commands run in it.</p>
  </section>
{/if}
{#if view?.applies}
  <section class="settings-card" aria-label="Command sandbox">
    <div class="card-heading"><h3>Command sandbox</h3></div>
    <p>Where sandboxed commands run on this PC. Hooks, connected tools and plugins always use the sandbox account.</p>
    <fieldset disabled={busy}>
      <legend class="sr-only">Command sandbox</legend>
      <label class="option">
        <input
          type="radio"
          name="command-sandbox"
          value="account"
          checked={view.windows_backend === "account"}
          onchange={() => void choose("account")}
        />
        <span><strong>Sandbox account</strong> — Windows toolchains (Python, Node, Git for Windows)</span>
      </label>
      <label class="option">
        <input
          type="radio"
          name="command-sandbox"
          value="wsl"
          checked={view.windows_backend === "wsl"}
          onchange={() => void choose("wsl")}
        />
        <span><strong>WSL2</strong> — Linux toolchains, in Raiker's own distribution. No downloads, no terminals.</span>
      </label>
      <label class="option">
        <input
          type="radio"
          name="command-sandbox"
          value="mxc"
          checked={view.windows_backend === "mxc"}
          disabled={view.mxc?.available !== true}
          onchange={() => void choose("mxc")}
        />
        <span>
          <strong>Windows process isolation (MXC)</strong> — Windows toolchains in Microsoft's container. No downloads, no
          terminals.{view.mxc?.available !== true ? " Available once Check this PC passes." : ""}
        </span>
      </label>
    </fieldset>
    <div class="mxc" data-testid="mxc-probe">
      <h4>Windows process isolation (MXC)</h4>
      <p>
        Microsoft's built-in container for Windows 11 24H2 and later. Raiker measures it with its own checks before it
        can be used; Raiker's build sends Microsoft none of MXC's diagnostic data.
      </p>
      {#if view.mxc}
        <p class="notice {view.mxc.available ? 'notice-ok' : 'notice-danger'}" role="status">
          {view.mxc.available
            ? view.windows_backend === "mxc"
              ? "Every check passed on this PC. Commands run in it."
              : "Every check passed on this PC. Choose it above to run commands in it."
            : "Not every check passed on this PC, so Raiker will not use it."}
        </p>
        <ul class="checks">
          {#each Object.entries(view.mxc.observations) as [name, result] (name)}
            <li class:failed={result !== "enforced"}>
              {MXC_OBSERVATIONS[name] ?? name} — {result === "enforced" ? "passed" : result === "unenforced" ? "failed" : "could not tell"}
            </li>
          {/each}
        </ul>
      {:else}
        <p class="quiet">Not checked on this PC yet.</p>
      {/if}
      <button class="btn btn-soft btn-sm" type="button" disabled={busy || measuring} onclick={() => void measureMxc()}>
        {measuring ? "Checking…" : view.mxc ? "Check again" : "Check this PC"}
      </button>
    </div>
    {#if view.wsl_configured}
      <p class="notice notice-ok">WSL2 is set up.</p>
      <button class="btn btn-ghost btn-sm" type="button" disabled={busy} onclick={() => void remove()}>Remove WSL2…</button>
    {:else}
      <p class="notice {view.windows_backend === 'wsl' ? 'notice-danger' : ''}" role="status">
        WSL2 is not set up{view.windows_backend === "wsl" ? ", so commands will be refused until it is" : ""}:
        {view.wsl_missing.map((name) => MISSING[name] ?? name).join("; ")}.
      </p>
      {#if view.wsl_setup_command}
        <form class="setup" onsubmit={(event) => { event.preventDefault(); void setUp(); }}>
          <label>
            <span>
              Linux root filesystem (.tar or .tar.gz), for example the Ubuntu base image from
              cdimage.ubuntu.com/ubuntu-base. Raiker imports it as its own distribution; your existing
              WSL distributions are not touched.
            </span>
            <input type="text" bind:value={rootfs} placeholder="C:\Users\you\Downloads\ubuntu-base-24.04-base-amd64.tar.gz" disabled={busy} required />
          </label>
          <button class="btn btn-primary btn-sm" type="submit" disabled={busy || !rootfs.trim()}>Set up WSL2</button>
          <small>No administrator rights needed. Setup installs Bubblewrap inside the distribution, which needs the internet once.</small>
        </form>
      {:else}
        <p>This install does not include the Linux runner WSL2 needs.</p>
      {/if}
    {/if}
    {#if notice}<p class="notice {notice.kind === 'ok' ? 'notice-ok' : 'notice-danger'}" role="status">{notice.text}</p>{/if}
  </section>
{/if}

<style>
  fieldset { border: 0; padding: 0; margin: 0; display: grid; gap: var(--space-2); }
  .option { display: flex; align-items: center; gap: var(--space-2); }
  .setup { display: grid; gap: var(--space-2); }
  .mxc { display: grid; gap: var(--space-2); border-top: 1px solid var(--border); padding-top: var(--space-3); }
  .mxc h4 { margin: 0; font-size: var(--text-sm); }
  .checks { margin: 0; padding-left: var(--space-4); display: grid; gap: var(--space-1); font-size: var(--text-sm); }
  .checks .failed { color: var(--danger); }
  .mxc .btn { justify-self: start; }
  .setup input { width: 100%; font-family: var(--font-mono); font-size: var(--text-xs); }
</style>
