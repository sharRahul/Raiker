<script lang="ts">
  import type { ModelDecision, ModelProfile } from "../apiTypes";
  import { profileLabel } from "../format";
  import { modelName, profileModelName } from "../modelPresentation";
  import {
    isChoosableModel,
    openModelSetup,
    readinessForProfile,
  } from "../modelReadiness.svelte";
  import ProviderLogo from "./ProviderLogo.svelte";
  import Icon from "./Icon.svelte";
  import { catalogueChoices, searchCatalogue, searchSummary } from "../modelCatalogue";

  let {
    profiles,
    selectedProfile = null,
    value = $bindable(""),
    profileId = $bindable(""),
    model = $bindable(""),
    disabled = false,
    onchosen,
    onreset,
    onpicked,
    open = $bindable(false),
    efforts = [],
    effort = $bindable(""),
    decision = null,
    catalogues = {},
  }: {
    profiles: ModelProfile[];
    /**
     * What each provider last published, keyed by profile.
     *
     * `profiles` above is the quick list: what the menu offers at rest, which
     * stays short because a list nobody can scroll is not a choice. This is
     * what search may *reach*, which is the distinction the plan draws —
     * curation orders the quick list, it does not decide what exists.
     */
    catalogues?: Record<string, string[]>;
    selectedProfile?: ModelProfile | null;
    value?: string;
    profileId?: string;
    model?: string;
    disabled?: boolean;
    /**
     * A deliberate pick, so the surface can remember it. Not fired for the
     * programmatic pre-selection a surface performs on mount, and not fired
     * when the owner returns to the global default — that is the absence of a
     * preference, not a new one.
     */
    onchosen?: (profileId: string, model: string) => void;
    /**
     * UX-MODEL-03 — the owner went back to the default, so the surface forgets
     * its own remembered model. Fired by **Reset to default** and by picking
     * the default row while another model is in use.
     */
    onreset?: () => void;
    /** Every explicit choice, the Default row and the row already shown included. */
    onpicked?: () => void;
    /**
     * B19 — bindable so `/model` in the composer can open the same menu the
     * trigger opens. The slash command is a shortcut to this control, not a
     * second way of choosing a model.
     */
    open?: boolean;
    /**
     * The effort values *this* model publishes. Empty for a model that does not
     * take one, and the Effort section is then absent rather than disabled —
     * offering a thinking budget to a model that has none is a promise the
     * request cannot keep.
     */
    efforts?: readonly string[];
    /**
     * The chosen effort, or "" for "send none". Thinking off and effort "" are
     * the same wire fact, so they are the same piece of state.
     */
    effort?: string;
    /**
     * The authoritative decision for this surface, when the view has
     * read one.
     *
     * The picker's own `profiles` list answers "what could be chosen". It
     * cannot answer "what is chosen but cannot run" or "what will actually run
     * instead", because those are facts about the fallback sequence and the
     * readiness gate rather than about the catalogue. Without this the menu had
     * one honest option when the selected model went unreachable: drop it,
     * which is indistinguishable from losing the owner's choice.
     */
    decision?: ModelDecision | null;
  } = $props();
  let rootEl: HTMLDivElement | undefined = $state();
  let triggerEl: HTMLButtonElement | undefined = $state();
  let effortOpen = $state(false);
  // The last named effort, kept so switching Thinking off and on again returns
  // the owner to the level they picked instead of silently to the first one.
  let lastEffort = $state("");
  $effect(() => {
    if (effort !== "") lastEffort = effort;
  });
  const thinking = $derived(effort !== "");
  const effortLabel = $derived(
    effort === "" ? "" : effort.charAt(0).toUpperCase() + effort.slice(1),
  );

  function chooseEffort(next: string) {
    effort = next;
  }

  function toggleThinking() {
    // Off means "ask for nothing", which is exactly the empty effort. On restores
    // the owner's last level, or the model's middle value when they have none.
    if (thinking) {
      effort = "";
      return;
    }
    const fallback = efforts.includes(lastEffort)
      ? lastEffort
      : (efforts[Math.floor(efforts.length / 2)] ?? efforts[0] ?? "");
    effort = fallback;
  }
  const sameChoice = (left: ModelProfile, right: ModelProfile) =>
    left.profile_id === right.profile_id && left.model === right.model;
  const choices = $derived(
    selectedProfile === null
      ? profiles
      : [
          selectedProfile,
          ...profiles.filter(
            (profile) => !sameChoice(profile, selectedProfile),
          ),
        ],
  );
  /**
   * The search that reaches past the quick list.
   *
   * Cleared whenever the menu opens: a query left over from the last time is a
   * filter the owner did not type and cannot see the origin of, which is how
   * BUG-263 made a provider look like it served three models.
   */
  let query = $state("");
  $effect(() => {
    if (open) query = "";
  });
  const reachable = $derived(catalogueChoices(choices, catalogues));
  const searching = $derived(query.trim() !== "");
  const found = $derived(searchCatalogue(reachable, query));
  const foundSummary = $derived(searchSummary(reachable, query));
  /** A catalogue row is selectable even though no `ModelProfile` describes it. */
  function selectFound(choice: { profile_id: string; model: string }) {
    value = choice.profile_id;
    profileId = choice.profile_id;
    model = choice.model;
    open = false;
    onpicked?.();
    onchosen?.(choice.profile_id, choice.model);
  }

  const providerGroups = $derived.by(() => {
    const groups = new Map<string, ModelProfile[]>();
    for (const profile of choices) {
      // A provider with nothing choosable is not a choice, so it does not open
      // a group here; setting one up is one action at the end of the menu.
      if (!isChoosableModel(profile)) continue;
      // Each named custom endpoint is its own group: four OpenAI-compatible
      // endpoints are four places a model can run, not one.
      const key = profile.provider === "openai-compatible" ? profile.profile_id : profile.provider;
      groups.set(key, [...(groups.get(key) ?? []), profile]);
    }
    return [...groups].map(([key, profiles]) => ({
      key,
      provider: profiles[0].provider,
      label: profileLabel(profiles[0]),
      profiles,
    }));
  });
  /**
   * The first published-but-unready profile, or null when every provider is
   * usable.
   *
   * A picker offers what can be picked, and setting a provider up is one
   * action rather than one per slot, so unready profiles are not rows.
   */
  const firstUnconfigured = $derived(
    choices.find((profile) => !isChoosableModel(profile)) ?? null,
  );
  /**
   * The selected pair, kept in the menu whether or not it can currently serve.
   *
   * `providerGroups` below lists only what is choosable, which is right for a
   * catalogue and wrong for the owner's own choice: a model that stopped being
   * reachable would simply vanish from the list, and a picker that silently
   * shows a different model than the one you set is the exact symptom the
   * review describes as "selection loss". It stays, with its state and its fix.
   */
  const selectedIsUnavailable = $derived(
    decision !== null &&
      decision.selected.profile_id !== "" &&
      !profiles.some(
        (profile) =>
          profile.profile_id === decision.selected.profile_id &&
          profile.model === decision.selected.model &&
          isChoosableModel(profile),
      ),
  );

  /** The model that will really serve, when it is not the one selected. */
  const displacedBy = $derived(
    decision !== null && decision.effective.reason === "fallback" ? decision.effective : null,
  );

  const activeProfileId = $derived(profileId || value);
  /*
   * FIXED-723 — what this work will run, as the bound pair says it. A model
   * reached by search is not one of the quick list's `profiles`, so the pair
   * is not looked up there: the provider comes from the profile and the model
   * from the binding, and the picker never names the default for it.
   */
  const activeProfile = $derived(
    profiles.find((profile) => profile.profile_id === activeProfileId) ?? null,
  );
  const active = $derived.by(() => {
    if (activeProfileId && model && activeProfile !== null) {
      return { ...activeProfile, model };
    }
    return (
      profiles.find(
        (profile) =>
          profile.profile_id === activeProfileId &&
          (!model || profile.model === model),
      ) ?? selectedProfile
    );
  });
  const label = $derived(active ? profileModelName(active) : "Not selected");

  function select(profile: ModelProfile) {
    const selectsDefault =
      selectedProfile !== null && sameChoice(profile, selectedProfile);
    const wasOverridden = overridden;
    value = selectsDefault ? "" : profile.profile_id;
    profileId = selectsDefault ? "" : profile.profile_id;
    model = selectsDefault ? "" : profile.model;
    open = false;
    onpicked?.();
    if (!selectsDefault) onchosen?.(profile.profile_id, profile.model);
    else if (wasOverridden) onreset?.();
  }

  /**
   * UX-MODEL-03 — the override hierarchy, said once at the top of the menu.
   * *Default model* is the global choice from Models; *This work uses* appears
   * only when this surface is on something else, with the way back beside it.
   */
  const overridden = $derived(
    selectedProfile !== null &&
      active !== null &&
      active !== undefined &&
      !sameChoice(active, selectedProfile),
  );

  function resetToDefault() {
    if (selectedProfile === null) return;
    select(selectedProfile);
  }

  function repair(profile: ModelProfile) {
    openModelSetup(profile, readinessForProfile(profile));
    open = false;
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape") {
      open = false;
      effortOpen = false;
      queueMicrotask(() => triggerEl?.focus());
    }
  }

  function onWindowClick(event: MouseEvent) {
    if (open && rootEl && !rootEl.contains(event.target as Node)) {
      open = false;
      effortOpen = false;
    }
  }
