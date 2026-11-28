<script lang="ts">
  import { failure } from "../errorCopy";
  import { RUNTIME_HEALTH_CHANGED } from "../observeAttention";
  import { onMount } from "svelte";
  import Badge from "../components/Badge.svelte";
  import Icon from "../components/Icon.svelte";
  import PageState from "../components/PageState.svelte";
  import { api } from "../api";
  import type {
    CheckpointCaptureHealth,
    Diagnostics,
    MemoryIntegrity,
    SecurityHealth,
  } from "../apiTypes";
  import type { RecoveryRowView, SetupSystemReadiness } from "../generated/apiContract";
  import { humanize, relativeTime } from "../format";
  import { healthFacts, type HealthFact } from "../healthFacts";

  let diag = $state<Diagnostics | null>(null);
  let loadError = $state<string | null>(null);
  // Redacted self-monitoring transitions (Task 5). A failed read degrades to
  // its own in-card message; it never hides the rest of the diagnostics.
  let health = $state<SecurityHealth[] | null>(null);
  let healthError = $state<string | null>(null);
  // MEM-09 — the memory integrity report. It has existed since the memory audit
  // and nothing displayed it, so a divergence between a table and its index was
  // invisible: search simply stopped finding things. Read-only, owner-started.
  let integrity = $state<MemoryIntegrity | null>(null);
  let integrityError = $state<string | null>(null);
  let integrityBusy = $state(false);
  let integrityNotice = $state<string | null>(null);

  // Only the findings worth acting on. A report that lists ten zeroes hides the
  // one number that is not zero.
  const integrityFindings = $derived.by(() => {
    if (integrity === null) return [];
    const damaged = integrity.damaged_text_indexes?.length ?? 0;
    const labels: Array<[keyof MemoryIntegrity, string]> = [
      ["stale_fts_count", "Memory search index"],
      ["stale_conversation_index_count", "Conversation search index"],
      ["stale_projection_count", "Memory projections"],
      ["stale_graph_edge_count", "Knowledge graph edges"],
      ["missing_markdown_count", "Missing memory files"],
      ["orphaned_markdown_count", "Orphaned memory files"],
      ["checksum_mismatch_count", "Checksum mismatches"],
      ["failed_purge_location_count", "Unfinished purges"],
      ["project_path_inconsistency_count", "Project paths"],
      ["index_engine_mismatch_count", "Index engine"],
      ["damaged_vector_count", "Damaged vectors"],
    ];
    return labels
      .map(([key, label]) => ({ key, label, count: Number(integrity?.[key] ?? 0) }))
      .filter((finding) => finding.count > 0)
      .concat(damaged > 0 ? [{ key: "damaged_text_indexes" as keyof MemoryIntegrity, label: "Damaged search indexes", count: damaged }] : []);
  });

  async function loadIntegrity() {
    integrityError = null;
    try {
      integrity = await api.memoryIntegrity();
    } catch (e) {
      integrity = null;
      integrityError = failure("The integrity check could not be read", "Nothing was changed.", "Run the check again.", e);
    }
  }

  async function rebuildConversationIndex() {
    integrityBusy = true;
    integrityNotice = null;
    try {
      const result = await api.rebuildConversationIndex();
      integrityNotice = `Rebuilt — ${result.indexed_rows} rows indexed.`;
      await loadIntegrity();
    } catch (e) {
      integrityNotice = failure("The index was not rebuilt", "The existing index is unchanged.", "Try again.", e);
    } finally {
      integrityBusy = false;
    }
  }

  /** DEC-24 step 6 — the indexes SQLite itself reports as damaged, by name. */
  const TEXT_INDEX_LABELS: Record<string, string> = {
    approved_memory_fts: "Memory search",
    conversation_fts: "Conversation search",
    managed_file_chunk_fts: "File search",
  };
  const damagedIndexes = $derived(
    (integrity?.damaged_text_indexes ?? []).map((table) => TEXT_INDEX_LABELS[table] ?? table),
  );

  async function rebuildTextIndexes() {
    integrityBusy = true;
    integrityNotice = null;
    try {
      const result = await api.rebuildTextIndexes();
      const rows = Object.values(result.indexed_rows).reduce((sum, count) => sum + count, 0);
      integrityNotice =
        result.damaged_text_indexes.length === 0
          ? `Rebuilt — ${rows} rows indexed, and every search index passes its check.`
          : `Rebuilt, but ${result.damaged_text_indexes.length} still fails its check.`;
      await loadIntegrity();
      announceRepaired();
    } catch (e) {
      integrityNotice = failure("The index was not rebuilt", "The existing index is unchanged.", "Try again.", e);
    } finally {
      integrityBusy = false;
    }
  }

  /**
   * BUG-322 — Observability's attention list sits above this view and reads
   * the same records, so a repair here announces itself and the list re-reads
   * rather than keep naming an index that has just been rebuilt.
   */
  function announceRepaired() {
    window.dispatchEvent(new Event(RUNTIME_HEALTH_CHANGED));
  }

  /** DEC-24 step 6 — vectors that cannot be read, removed so they are indexed again. */
  async function removeDamagedVectors() {
    integrityBusy = true;
    integrityNotice = null;
    try {
      const result = await api.removeDamagedVectors();
      integrityNotice =
        result.removed === 0
          ? "No damaged vectors were found."
          : `Removed ${result.removed} damaged vector${result.removed === 1 ? "" : "s"}. Those memories are waiting to be indexed again — Settings → Memory engine indexes them with the embedding model you chose.`;
      await loadIntegrity();
      announceRepaired();
    } catch (e) {
      integrityNotice = failure("The damaged vectors were not removed", "Recall skips them until they are.", "Try again.", e);
    } finally {
      integrityBusy = false;
    }
  }

  async function load() {
    loadError = null;
    try {
      diag = await api.diagnostics();
    } catch (e) {
      diag = null;
      loadError = failure("Diagnostics could not be read", "Nothing was changed.", "Reload the page.", e);
    }
    healthError = null;
    try {
      health = await api.securityHealth();
    } catch (e) {
      health = null;
      healthError = failure("Health could not be read", "Nothing was changed.", "Reload the page.", e);
    }

    await loadIntegrity();
  }

  function healthBadge(state: string): "blocked" | "implemented" | "idle" {
    if (state === "alerting") return "blocked";
    if (state === "recovered") return "implemented";
    return "idle";
  }

  /**
   * Only the readiness checks that failed.
   *
   * The tick list of passing checks, the runtime counts, the configuration gaps
   * and the capability chips all left this view: Observability -> Overview reads
   * the *same* `diagnostics` object and already states each of them as a tile,
   * with a link to where the owner acts. What Overview cannot fit is a failed
   * check's reason code and remediation, so that is what stays here.
   */
  const failedReadiness = $derived.by(() => {
    if (diag === null) return [];
    return Object.entries(diag.readiness)
      .filter((entry): entry is [string, CheckpointCaptureHealth] =>
        typeof entry[1] === "object" && entry[1] !== null && "reason_code" in entry[1],
      )
      .map(([key, detail]) => ({ key, detail }))
      .filter((check) => !check.detail.ok);
  });

  // Humanize readiness-check keys into readable labels.
  function readinessLabel(key: string): string {
    const map: Record<string, string> = {
      vault_configured: "Vault configured",
      egress_allowlist_configured: "Egress allowlist configured",
      owner_token_configured: "Owner token configured",
      model_profiles_configured: "Model profiles configured",
      production_ready_local_single_user_runtime: "Production-ready (local)",
    };
    return map[key] ?? humanize(key);
  }

  /**
   * DEC-24 step 3 — what happens if Raiker stops in the middle of each kind of
   * work. The same rows the code is tested against; read once, beside the
   * health it explains. A failed read says so rather than hiding the card.
   */
  let recovery = $state<RecoveryRowView[] | null>(null);
  let recoveryError = $state(false);
  async function loadRecovery() {
    try {
      const answer = await api.recoveryMatrix();
      if (!answer || !Array.isArray(answer.rows)) throw new Error("unexpected_shape");
      recovery = answer.rows;
      recoveryError = false;
    } catch {
      recoveryError = true;
    }
  }

  /**
   * RU-08 — this machine's readiness, the same local checks first run and
   * `raiker doctor` read, each with the fix beside it. Measured on the host;
   * nothing leaves the machine. Problems first, so a fix is never below a tick.
   */
  let machine = $state<SetupSystemReadiness | null>(null);
  let machineError = $state(false);
  const STATE_ORDER: Record<string, number> = { fail: 0, warn: 1, info: 2, pass: 3 };
  const machineChecks = $derived(
    [...(machine?.checks ?? [])].sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]),
  );
  const passedCount = $derived(machineChecks.filter((c) => c.state === "pass").length);
  async function loadMachine() {
    try {
      const answer = await api.setupSystem();
      if (!answer || !Array.isArray(answer.checks)) throw new Error("unexpected_shape");
      machine = answer;
      machineError = false;
    } catch {
      machine = null;
      machineError = true;
    }
  }
  function machineBadge(state: string): "blocked" | "approval-required" | "implemented" | "idle" {
    if (state === "fail") return "blocked";
    if (state === "warn") return "approval-required";
    if (state === "pass") return "implemented";
    return "idle";
  }
  const MACHINE_LABEL: Record<string, string> = { fail: "needs a fix", warn: "check", info: "info", pass: "ok", ok: "ok", unknown: "not read" };

  /** RU-08 — what first run sets up, each with the page that fixes it. */
  let facts = $state<HealthFact[] | null>(null);
  async function loadFacts() {
    const read = <T,>(p: Promise<T>) => p.then((v) => v, () => null);
    const [models, system, sandbox, backups, memory, voice, update, host] = await Promise.all([
      read(api.models()),
      read(api.setupSystem()),
      read(api.commandSandbox()),
      read(api.backups()),
      read(api.memorySettings()),
      read(api.voiceStatus()),
      read(api.hostUpdate()),
      read(api.host()),
    ]);
    facts = healthFacts({ models, system, sandbox, backups, memory, voice, update, host });
  }
  /** Mandatory machine requirements not met plus first-run facts that fail. */
  const toFix = $derived((machine?.blocking.length ?? 0) + (facts ?? []).filter((f) => f.state === "fail").length);
  const FACT_ORDER: Record<string, number> = { fail: 0, warn: 1, unknown: 2, info: 3, ok: 4 };
  const sortedFacts = $derived([...(facts ?? [])].sort((a, b) => FACT_ORDER[a.state] - FACT_ORDER[b.state]));
  function factBadge(state: string): "blocked" | "approval-required" | "implemented" | "idle" {
    return machineBadge(state === "ok" ? "pass" : state === "unknown" ? "info" : state);
  }

  onMount(load);
  onMount(loadRecovery);
  onMount(loadMachine);
  onMount(loadFacts);
