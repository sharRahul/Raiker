# Troubleshooting

Raiker refuses with a **named reason code** rather than failing vaguely. Each
one has a specific fix. Since the Models sign-in dialog now prints the fix
alongside the code, this table is the complete reference.

## Check this machine first

`raiker doctor` prints the same local checks first run reads — operating
system, architecture, memory, processor, graphics, free storage, network route,
credential protection, local model runtimes and this installation — one per
line, with the fix beside anything marked `warn` or `FAIL`. Under *Set up by
first run* it then prints the model, command sandbox, backups, search by
meaning, voice, updates and always-on host, each with the Raiker page that fixes
it — the same list Health shows, computed in one place
([FIXED-1612](../plans/FIXED_ITEMS.md#fixed-1612--raiker-doctor-did-not-print-the-first-run-facts-was-bug-364)).
It contacts nothing, and exits 1 when a mandatory machine requirement is not met.
`raiker doctor --json` prints the full report; `--workspace` checks another
data folder. The same checks, problems first, open **Observability → Health, in
detail** under **This machine**, followed by **Set up by first run**: the
command sandbox, backups, search by meaning, voice, updates and the always-on
host, each with a link to the page that fixes it.

### Commands refused on Linux

Linux runs sandboxed commands in Bubblewrap. When `bwrap` is not installed,
**Observability → Health, in detail** and **Settings → Advanced → Runtime**
say so and show the one command that installs it for your distribution — for
example `sudo apt install bubblewrap` on Ubuntu and Debian, `sudo dnf install
bubblewrap` on Fedora — and *Work in the sandbox* stays unavailable on
Permissions until it is installed.

## Connecting a model

Three codes that used to block a first-time setup no longer occur when you
connect a provider through the app — configuring it is your authorization, the
endpoint you configured is authorised with it, and the vault key provisions
itself. They remain below because they can still appear for a provider you have
**not** configured, or one you explicitly revoked.

| Reason code | Meaning | Fix |
|---|---|---|
| `provider_requires_explicit_policy_approval` | You have configured no provider, or you explicitly turned this one off | Connect the provider in **Models**. If you previously turned **Hosted models** off in Permissions, turn it back on — an explicit revocation outranks a saved connection. |
| `hosted_provider_requires_explicit_policy` | Same, for hosted providers | As above |
| `private_network_provider_requires_explicit_policy` | Same, for a home-lab endpoint | As above, via **Home-lab models** |
| `model_connection_required` | The provider is off this machine and you have not connected it. A key in the environment is not a connection | Connect it in **Models** — paste the key, or tick **Use the key from `<VARIABLE>`** |
| `model_connection_origin_mismatch` | The request would go to an address other than the one the saved connection was made for — usually an `endpoint_env` override that changed after you connected | Reconnect the provider with the address you want |
| `model_connection_origin_unbound` | The saved connection names no address and the profile has none of its own | Reconnect and enter the endpoint |
| `endpoint_userinfo_rejected` / `endpoint_ambiguous_host` | The endpoint embeds a user name or password, or writes its host in a form that could mean more than one address (`127.1`, `0x7f.0.0.1`) | Use a plain host name or dotted IPv4 address, and put the key in the key field |
| `image_connection_origin_mismatch` | Design: this provider's connection is saved for a custom endpoint, so its key is not sent to the provider's image service | Connect the provider without a custom endpoint to generate images |
| `model_dial_refused:non_public_address` | A hosted provider's name resolved to a private, loopback, link-local or shared (`100.64/10`) address. Raiker refuses it before connecting — this is policy, not a network fault | Check the endpoint and your DNS. A server on your own network is a home-lab endpoint: use its private address or a `.lan`/`.local`/single-label name |
| `model_dial_refused:public_address_for_private` / `loopback_for_private` | A home-lab endpoint's name now resolves to the internet, or to this machine | Check the name; for this machine use `http://localhost:<port>` |
| `model_dial_refused:link_local_address` | The endpoint is a link-local address (`169.254.x.x`, `fe80::`) | If it is your own server on a direct cable, reconnect it with **Allow a link-local address** ticked |
| `model_dial_refused:metadata_address` | The address is a cloud metadata service (`169.254.169.254`, `metadata.google.internal`, …) | Never a model destination; there is no setting. Use your model server's own address |
| `model_dial_refused:credential_over_http_proxy` | A plain-HTTP hosted endpoint would carry your key through your proxy | Use `https://`, or add the host to `NO_PROXY` and restart |
| `redirect_refused:<status>` | The provider answered with a redirect; Raiker does not follow one with your key | Check the endpoint is the provider's real API address |
| `proxied_request_refused` | A request reached Raiker's local listener (port 8765) through a reverse proxy: it carried `X-Forwarded-For`, `Forwarded` or a similar header. That listener is for this computer only | Point the proxy at the reverse-proxy listener set in **Settings → Security → Remote access** (or `--proxy-port`/`--proxy-socket`), or use an SSH tunnel. See [Remote access](managing-the-host.md#remote-access) |
| `remote_access_suspended` | Remote sign-in or a remote request was refused because an account has no two-step sign-in | On this computer, turn two-step sign-in on in **Settings → Security**. A listener that was not opened at start needs a restart |
| `remote_mfa_required` | A request from another device used a session that was not verified with a code, was made on this computer, or was verified before MFA was reset | Sign in again on that device with your password and a code |
| `remote_https_required` | A request reached the remote listener without HTTPS | Use the `https://` address; behind a proxy, make it send `X-Forwarded-Proto: https` |
| `remote_access_disabled` | Remote access was turned off; the listener refuses everything until it closes at the next restart | Turn it on again on this computer in **Settings → Security → Remote access** |
| `fresh_mfa_required` | Turning MFA off, resetting it, or changing remote access needs a code entered in the last few minutes | Confirm with a code from your authenticator (or a recovery code) when asked |
| `loopback_only` or `recovery_loopback_only` from another device | Recovery, instances, host Quit/Restart and remote-access changes are for this computer only | Do it on this computer |
| `environment_credential_unavailable` | You asked to use the key from the environment, and Raiker's environment does not have it | Paste the key, or set the variable and restart Raiker |
| `connector_vault_key_invalid` | The stored key is not a valid Fernet key | Settings → Security → Generate key |
| `connector_vault_key_unset` | Only on a **read**: credentials exist but the key is gone, so they cannot be decrypted | Restore the key, or clear and re-enter the affected credentials. Writes provision a key automatically; reads deliberately do not, because minting a new key would hide a real problem. |
| `hosted_api_key_missing` | Hosted provider needs a key | Paste it into the sign-in dialog |
| `provider_api_key_missing:<VAR>` | Key absent from dialog and environment | Paste it, or set `<VAR>` before starting |
| `model_name_not_configured` | No model pinned on the profile | **Choose model…** on the provider card |
| `missing_endpoint` / `missing_endpoint_env:<VAR>` | No endpoint configured | Use **Advanced: custom endpoint**, or set `<VAR>` |
| `openrouter_requires_https` | OpenRouter needs HTTPS | Remove or fix the custom endpoint |
| `unknown_provider:<name>` | Unrecognised provider in a profile | Fix the profile in `raiker/config/model-profiles.json` |
| `test_provider_not_available` | Raiker ships no mock provider | Pick a real backend |
| `configured_model_store_unavailable` | Raiker could not read *which model you chose*. This is a failure of the workspace database, not of the model, the key, or the provider — your choice is still saved | Check the workspace directory is readable and not out of disk, then try again. Raiker refuses the turn rather than quietly running on a different model, and it deliberately does not tell you to re-pick a model you have already picked. |
| `model_not_checked` | This exact profile, model and endpoint has never been checked | Open **Models**, choose the model, and press **Check again**. (An *expired* check needs nothing from you: Raiker re-takes it as it admits the turn.) |
| `local_runtime_unreachable` / `local_runtime_missing` | The selected Ollama, LM Studio, or llama.cpp service is stopped or absent | Start/install the named runtime, pull or load the exact model, then check again. |
| `llama_server_missing` | No llama.cpp engine: Raiker has not installed one and none is on `PATH` | **Models → Runtime → llama.cpp engine → Install llama.cpp**, or confirm **Install and serve** when serving a GGUF model. |
| `local_runtime_insufficient_memory` | The planned start (model, KV cache for the context, buffers) does not fit in the memory free now, after a reserve and the models already served | Lower the context or GPU layers under **GPU, context and memory**, stop another served model, close other programs, or tick **Start even if memory looks short** for that model. |
| `local_runtime_out_of_memory` | llama.cpp ran out of memory while loading; Raiker already retried with fewer GPU layers and a shorter context | Lower the settings further, or choose a smaller quantisation. The slot's log (`logs/llama-server/`) has llama.cpp's own message. |
| `llama_cpp_model_unsupported` | The installed llama.cpp does not know this model's architecture | **Check for updates**, then **Reinstall**. |
| `llama_cpp_backend_no_device` / `llama_cpp_libraries_missing` | The chosen GPU build cannot see a GPU, or a driver library is missing | Install with **Automatic** (it falls back to a build that works) or choose **Processor only**; update the GPU driver to use the GPU. |
| `llama_cpp_digest_mismatch` / `llama_cpp_release_unverified` / `llama_cpp_download_host_refused` | The download was not provably the published release | Nothing was installed. Try again; if it repeats, something between you and GitHub is altering downloads. |
| `local_model_missing` / `provider_model_missing` | The provider is reachable but its catalogue does not contain the exact selection | Pull, load, or choose a listed model. |
| `provider_execution_refused` | A hosted catalogue succeeded, but a one-token execution preflight was refused for a reason Raiker could not classify further | Review the provider credential and model entitlement, then check again. |
| `provider_workspace_required` | The key is identity-linked, so it acts inside one workspace and the provider will not accept a request that does not name which | Add the workspace ID under **Advanced** in the connection dialog — it is beside the key in the provider's console. The key is fine; only the request was incomplete. You can add it to a saved connection without re-pasting the key. |
| `provider_workspace_invalid` | A workspace **was** named and the provider did not recognise it | Check the workspace ID on the connection against the one in the provider's console. This is not the same as the code above: nothing is missing, one value is wrong. |
| `workspace_id_invalid_shape` | The workspace ID you typed could not safely become an HTTP header — a stray newline, a non-printable character, or over 128 characters | Retype it. Raiker refuses it before storing anything rather than sending it. |
| `provider_quota_exhausted` | The provider accepted the credential and then refused to run the model because the account has no credit or quota left. Anthropic returns this as HTTP 400 on a valid key; OpenAI as `insufficient_quota`; most OpenAI-compatible routers as HTTP 402 | Add credit or raise the quota on that provider's account, then check again. Rotating the key will not help — it is not the credential that is wrong. |
| `reasoning_budget_exceeds_output_limit` | Thinking is on, this model takes the *budgeted* spelling of extended thinking, and the turn's maximum output is too small to hold the model's minimum thinking budget **and** an answer. `max_tokens` counts both | Raise `max_tokens` on the profile in `raiker/config/model-profiles.json` (the shipped `anthropic-hosted` profile uses 16000), or set **Thinking** back to default. Nothing is wrong with the key or the model. |
| `model_unavailable: provider_error_unclassified` | A legacy or mid-turn provider failure that could not be classified | Return to **Models** and run the readiness check. BUG-69 prevents this from being a fresh user's first action. |
| `model_unavailable: provider_stream_failed:<Type>` | The provider connection ended in an exception nothing else classified; the exception class is in the code. Raiker already re-attempted the same model once | Retry. If it repeats, the class names the layer — a `RemoteProtocolError` or `ConnectError` is the network between you and the provider; the server log carries the same line. |

**How a model destination is decided.** Connecting a provider authorises that
connection's own address — scheme, host and port — and nothing else. There is
no blanket opening and no environment list to maintain: a host that belongs to
no connection you saved is not reachable for model calls. The old
`RAIKER_MODEL_EGRESS_ALLOWLIST` is ignored; Raiker notes once in its log if it is
still set.

## Capabilities and runtime

| Symptom | Cause | Fix |
|---|---|---|
| A surface says "enable it in Capabilities" but the gate **is** on | The gate is at `enabled_policy_gated`, not `enabled_runtime` | Turn it on again from **Permissions** and pick the runtime level. If it still will not go, the agent runtime itself is disabled — Settings → Advanced → Runtime → Enable |
| `activation_blocked: runtime_mode_not_active` | The agent runtime is disabled. It no longer names one of five modes — there is one runtime | Settings → Advanced → Runtime → **Enable agent runtime** |
| **Turn on** is missing entirely | Deferred capability — no governed executor exists | Nothing to do. The deferred set is named in [Capabilities with no enable path](permissions-and-runtime-modes.md#capabilities-with-no-enable-path) |
| `Confirm change` stays greyed out | Reason, confirmation token, or threat-model tick missing | The confirmation token is **any phrase you type** — it records intent, it is not a credential |
| `disabled_by_capability_gate` from an API call | Gate off for your account | Permissions → find the capability → Turn on |
| Windows: `native_sandbox_account_profile_isolation_unavailable` | Commands are set to the restricted-account sandbox, which stays off until its isolation gaps are closed | Choose **WSL2** in Settings › Advanced › Command sandbox (it sets up its own distribution). Since 2026-11-25 Raiker uses WSL2 by itself when it is set up and you never chose; an explicit choice is kept. Commands and generated MCP servers then run there, on the distribution's own `python3` and `node` |
| Windows: `native_sandbox_wsl_runner_missing` (source checkout) | The Linux runner that WSL2 uses is not in `raiker/native/wsl-x86_64/` | In a WSL distribution with Rust's `x86_64-unknown-linux-musl` target: `cargo build --release -p raiker-command-runner --target x86_64-unknown-linux-musl` in `native/`, then on Windows `python scripts/build_native_runner.py --wsl --from <that file>` |

## Chat and turns

| Symptom | Cause |
|---|---|
| "No model is selected yet, so the runtime will refuse the turn" | Choose a profile in Models, or the Chat model selector |
| Raiker forgets what you said one message ago | **Fixed.** Prior completed turns of the session are replayed to the model, bounded by the model's context window. A turn with no reply is skipped, and other chats are never mixed in. |
| Reply shows `# heading` and `\|table\|` as raw text | **Fixed** (FIXED-06). Replies render as Markdown, with each code block labelled by language and carrying a keyboard-reachable **Copy code**. Your own prompts are deliberately shown exactly as typed. |
| Part of a reply reads `[REDACTED_TOKEN]` or `[REDACTED_EMAIL]` | Working as intended — the response layer masks the matched span of anything credential-shaped. Prose that merely *mentions* a secret is left alone (**fixed**, FIXED-07). |
| "Context capacity is not configured for this model" | That profile has no documented context window. Honest, not an error. Set one exactly under **Models → Details → Context window override**. |
| A model you run yourself answers but never uses tools | **Models → Details → Check this server** says whether the server refuses tools, returns them as text, or the model simply does not call them, and which server setting fixes it. |
| An approved file write produced no file | **Fixed** (FIXED-08). An approved `write_file`/`edit_file`/`apply_patch` is carried out once, re-governed at execution time and checkpointed first. If it still records only, one of `approval_execution_relay` or the target's own capability is off in Permissions, and the approval detail says so before you decide. |
| "Allowing this was not confirmed" in Approvals | Raiker's answer to your decision was lost, so the decision may have been recorded and, if allowed, the action may have run. Choose **Refresh** and check **History** for that approval before deciding again ([FIXED-1302](../plans/FIXED_ITEMS.md#fixed-1302--approvals-library-and-sessions-errors-hid-uncertain-writes-qui-g06)). A refused step-up says "Nothing was decided" instead. |
| An approved **network** or **process** action produced nothing | By design — those two keep metadata-only resolution (`executes_action: false`). The parked turn still continues, with an honest "approved, but not executed" result. |
| `provider_connection_failed` | The provider was unreachable — check network, endpoint, and the fallback sequence |
| "X could not be reached. Check this device's network access, and any proxy or firewall between it and the provider." | A **hosted** provider Raiker could not classify a refusal from, because nothing answered. Raiker does not guess at a cause here; what it can tell you is which remedies exist. A corporate proxy or an egress rule that does not allow the provider's host is the usual one. |
| "X could not be reached. Check that it is running and reachable from this device." | The same, for a **local** runtime — Ollama, LM Studio, llama.cpp. Here starting the service is a thing you can actually do, which is why the two sentences differ. |
| "The connection to Raiker ended before this turn finished." | The browser lost the stream — Raiker itself may still be running. It says this rather than blaming the local runtime, which it has no way to know is unreachable; if the turn had already shown you something, that is kept and the sentence says so. Check Diagnostics, or send it again. |
| A turn ends with a sentence naming a `reason_code` in brackets | Raiker refused the turn before the model saw it, and the code is the refusal. The sentence is the runtime's own explanation; the code is what to quote when asking for help. It replaced an HTTP status number, which could not tell a rejected key from a scope decision. |
| Raiker asks "Send this again?" and lists what the first attempt did | **Retry re-runs the turn.** The first attempt wrote a file, ran a command or sent a message, and retrying does those again. Raiker cannot tell whether repeating them is safe, so it names them and leaves the decision to you. A turn that only read is never queried. |

## Server and session

| Symptom | Fix |
|---|---|
| Reload returns you to the lock screen | Expected. The bearer token is in memory only, never `localStorage`. |
| Lock screen: *The workspace key (.raiker/app.key) is missing, but the database it unlocks is still here* (`store_key_missing`) | The key file was moved or lost. Raiker will not make a new one — a new key cannot open this data. Put the original `app.key` back from your backup and restart. Nothing in the workspace was changed. |
| Lock screen: *this workspace key does not open it, or part of the file is damaged* (`store_unreadable`) | The key in `.raiker/` is not the one the database was made with, or the database file is damaged. Raiker writes nothing over it. Restore the matching `app.key` and restart, or use **Restore from a backup** on the lock screen (in a browser on the same machine): the damaged database is moved to `.raiker/quarantine/` and the verified backup put in its place. |
| Lock screen: *last opened by a newer Raiker* (`store_schema_newer`) | A newer version of Raiker last shaped this database, and this one will not open it as a downgrade. Start the newer Raiker again, or restore a backup this version can open from the lock screen — the newer database is kept in `.raiker/quarantine/`. |
| Lock screen: *this install is missing the full-text search Raiker needs* (`store_text_search_unavailable`) | The SQLite library Raiker loaded has no FTS5, which search requires. Nothing in the workspace was changed. Reinstall Raiker; from a source checkout, run `python -m pip uninstall -y sqlcipher3-wheels` and then `python -m pip install -e .` so the bundled `sqlcipher3` (SQLCipher 4.19.0) is the one loaded. |
| Permissions: *This permission was changed somewhere else since this page loaded* | Another tab or device changed it after this page opened; nothing was changed here. The page now shows the current setting — choose again if you still want to change it. |
| Tasks: *An earlier attempt of this task was already saved* | The draft was saved on an earlier press whose answer was lost, then edited. Check the queue before saving it again. |
| Account → Backups: *Damaged — …* or *Unreadable* | *Damaged* means the file changed after it was made (a checksum or integrity failure): remove it and back up again. *Unreadable* means it was made with a different `app.key` than this workspace's; it opens only with that key. Neither is offered for restore. |
| Settings: *Not saved: a setting you changed here was also changed somewhere else* | Another tab or page saved the same setting after this page opened. Your edits are still on the page; **Show the newer settings** loads what was saved, and you can make your change again on top of it. |
| A request answered 415 `request_body_encoding_unsupported` | The client compressed its request body. Raiker reads only uncompressed bodies; send it without `Content-Encoding`. |
| `--host must be a loopback address and --allow-public is retired` | Raiker's own listener stays on this computer. Remove `--host`/`--allow-public`; use **Settings → Security → Remote access** or `--private-host`/`--proxy-port` |
| Dashboard is blank or stale | `npm --prefix web run build`, then restart `raiker-web` |
| Backend change has no effect | Restart `raiker-web` — Python is not hot-reloaded |
| Too many device sessions listed | Settings → Security → revoke individually, or change your password to sign out all other devices |

## Environment variables

| Variable | Purpose |
|---|---|
| `RAIKER_MODEL_EGRESS_ALLOWLIST` | **Retired** and ignored. Model providers are authorised by the connections you save in **Models**. Remove it. |
| `RAIKER_CONNECTOR_EGRESS_ALLOWLIST` | Hosts service connectors may be reached on |
| `RAIKER_CONNECTOR_VAULT_KEY` | Overrides the workspace vault key file |
| `RAIKER_OWNER_TOKEN` | **Retired** and not read; remote access is protected by your password and two-step sign-in. Remove it |
| `RAIKER_TRUSTED_PROXY` | **Retired**; the host refuses to start while it is set. Point the proxy at the remote-access listener instead |
| `RAIKER_WEB_UI_DIR` | Alternative dashboard build directory |
| `RAIKER_SQLCIPHER_MEMORY_SECURITY` | `on` requires locked key pages and refuses to open without them; unset is *auto*. `off` was removed and is read as *auto*. |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `HF_TOKEN`, `OLLAMA_API_KEY` | Provider keys, if you prefer the environment over the vault |

## Desktop app

| What you see | Meaning | Fix |
|---|---|---|
| Raiker Setup: *This computer doesn't meet Raiker's requirements yet* | A requirement listed under it is not met (memory, free storage, operating system, architecture) | Do what the listed item says, then **Try again**. Nothing was created, so there is nothing to clean up. |
| Raiker Setup: *Raiker took too long to start* / *stopped while it was starting* / *Part of Raiker is missing* | The bundled host did not start or verify | **Try again**. If it repeats, **Open logs** (`logs/setup.log`) and reinstall: your data is outside the app and is kept. |
| Raiker Setup opens by itself on a later start | Raiker did not start, so it is being checked again | Follow the screen. To run the checks on purpose, start Raiker with `--repair`. |
| Windows installer: a ✖ on *Checking this computer*, and **Next** is greyed out | Memory, or free space for the program or your data, is below the minimum | Free space (or choose another folder with **Back**), or use a computer with at least 4 GB of memory. Nothing has been installed. |
| `apt`/`dnf`: *Raiker was not installed: this computer does not meet its requirements* | Less than 4 GB of memory | Use a computer with at least 4 GB of memory. |
| *Raiker's host stopped before it was ready* / *did not become ready* (in the window) | The bundled host could not start | Open Raiker again. If it repeats, reinstall: your data is outside the app and is kept. |
| *Windows protected your PC* | A test build that is not code-signed | Use a signed release. Only for a build you trust: **More info → Run anyway**. |
| macOS: *"Raiker" can't be opened* | An unsigned test build downloaded from the internet | Use a signed, notarised release. |
| Windows installer: *Raiker needs Windows 10 version 1809 or newer* / *a 64-bit edition* | Unsupported Windows | Update Windows, or use a supported computer. |
| This device: **Needs attention** on Memory, Storage, Operating system or Architecture | A minimum requirement is not met | Follow the fix shown on the row. Raiker may not work correctly until it is met. |
| This device: *Credential protection — private file* | No OS key store is available (common on headless Linux, or when the keyring is locked) | Provider keys are still encrypted. To use the Secret Service, install and unlock GNOME Keyring or KWallet, then restart Raiker. |
| `vault_keystore_unavailable`, or Check: *The vault key cannot be read* | Your provider keys' protection key is held by the OS key store, which did not answer (locked keyring, different user) | Unlock your keyring (or sign in as the user who set Raiker up) and restart Raiker. Raiker never replaces the key, because a new one could not read your saved keys; if the keyring item is truly lost, reset the vault in Settings and enter your provider keys again. |
| Check: **Governed command runner** — `native_sandbox_artifact_missing` / `…_digest_mismatch` | The command runner inside the installation is missing or altered | Reinstall Raiker. Chat works meanwhile; Build cannot run commands. |
| Check: **Data format** — *written by a different Raiker version* | This data was migrated by a newer Raiker | Install that newer version again, or restore the backup taken before the update. |
| Updates: `desktop_update_manual` | Raiker was installed from a `.deb`, `.rpm` or `.msi`, which your system package manager owns | Download the new release's package and install it over the old one. |
| Updates: `release_signature_invalid`, `artifact_digest_mismatch`, `release_version_mismatch` | A downloaded update did not match its signed manifest | Nothing was installed. Check the channel URL and key; try again later. |
| Updates: `channel_url_invalid` | The update channel is not HTTPS, or redirects | Pin a channel host that serves files directly over HTTPS. |

## Where to look next

- **Diagnostics → Overview** — runtime state, readiness, memory integrity, and
  the reason and remediation for any readiness check that failed.
- **Diagnostics → Audit log** — every governed step, filterable.
- **[To be fixed](../plans/TO_BE_FIXED.md)** — known defects with reproductions.
- **[Live manual test plan](../plans/TESTING.md)** — what
  was verified working, with screenshots.