</script>

<svelte:window onclick={onWindowClick} />

<div class="model-picker" bind:this={rootEl}>
  <button
    bind:this={triggerEl}
    type="button"
    class="model-trigger control"
    aria-label={`Model for this turn: ${label}`}
    aria-haspopup="menu"
    aria-expanded={open}
    title="Model for this turn"
    {disabled}
    onclick={() => (open = !open)}
    onkeydown={closeOnEscape}
  >
    <!-- The narrow-composer rule hides the label, the effort chip and the
         chevron, leaving the provider logo as the whole control. With no model
         selected there was no logo either, so the control was an empty circle —
         the same defect the rule's own comment records fixing once, alive again
         in the one state a fresh install is always in. The fallback is never
         `svg:last-child`, so it survives that rule by construction. -->
    {#if active}<ProviderLogo provider={active.provider} />{:else}<Icon name="models" size="sm" />{/if}
    <span>{label}</span>
    {#if effortLabel !== ""}<span class="model-effort">{effortLabel}</span>{/if}
    <Icon name="chevron-down" size="sm" />
  </button>

  {#if open}
    <div
      class="model-menu menu-surface"
      role="menu"
      aria-label="Models"
      tabindex="-1"
      onkeydown={closeOnEscape}
    >
      <!-- The owner's choice, and what will actually answer.
           Two separate facts, and collapsing them is what made persistence look
           broken: a picker that renames itself to the fallback is
           indistinguishable from one that forgot the choice. Shown only when
           they differ or when the selection cannot serve, so the ordinary case
           stays a plain list. -->
      <div class="default-note">
        <p class="default-line">
          <span>Default model</span>
          <strong>{selectedProfile ? profileModelName(selectedProfile) : "None chosen"}</strong>
        </p>
        {#if overridden && active}
          <p class="default-line">
            <span>This work uses</span>
            <strong>{profileModelName(active)}</strong>
            <button type="button" class="reset-default" {disabled} onclick={resetToDefault}>
              Reset to default
            </button>
          </p>
        {/if}
      </div>

      {#if selectedIsUnavailable || displacedBy !== null}
        <div class="decision-note" role="status">
          {#if selectedIsUnavailable}
            <p class="decision-line">
              <strong>{modelName(decision!.selected.model)}</strong>
              <span class="decision-state">Selected · unavailable</span>
            </p>
            {#if decision?.problem}
              <p class="decision-detail">{decision.problem.summary}</p>
              <p class="decision-detail">{decision.problem.remediation}</p>
            {/if}
          {/if}
          {#if displacedBy !== null}
            <p class="decision-detail">
              Using <strong>{modelName(displacedBy.model)}</strong> for now.
            </p>
          {/if}
        </div>
      {/if}

      <!-- "search must still be able to find the full
           provider catalogue". The quick list below is what the owner works
           with; this reaches everything their providers published, so a model
           is no longer invisible for not having been curated. -->
      {#if reachable.length > providerGroups.reduce((total, group) => total + group.profiles.length, 0)}
        <label class="model-search">
          <Icon name="search" size="sm" />
          <span class="sr-only">Search models</span>
          <input
            type="search"
            bind:value={query}
            placeholder="Search all models…"
            aria-label="Search models"
            {disabled}
          />
        </label>
      {/if}

      {#if searching}
        <div class="model-provider-group" role="group" aria-label="Search results">
          {#each found as choice (`${choice.profile_id}::${choice.model}`)}
            <button
              type="button"
              class="model-choice menu-item"
              role="menuitemradio"
              aria-checked={active?.profile_id === choice.profile_id &&
                active?.model === choice.model}
              {disabled}
              onclick={() => selectFound(choice)}
            >
              <ProviderLogo provider={choice.provider} />
              <span>{modelName(choice.model)}</span>
              {#if choice.pinned}<span class="model-pinned">In your list</span>{/if}
            </button>
          {/each}
          <!-- A truncated result set that does not say so reads as a small
               catalogue; an empty one has to say that too, rather than looking
               like a menu that failed to load. -->
          <p class="model-search-summary" role="status">{foundSummary}</p>
        </div>
      {:else}
      {#each providerGroups as group (group.key)}
        <div
          class="model-provider-group"
          role="group"
          aria-label={`${group.label} models`}
        >
          <div class="model-provider-header">
            <ProviderLogo provider={group.provider} />
            <span>{group.label}</span>
          </div>
          {#each group.profiles as profile (`${profile.profile_id}\u0000${profile.model}`)}
            <button
              type="button"
              class="model-choice menu-item"
              role="menuitemradio"
              aria-checked={active?.profile_id === profile.profile_id &&
                active?.model === profile.model}
              {disabled}
              onclick={() => select(profile)}
            >
              <ProviderLogo provider={profile.provider} />
              <!-- Inside the name's cell: the row is a three-column grid
                   (logo, name, check), and a fourth item clipped at the menu edge. -->
              <span class="model-name">{profileModelName(profile)}{#if selectedProfile !== null && sameChoice(profile, selectedProfile)}<span class="model-default-tag">Default</span>{/if}</span>
              {#if active?.profile_id === profile.profile_id && active?.model === profile.model}<Icon
                  name="check"
                  size="sm"
                  label="Selected model"
                />{/if}
            </button>
          {/each}
        </div>
      {/each}
      {/if}

      {#if firstUnconfigured !== null}
        <div class="setup-choice">
          <button
            type="button"
            class="setup-action"
            onclick={() => repair(firstUnconfigured)}
          >
            Set up another model
          </button>
        </div>
      {/if}

      <!-- COMPOSER-05/COMPOSER-18 — the composer changes the model for work; it
           does not administer providers. Everything past that is one link, so
           the menu does not grow into the Models page. -->
      <a class="manage-link menu-item" href="#/models" onclick={() => (open = false)}>
        Manage models
        <Icon name="chevron-right" size="sm" />
      </a>

      {#if efforts.length > 0}
        <!-- The thinking budget belongs to the model, so it lives inside the
             model menu rather than beside it as a second dropdown. Thinking off
             and "no effort named" are the same request, so they are one control:
             the toggle governs whether an effort is sent at all, and the levels
             say which one. -->
        <div class="effort-section" role="group" aria-label="Effort">
          <button
            type="button"
            class="effort-row"
            aria-expanded={effortOpen}
            onclick={() => (effortOpen = !effortOpen)}
          >
            <span>Effort</span>
            <span class="effort-value">{effort === "" ? "None" : effortLabel}</span>
            <Icon name={effortOpen ? "chevron-down" : "chevron-right"} size="sm" />
          </button>
          {#if effortOpen}
            <p class="effort-note">
              Higher effort asks this model to think longer before it answers. It
              costs more tokens and takes longer.
            </p>
            {#each efforts as level (level)}
              <button
                type="button"
                class="effort-choice"
                role="menuitemradio"
                aria-checked={effort === level}
                {disabled}
                onclick={() => chooseEffort(level)}
              >
                <span>{level.charAt(0).toUpperCase() + level.slice(1)}</span>
                {#if effort === level}<Icon name="check" size="sm" label="Selected effort" />{/if}
              </button>
            {/each}
            <button
              type="button"
              class="effort-toggle"
              role="switch"
              aria-checked={thinking}
              {disabled}
              onclick={toggleThinking}
            >
              <span>
                <strong>Thinking</strong>
                <small>{thinking ? "An effort rides with the prompt." : "No effort is sent."}</small>
              </span>
              <span class="switch" data-on={thinking}></span>
            </button>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  /* The search that reaches the whole catalogue. Shown only when there is more
     to reach than the quick list already offers, so a two-model install does
     not get a search box for two models. */
  .model-search {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin: 0 var(--space-2) var(--space-2);
    padding: 0.3rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: var(--r-sm);
    background: var(--sunken);
    color: var(--text-3);
  }
  .model-search input {
    width: 100%;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--text-1);
    font: inherit;
    font-size: var(--text-sm);
  }
  .model-pinned {
    margin-left: auto;
    color: var(--text-3);
    font-size: var(--text-2xs);
    white-space: nowrap;
  }
  .model-search-summary {
    margin: 0;
    padding: 0.35rem 0.6rem;
    color: var(--text-3);
    font-size: var(--text-xs);
  }
  .model-picker {
    position: relative;
    /* The menu is positioned against this box, so the box has to be the
       trigger's size. As a plain block it stretched to whatever column it was
       dropped into — in the task form, the whole width of the panel — and
       `right: 0; bottom: 100%` then opened the menu in the far corner of that
       column instead of above the button. */
    display: inline-flex;
    width: fit-content;
    max-width: 100%;
  }
  .model-trigger,
  .model-choice {
    font: inherit;
  }
  .model-trigger {
    min-width: 9.5rem;
    display: inline-flex;
    align-items: center;
    gap: 0.42rem;
    border: 1px solid var(--neutral-border);
    border-radius: var(--r-pill);
    padding: 0.22rem 0.46rem;
    background: var(--surface);
    color: var(--text-2);
    font-size: var(--text-xs);
    font-weight: 650;
    cursor: pointer;
  }
  .model-trigger:hover:not(:disabled) {
    color: var(--text-1);
    border-color: var(--accent-border);
  }
  .model-trigger:disabled {
    opacity: 0.62;
    cursor: wait;
  }
  .model-trigger span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .model-trigger :global(svg) {
    margin-left: auto;
  }
  .model-menu {
    position: absolute;
    z-index: var(--z-popover);
    right: 0;
    bottom: calc(100% + 0.38rem);
    width: max-content;
    min-width: 12rem;
    max-width: min(20rem, calc(100vw - 2rem));
    padding: 0.26rem;
    border: 1px solid var(--neutral-border);
    border-radius: var(--r-md);
    background: var(--surface);
    box-shadow: var(--shadow-2);
  }
  @media (max-width: 47.9rem) {
    .model-menu { position: fixed; left: 1rem; right: 1rem; bottom: 5rem; width: auto; max-width: none; }
  }
  .model-provider-group + .model-provider-group {
    margin-top: 0.28rem;
    padding-top: 0.28rem;
    border-top: 1px solid var(--border);
  }
  .model-provider-header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.3rem 0.48rem 0.24rem;
    color: var(--text-1);
    font-size: var(--text-xs);
    font-weight: 800;
    letter-spacing: 0.03em;
  }
  .model-provider-header :global(.provider-logo) {
    width: 1.05rem;
    height: 1.05rem;
    flex-basis: 1.05rem;
  }
  .model-choice {
    width: 100%;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) 1rem;
    align-items: center;
    gap: 0.5rem;
    padding: 0.42rem 0.48rem;
    border: 0;
    border-radius: var(--r-sm);
    background: transparent;
    color: var(--text-2);
    text-align: left;
    cursor: pointer;
  }
  .model-choice:hover:not(:disabled),
  .model-choice[aria-checked="true"] {
    background: var(--accent-soft);
    color: var(--text-1);
  }
  .model-choice:disabled {
    cursor: wait;
  }
  .model-choice > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .model-choice :global(.provider-logo) {
    width: 1.15rem;
    height: 1.15rem;
    flex-basis: 1.15rem;
  }
  /* The owner's choice and what will actually answer, stated as two
     facts rather than one substitution. Warn-toned because it is an exception:
     a picker that looks like this every day would be telling nobody anything. */
  .decision-note {
    display: grid;
    gap: 0.15rem;
    margin-bottom: 0.3rem;
    padding: 0.45rem 0.5rem;
    border: 1px solid var(--warn-border);
    border-radius: var(--r-sm);
    background: var(--warn-soft);
  }
  .decision-line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0;
    font-size: var(--text-sm);
    color: var(--text-1);
  }
  .decision-state {
    flex: none;
    color: var(--warn);
    font-size: var(--text-2xs);
    font-weight: 650;
  }
  .decision-detail {
    margin: 0;
    color: var(--text-2);
    font-size: var(--text-xs);
  }
  .manage-link {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-top: 0.25rem;
    padding: 0.4rem 0.48rem;
    border-top: 1px solid var(--border);
    border-radius: 0;
    color: var(--text-2);
    font-size: var(--text-sm);
    text-decoration: none;
  }
  .manage-link:hover {
    color: var(--text-1);
    text-decoration: none;
  }
  .setup-choice {
    display: flex;
    justify-content: center;
    padding: 0.4rem 0.48rem;
    border-radius: var(--r-sm);
    background: var(--sunken);
    color: var(--text-2);
  }
  .setup-action {
    border: 1px solid var(--warn-border, var(--neutral-border));
    border-radius: var(--r-pill);
    padding: 0.2rem 0.48rem;
    background: var(--surface);
    color: var(--text-1);
    font: inherit;
    font-size: var(--text-2xs);
    font-weight: 750;
    cursor: pointer;
  }
  .setup-action:hover {
    border-color: var(--accent-border);
    background: var(--accent-soft);
  }
  /* The effort reads as the model's qualifier rather than a second value, so it
     sits in the trigger at the muted weight the reference composers use. */
  .model-effort {
    color: var(--text-3);
    font-weight: 500;
  }
  .effort-section {
    margin-top: 0.28rem;
    padding-top: 0.28rem;
    border-top: 1px solid var(--border);
  }
  .effort-row,
  .effort-choice,
  .effort-toggle {
    width: 100%;
    font: inherit;
    border: 0;
    border-radius: var(--r-sm);
    background: transparent;
    color: var(--text-2);
    text-align: left;
    cursor: pointer;
  }
  /* FIXED-1397 — the same size and weight as the menu's other rows; it drew a
     taller, bolder row at the body size, so "Effort" read as a heading. */
  .effort-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.25rem;
    padding: 0.4rem 0.48rem;
    font-size: var(--text-sm);
    font-weight: 500;
  }
  .effort-row:hover,
  .effort-choice:hover:not(:disabled),
  .effort-toggle:hover:not(:disabled) {
    background: var(--accent-soft);
    color: var(--text-1);
  }
  .effort-value {
    color: var(--text-3);
    font-weight: 500;
  }
  .effort-note {
    margin: 0.1rem 0.48rem 0.35rem;
    color: var(--text-3);
    font-size: var(--text-2xs);
    line-height: 1.35;
  }
  .effort-choice {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 1rem;
    align-items: center;
    gap: 0.5rem;
    padding: 0.36rem 0.48rem 0.36rem 0.9rem;
  }
  .effort-choice[aria-checked="true"] {
    background: var(--accent-soft);
    color: var(--text-1);
  }
  .effort-toggle {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.6rem;
    margin-top: 0.2rem;
    padding: 0.42rem 0.48rem;
    border-top: 1px solid var(--border);
    border-radius: 0;
  }
  .effort-toggle small {
    display: block;
    color: var(--text-3);
    font-size: var(--text-2xs);
  }
  .switch {
    flex: none;
    width: 3rem;
    height: 1.75rem;
    border-radius: var(--r-pill);
    background: var(--neutral-border);
    position: relative;
    transition: background var(--motion-fast) var(--ease);
  }
  .switch::after {
    content: "";
    position: absolute;
    top: 0.1875rem;
    left: 0.1875rem;
    width: 1.375rem;
    height: 1.375rem;
    border-radius: 50%;
    background: var(--control-thumb);
    transition: transform var(--motion-fast) var(--ease);
  }
  .switch[data-on="true"] {
    background: var(--accent);
  }
  .switch[data-on="true"]::after {
    transform: translateX(1.25rem);
  }
  @media (prefers-reduced-motion: reduce) {
    .switch,
    .switch::after {
      transition: none;
    }
  }
  /* UX-MODEL-03 — the default and this work's model, one line each. */
  .model-name { min-width: 0; overflow-wrap: anywhere; }
  .model-default-tag {
    margin-left: 0.4rem;
    color: var(--text-3);
    font-size: var(--text-2xs);
    white-space: nowrap;
  }
  .default-note {
    display: grid;
    gap: 0.2rem;
    padding: 0.35rem 0.6rem 0.45rem;
    border-bottom: 1px solid var(--border);
    margin-bottom: 0.25rem;
  }
  .default-line {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.35rem;
    font-size: var(--text-xs);
    color: var(--text-3);
  }
  .default-line strong { color: var(--text-1); font-weight: 650; }
  .reset-default {
    margin-left: auto;
    border: 0;
    background: transparent;
    color: var(--accent);
    font: inherit;
    font-weight: 650;
    cursor: pointer;
    padding: 0;
  }
  .reset-default:disabled { color: var(--text-3); cursor: default; }
</style>