</script>

<div class="head-row">
  <button type="button" class="btn btn-ghost btn-sm" onclick={() => { void load(); void loadMachine(); void loadFacts(); }} aria-label="Refresh health">
    <Icon name="refresh" size="sm" />
    Refresh
  </button>
</div>

{#if loadError}
  <PageState state="error" title="Couldn't read Raiker's health" detail={loadError} />
{:else if diag === null}
  <PageState state="loading" title="Reading Raiker's health…" />
{:else}
  <div class="grid">
    <section class="card machine-card" aria-labelledby="diag-machine-h" data-testid="machine-readiness">
      <div class="machine-head">
        <h2 id="diag-machine-h">This machine</h2>
        {#if machine !== null && facts !== null}
          <Badge
            variant={toFix === 0 ? "implemented" : "blocked"}
            label={toFix === 0 ? "Ready" : `${toFix} to fix`}
          />
        {/if}
      </div>
      <p class="sub">
        What first run sets up, and the checks it makes — measured here, sent nowhere. The machine
        checks also print with <code class="mono">raiker doctor</code>.
      </p>
      <div class="machine-cols">
        <div class="machine-col">
          <h3 class="machine-sub">Set up by first run</h3>
          {#if facts === null}
            <p class="sub" role="status">Reading what first run set up…</p>
          {:else}
            <ul class="machine-list" data-testid="health-facts">
              {#each sortedFacts as fact (fact.id)}
                <li>
                  <Badge variant={factBadge(fact.state)} label={MACHINE_LABEL[fact.state]} />
                  <div class="machine-check">
                    <span class="machine-label">{fact.label}</span>
                    <span class="machine-detail">{fact.detail}</span>
                  </div>
                  {#if fact.state !== "ok"}
                    <a class="btn btn-ghost btn-sm machine-link" href={fact.href}>Open {fact.linkLabel}</a>
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
        </div>
        <div class="machine-col">
          <h3 class="machine-sub">Machine checks</h3>
          {#if machineError}
            <p class="sub" role="status">This machine's checks could not be read. Press Refresh.</p>
          {:else if machine === null}
            <p class="sub" role="status">Checking this machine…</p>
          {:else}
            <p class="sub">
              {machine.ready
                ? "Every mandatory requirement is met."
                : `Not ready: ${machine.blocking.length} mandatory requirement${machine.blocking.length === 1 ? " is" : "s are"} not met.`}
            </p>
            <ul class="machine-list">
              {#each machineChecks.filter((c) => c.state !== "pass") as check (check.id)}
                <li>
                  <Badge variant={machineBadge(check.state)} label={MACHINE_LABEL[check.state]} />
                  <div class="machine-check">
                    <span class="machine-label">{check.label}</span>
                    <span class="machine-detail">{check.detail}</span>
                    {#if check.remedy}<span class="machine-fix">{check.remedy}</span>{/if}
                  </div>
                </li>
              {/each}
            </ul>
            {#if machineChecks.some((c) => c.state === "pass")}
              <details class="machine-passing">
                <summary>{passedCount === 1 ? "1 check passes" : `${passedCount} checks pass`}</summary>
                <ul class="machine-list">
                  {#each machineChecks.filter((c) => c.state === "pass") as check (check.id)}
                    <li>
                      <Badge variant="implemented" label="ok" />
                      <div class="machine-check">
                        <span class="machine-label">{check.label}</span>
                        <span class="machine-detail">{check.detail}</span>
                      </div>
                    </li>
                  {/each}
                </ul>
              </details>
            {/if}
          {/if}
        </div>
      </div>
    </section>

    <section class="card" aria-labelledby="diag-monitor-h">
      <h2 id="diag-monitor-h">Self-monitoring</h2>
      <p class="sub">Redacted health transitions recorded by Raiker's own monitors.</p>
      {#if healthError}
        <p class="error" role="alert">{healthError}</p>
      {:else if health === null}
        <p class="sub" role="status">Reading self-monitoring…</p>
      {:else if health.length === 0}
        <p class="sub">No health transitions recorded.</p>
      {:else}
        <ul class="monitor">
          {#each health as entry (`${entry.source}:${entry.subject_id}:${entry.code}`)}
            <li>
              <Badge variant={healthBadge(entry.state)} label={entry.state} />
              <span class="monitor-code">{humanize(entry.code)}</span>
              <span class="monitor-when" title={entry.updated_at}>{relativeTime(entry.updated_at)}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="card" aria-labelledby="diag-memory-h">
      <h2 id="diag-memory-h">Memory integrity</h2>
      <p class="sub">
        Every index and projection the memory store depends on, compared against the table that owns
        the content.
      </p>
      {#if integrityError}
        <p class="error" role="alert">{integrityError}</p>
      {:else if integrity === null}
        <p class="sub" role="status">Checking memory integrity…</p>
      {:else}
        <p class="big-status">
          <Badge
            variant={integrity.clean ? "implemented" : "approval-required"}
            label={integrity.clean ? "clean" : `${integrityFindings.length} to repair`}
          />
        </p>
        {#if damagedIndexes.length > 0}
          <!-- DEC-24 step 6 — a rebuildable degraded state, said as one. The
               index is damaged, not the data: every row it held is recomputed
               from the table that owns the text. -->
          <p class="notice notice-warn" role="status" data-testid="damaged-text-indexes">
            {damagedIndexes.join(", ")} {damagedIndexes.length === 1 ? "index is" : "indexes are"} damaged,
            so searching {damagedIndexes.length === 1 ? "it" : "them"} fails. Your conversations, memories
            and files are not affected — a rebuild recomputes the index from them.
          </p>
        {/if}
        {#if (integrity.damaged_vector_count ?? 0) > 0}
          <p class="notice notice-warn" role="status" data-testid="damaged-vectors">
            {integrity.damaged_vector_count} stored vector{integrity.damaged_vector_count === 1 ? "" : "s"} could
            not be read, so the memories behind {integrity.damaged_vector_count === 1 ? "it are" : "them are"} not
            found by meaning. The memories are not affected; removing the damaged vectors lets them be indexed again.
          </p>
        {/if}
        {#if integrityFindings.length > 0}
          <dl class="kv">
            {#each integrityFindings as finding (finding.key)}
              <div><dt>{finding.label}</dt><dd>{finding.count}</dd></div>
            {/each}
          </dl>
        {/if}
        <div class="card-actions">
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => void loadIntegrity()}>
            Rescan
          </button>
          {#if damagedIndexes.length > 0}
            <button
              type="button"
              class="btn btn-primary btn-sm"
              disabled={integrityBusy}
              onclick={() => void rebuildTextIndexes()}
            >
              Rebuild search indexes
            </button>
          {/if}
          {#if (integrity.damaged_vector_count ?? 0) > 0}
            <button
              type="button"
              class="btn btn-primary btn-sm"
              disabled={integrityBusy}
              onclick={() => void removeDamagedVectors()}
            >
              Remove damaged vectors
            </button>
          {/if}
          {#if damagedIndexes.length === 0 && integrity.stale_conversation_index_count > 0}
            <!-- MEM-09 — the stated repair, offered where the drift is reported.
                 The index is a projection of the turns, so a rebuild recomputes
                 every row and can lose nothing. -->
            <button
              type="button"
              class="btn btn-primary btn-sm"
              disabled={integrityBusy}
              onclick={() => void rebuildConversationIndex()}
            >
              Rebuild conversation index
            </button>
          {/if}
        </div>
        {#if integrityNotice}<p class="sub" role="status">{integrityNotice}</p>{/if}
      {/if}
    </section>

    <!--
      GCR-45 — which file the built-in model registry came from, independent of
      the working directory the host was launched from; the page states which
      of the two answers this host got.
    -->
    <section class="card" aria-labelledby="diag-profile-source-h">
      <h2 id="diag-profile-source-h">Built-in model profiles</h2>
      <p class="sub">
        {#if diag.model_profile_source.kind === "override"}
          Read from the directory <code class="mono">RAIKER_CONFIG_DIR</code> names, not the
          copy that ships with Raiker.
        {:else if diag.model_profile_source.kind === "packaged"}
          The registry that ships with Raiker. Set <code class="mono">RAIKER_CONFIG_DIR</code>
          to a directory holding <code class="mono">model-profiles.json</code> to override it.
        {:else}
          A path this process was given directly.
        {/if}
      </p>
      <ul class="monitor">
        <li>
          <Badge
            variant={diag.model_profile_source.kind === "packaged"
              ? "implemented"
              : "approval-required"}
            label={diag.model_profile_source.kind === "packaged" ? "packaged" : "override"}
          />
          <span class="mono">{diag.model_profile_source.location}</span>
        </li>
      </ul>
    </section>

    <!--
      GCR-38 — the host tick's four background passes. Each was wrapped in
      `with suppress(Exception)`: isolated from the others, which is right, and
      silent, which is not. A pass could throw every fifteen seconds for days
      while this page reported a healthy runtime, because nothing counted it and
      no surface could show it. Failing passes come first, and a pass that is
      fine is one line — the failure is what needs the words.
    -->
    <section class="card" aria-labelledby="diag-workers-h">
      <h2 id="diag-workers-h">Background passes</h2>
      <p class="sub">
        The background work the host runs on its own, from the fifteen-second host tick to the
        watcher that keeps attached folders indexed. A pass is isolated from the others, so one
        failing pass never stops the rest — and is recorded here rather than swallowed.
      </p>
      {#if diag.background_workers.length === 0}
        <p class="sub">No pass has run yet on this host.</p>
      {:else}
        <ul class="monitor">
          {#each diag.background_workers as worker (worker.pass_name)}
            <li>
              <!-- DEC-24 step 1 — a pass that has stopped reporting is not
                   well; it says so instead of keeping its last "ok". -->
              <Badge
                variant={worker.healthy ? "implemented" : "approval-required"}
                label={worker.state === "stale"
                  ? "not running"
                  : worker.healthy
                    ? "ok"
                    : `${worker.consecutive_failures} in a row`}
              />
              <span class="monitor-code">{humanize(worker.pass_name)}</span>
              {#if !worker.healthy && worker.last_error_class}
                <span class="mono">{worker.last_error_class}</span>
              {/if}
              <span
                class="monitor-when"
                title={worker.last_success_at ?? worker.updated_at}
              >
                {worker.state === "stale"
                  ? `nothing recorded since ${relativeTime(worker.updated_at)}`
                  : worker.last_success_at
                    ? `succeeded ${relativeTime(worker.last_success_at)}`
                    : "never succeeded"}
              </span>
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="card recovery" aria-labelledby="diag-recovery-h" data-testid="recovery-matrix">
      <h2 id="diag-recovery-h">If Raiker stops in the middle</h2>
      <p class="sub">
        What each kind of work does after a restart, and what is left to you. Work whose result is
        not known is never run again on its own.
      </p>
      {#if recoveryError}
        <p class="sub">The recovery rules could not be read.</p>
      {:else if recovery === null}
        <p class="sub">Reading…</p>
      {:else}
        {#each recovery as row (row.subsystem)}
          <details>
            <summary>{row.label}</summary>
            <dl class="recovery-terms">
              <dt>Kept in</dt><dd>{row.source_of_truth}</dd>
              <dt>Taken by</dt><dd>{row.claim}</dd>
              <dt>After a restart</dt><dd>{row.after_restart}</dd>
              <dt>Result not known</dt><dd>{row.uncertain_effects}</dd>
              <dt>Cleaned up</dt><dd>{row.cleanup}</dd>
              <dt>What you do</dt><dd>{row.owner_action}</dd>
            </dl>
          </details>
        {/each}
      {/if}
    </section>

    <!--
      Only the readiness checks that FAILED, and only because a failure carries a
      remediation the tiles above cannot fit. The passing ones were a tick list
      restating "Runtime: Ready", which the tile at the top of this page already
      says; a check that is fine needs no words at all.
    -->
    {#each failedReadiness as check (check.key)}
      <section class="card readiness-failed" aria-labelledby={`diag-readiness-${check.key}`}>
        <h2 id={`diag-readiness-${check.key}`}>
          <Icon name="warning" size="sm" /> {readinessLabel(check.key)}
        </h2>
        <p>Change capture failed — writes may not be reversible.</p>
        <p class="mono">{humanize(check.detail.reason_code)}</p>
        {#if check.detail.remediation}<p>{check.detail.remediation}</p>{/if}
        <p class="sub">Checked {relativeTime(check.detail.checked_at)}</p>
      </section>
    {/each}
  </div>
{/if}

<style>
  @media (max-width: 720px) {
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr));
    gap: var(--space-4);
    align-items: start;
  }
  .big-status {
    margin: 0 0 var(--space-3);
  }
  .readiness-failed {
    border-color: var(--danger-border, var(--border));
    background: var(--danger-soft, transparent);
  }
  .kv {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
    gap: 0.4rem 1rem;
    margin: 0 0 var(--space-3);
  }
  .kv dt {
    font-size: var(--text-2xs);
    font-weight: 650;
    color: var(--text-3);
  }
  .kv dd {
    margin: 0.05rem 0 0;
    font-size: var(--text-md);
  }
  .sub {
    color: var(--text-3);
    font-size: var(--text-sm);
  }
  .monitor {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    font-size: var(--text-sm);
  }
  .monitor li {
    display: flex;
    align-items: baseline;
    gap: 0.55rem;
  }
  .monitor-code {
    color: var(--text-1);
    flex: 1;
  }
  .monitor-when {
    color: var(--text-3);
    font-size: var(--text-xs);
    white-space: nowrap;
  }
  .machine-card { grid-column: 1 / -1; }
  .machine-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
  .machine-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(22rem, 1fr)); gap: var(--space-4) var(--space-6); margin-top: var(--space-3); }
  .machine-sub { font-size: var(--text-xs); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-3); margin: 0 0 0.5rem; }
  .machine-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .machine-list li {
    display: grid;
    grid-template-columns: 6.5rem 1fr auto;
    align-items: start;
    gap: 0.75rem;
    padding: 0.55rem 0;
    border-top: 1px solid var(--border);
  }
  .machine-list li:first-child { border-top: 0; }
  .machine-list li > :global(:first-child) { justify-self: start; }
  .machine-check { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
  .machine-label { color: var(--text-1); font-size: var(--text-sm); font-weight: 500; }
  .machine-detail { color: var(--text-2); font-size: var(--text-xs); overflow-wrap: anywhere; }
  .machine-fix { color: var(--text-2); font-size: var(--text-xs); }
  .machine-link { white-space: nowrap; align-self: center; }
  .machine-passing { margin-top: 0.4rem; }
  .machine-passing summary { cursor: pointer; font-size: var(--text-sm); color: var(--text-2); padding: 0.3rem 0; }
  .recovery details { border-top: 1px solid var(--border); padding: 0.4rem 0; }
  .recovery summary { cursor: pointer; font-weight: 600; font-size: var(--text-sm); }
  .recovery summary:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
  .recovery-terms { display: grid; grid-template-columns: minmax(7rem, auto) 1fr; gap: 0.25rem 0.75rem; margin: 0.4rem 0 0; font-size: var(--text-sm); }
  .recovery-terms dt { color: var(--text-3); }
  .recovery-terms dd { margin: 0; overflow-wrap: anywhere; }
  @media (max-width: 480px) { .recovery-terms { grid-template-columns: 1fr; } .recovery-terms dd { margin-bottom: 0.3rem; } }
  .card-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
