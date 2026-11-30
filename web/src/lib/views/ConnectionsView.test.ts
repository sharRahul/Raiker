// QUI-L07 — Connections › Services lists only what is connected; everything
// that could be connected is the catalogue in the Add connection dialog. The
// detail of a connected service keeps the readiness rule: installed, connected,
// enabled and usable are four separate facts, and anything not usable says
// which condition is unmet.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ConnectionsView from "./ConnectionsView.svelte";
import { stubFetch, stubFetchPending } from "../test-helpers";
import type { ExtensionView, StoreConnector } from "../apiTypes";

function connector(partial: Partial<StoreConnector> = {}): StoreConnector {
  return {
    connector_id: "gmail",
    display_name: "Gmail",
    category: "Email",
    description: "Read and draft email.",
    auth_type: "oauth2",
    host: "gmail.googleapis.com",
    installed: false,
    enabled: false,
    auth_status: "not_connected",
    vault_configured: true,
    activity_status: "idle",
    active_operation: null,
    last_invoked_at: null,
    operations: [],
    accounts: [
      {
        account_id: "default",
        label: "Gmail",
        is_default: true,
        auth_status: partial.auth_status ?? "not_connected",
      },
    ],
    ...partial,
    // The API now always reports a support level. Keep this fixture valid when
    // callers supply a Partial<StoreConnector> whose optional value is absent.
    support_level: partial.support_level ?? "supported",
    preset: partial.preset ?? "custom",
  };
}

function extension(partial: Partial<ExtensionView> = {}): ExtensionView {
  return {
    extension_id: "connector:gmail",
    kind: "connector",
    display_name: "Gmail",
    category: "Email",
    installed: true,
    connected: false,
    enabled: false,
    usable: false,
    blocked_reason: "account_not_connected",
    detail: "Read-only mail access",
    capability: "connector_gmail_runtime",
    gate_state: "disabled",
    decision_mode: "ask",
    egress_host: "gmail.googleapis.com",
    egress_allowed: false,
    transport: null,
    monitor_state: null,
    tool_count: 0,
    last_activity_at: null,
    ...partial,
  };
}

function routes(
  connectors: StoreConnector[],
  extensions: ExtensionView[] = [],
  extra: Record<string, unknown> = {},
) {
  return {
    "GET /api/connector-store": { connectors, count: connectors.length, vault_configured: true },
    "GET /api/extensions": {
      extensions,
      counts: {},
      vault_configured: true,
      connector_egress_allowlist_configured: true,
      deferred: [],
    },
    "GET /api/approvals": [],
    ...extra,
  };
}

beforeEach(() => {
  window.location.hash = "#/connections?tab=services";
});
afterEach(() => vi.unstubAllGlobals());

describe("Connections › Services (QUI-L07)", () => {
  it("shows a loading state while connections are read", async () => {
    stubFetchPending();
    render(ConnectionsView);
    expect(await screen.findByText(/loading connections/i)).toBeInTheDocument();
  });

  it("says nothing is connected, with Add connection, when nothing is", async () => {
    stubFetch(routes([connector(), connector({ connector_id: "slack", display_name: "Slack" })]));
    render(ConnectionsView);
    expect(await screen.findByText(/nothing is connected yet/i)).toBeInTheDocument();
    // The catalogue is not on the page: no row, card or search for Gmail.
    expect(screen.queryByText("Gmail")).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /add connection/i }).length).toBeGreaterThan(0);
  });

  it("lists only connected services, with their status in words", async () => {
    stubFetch(
      routes([
        connector({ installed: true, enabled: true, auth_status: "connected" }),
        connector({ connector_id: "slack", display_name: "Slack", installed: true, auth_status: "reauth_required" }),
        connector({ connector_id: "uber", display_name: "Uber" }),
      ]),
    );
    render(ConnectionsView);
    const list = await screen.findByRole("listbox", { name: "Connected services" });
    expect(within(list).getAllByRole("option")).toHaveLength(2);
    expect(within(list).getByText("Connected")).toBeInTheDocument();
    expect(within(list).getByText("Needs you to sign in again")).toBeInTheDocument();
    expect(screen.queryByText("Uber")).not.toBeInTheDocument();
  });

  it("names the unmet readiness condition in the detail", async () => {
    stubFetch(routes([connector({ installed: true })], [extension()]));
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("option", { name: /gmail/i }));
    expect(await screen.findByText(/no account credential is stored/i)).toBeInTheDocument();
    expect(screen.getByText(/Blocked at/)).toHaveTextContent("Account connected");
  });

  // E2E-2 — "Turn it on in Permissions" must come with the way there, whatever
  // preset the connection uses; Read only used to hide it.
  it("links to Permissions beside a block only Permissions can lift", async () => {
    stubFetch(
      routes(
        [connector({ installed: true, enabled: true, auth_status: "connected", preset: "read_only" })],
        [extension({ connected: true, enabled: true, blocked_reason: "capability_gate_closed" })],
      ),
    );
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("option", { name: /gmail/i }));
    expect(await screen.findByRole("link", { name: "Open Gmail in Permissions" })).toHaveAttribute(
      "href",
      "#/capabilities?item=connector_gmail_runtime",
    );
  });

  // E2E-2 — a revoked token is still in the vault; it is not "absent".
  it("says the service refused a revoked credential, not that none is stored", async () => {
    stubFetch(
      routes(
        [connector({ installed: true, enabled: true, auth_status: "reauth_required", preset: "read_only" })],
        [extension({ blocked_reason: "reauthentication_required" })],
      ),
    );
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("option", { name: /gmail/i }));
    expect(await screen.findByText(/no longer accepts the stored credential/)).toBeInTheDocument();
    expect(screen.getByText("The service refused the stored credential")).toBeInTheDocument();
    expect(screen.queryByText(/No stored credential/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /in Permissions$/ })).not.toBeInTheDocument();
  });

  // QUI-P04 — each activity says what it does in words, not as an HTTP verb.
  it("says what Raiker may do with the service: reads, changes, can't be undone", async () => {
    const operations = [
      { operation_id: "list_messages", method: "GET", path: "/messages", description: "List messages", requires_confirmation: false },
      { operation_id: "send_message", method: "POST", path: "/messages/send", description: "Send a message", requires_confirmation: true },
      { operation_id: "delete_message", method: "DELETE", path: "/messages/{id}", description: "Delete a message", requires_confirmation: true },
    ] as StoreConnector["operations"];
    stubFetch(routes([connector({ installed: true, operations })], [extension()]));
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("option", { name: /gmail/i }));

    expect(await screen.findByRole("heading", { name: "What Raiker may do with Gmail" })).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem").filter((item) => item.closest(".operations"));
    expect(rows.map((row) => row.querySelector(".effect")?.textContent)).toEqual([
      "Reads",
      "Changes",
      "Can't be undone",
    ]);
    expect(rows[1]).toHaveTextContent("Asks first");
  });

  it("asks for the credential in a password field and never shows it", async () => {
    stubFetch(routes([connector({ installed: true })]));
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("option", { name: /gmail/i }));
    expect(screen.getByLabelText(/OAuth access token/)).toHaveAttribute("type", "password");
    expect(screen.getByText(/encrypted for this profile/)).toBeInTheDocument();
  });

  it("points at the decision queue when a call is waiting on approval", async () => {
    stubFetch(
      routes([connector({ installed: true })], [extension()], {
        "GET /api/approvals": [
          { approval_id: "appr_1", capability: "connector_gmail_runtime", is_expired: false },
        ],
      }),
    );
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("option", { name: /gmail/i }));
    expect(await screen.findByText(/one call is\s+waiting on your decision/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /review the decision queue/i })).toHaveAttribute(
      "href",
      "#/approvals",
    );
  });

  it("labels experimental services and asks once more before adding one (PL-5)", async () => {
    const mock = stubFetch({
      ...routes([connector({ support_level: "experimental" })]),
      "POST /api/connector-store/gmail/install": { ok: true, connector_id: "gmail", installed: true },
    });
    const confirm = vi.fn<(message?: string) => boolean>(() => false);
    vi.stubGlobal("confirm", confirm);
    render(ConnectionsView);
    await screen.findByText(/nothing is connected yet/i);
    await fireEvent.click(screen.getAllByRole("button", { name: /add connection/i })[0]);
    const dialog = screen.getByRole("dialog", { name: "Add connection" });
    expect(within(dialog).getByRole("button", { name: /Gmail.*Experimental/ })).toBeInTheDocument();
    await fireEvent.click(within(dialog).getByRole("button", { name: /Gmail/ }));
    await fireEvent.click(within(dialog).getByRole("button", { name: "Add Gmail" }));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(confirm.mock.calls[0][0]).toMatch(/experimental.*not verified/is);
    expect(mock).not.toHaveBeenCalledWith(expect.stringContaining("/install"), expect.anything());
    vi.unstubAllGlobals();
  });

  it("opens the catalogue in the Add connection dialog and adds the chosen service", async () => {
    const mock = stubFetch({
      ...routes([connector(), connector({ connector_id: "slack", display_name: "Slack", category: "Chat" })]),
      "POST /api/connector-store/gmail/install": { ok: true, connector_id: "gmail", installed: true },
    });
    render(ConnectionsView);
    await screen.findByText(/nothing is connected yet/i);
    await fireEvent.click(screen.getAllByRole("button", { name: /add connection/i })[0]);
    const dialog = screen.getByRole("dialog", { name: "Add connection" });
    expect(within(dialog).getByRole("button", { name: /Slack/ })).toBeInTheDocument();
    await fireEvent.click(within(dialog).getByRole("button", { name: /Gmail/ }));
    // Only the chosen service's steps are shown now.
    expect(within(dialog).queryByRole("button", { name: /Slack/ })).not.toBeInTheDocument();
    await fireEvent.click(within(dialog).getByRole("button", { name: "Add Gmail" }));
    await waitFor(() =>
      expect(mock).toHaveBeenCalledWith(
        expect.stringContaining("/api/connector-store/gmail/install"),
        expect.objectContaining({ method: "POST" }),
      ),
    );
  });

  it("offers an MCP server as the other way to connect a service", async () => {
    stubFetch({
      ...routes([connector()]),
      "POST /api/mcp/servers": { ok: true, server_id: "mcp_local", name: "Gmail MCP" },
      "POST /api/mcp/servers/mcp_local/connect": { ok: true, status: "connected", tools: ["inbox"] },
    });
    render(ConnectionsView);
    await screen.findByText(/nothing is connected yet/i);
    await fireEvent.click(screen.getAllByRole("button", { name: /add connection/i })[0]);
    await fireEvent.click(screen.getByRole("button", { name: /Gmail/ }));
    await fireEvent.click(screen.getByRole("button", { name: /through an MCP server instead/i }));
    await fireEvent.click(screen.getByRole("button", { name: "Connect through MCP" }));
    await waitFor(() => expect(screen.getByText(/connected.*1 tool/i)).toBeInTheDocument());
  });

  it("shows the missing vault key as one attention row, only when it is missing", async () => {
    stubFetch({
      ...routes([]),
      "GET /api/connector-store": { connectors: [], count: 0, vault_configured: false },
    });
    render(ConnectionsView);
    expect(await screen.findByText(/linking an account needs the vault key/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set up" })).toHaveAttribute("href", "#/settings?tab=security");
  });

  it("lists GitHub once its account is signed in", async () => {
    stubFetch(
      routes([], [], {
        "GET /api/github": {
          states: {
            connected_account: true,
            application_installed: false,
            repository_authorised: false,
            credential_available: true,
            capability_enabled: false,
            operation_approved: false,
          },
        },
      }),
    );
    render(ConnectionsView);
    const list = await screen.findByRole("listbox", { name: "Connected services" });
    expect(within(list).getByText("GitHub sign-in")).toBeInTheDocument();
  });

  it("registers a manifest for a connected service", async () => {
    stubFetch({
      ...routes([connector({ installed: true })]),
      "POST /api/connector-store/gmail/manifest": { ok: true, operations: [{}] },
    });
    render(ConnectionsView);
    await screen.findByRole("listbox");
    await fireEvent.click(screen.getByRole("button", { name: /Import manifest/ }));
    await fireEvent.change(screen.getByLabelText("Connection"), { target: { value: "gmail" } });
    await fireEvent.input(screen.getByLabelText("Manifest JSON"), {
      target: { value: JSON.stringify({ openapi: "3.0.0", paths: { "/messages": { get: {} } } }) },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Check and register" }));
    await waitFor(() => expect(screen.getByText("1 operations registered")).toBeInTheDocument());
  });

  it("names each account, adds another and saves its credential in its own slot (QUI-F07)", async () => {
    const connected = connector({ installed: true, auth_status: "connected" });
    connected.accounts = [{ account_id: "default", label: "Work Gmail", is_default: true, auth_status: "connected" }];
    const mock = stubFetch({
      ...routes([connected]),
      "POST /api/connector-store/gmail/accounts": { ok: true, connector_id: "gmail", account_id: "cacct_2", label: "Personal Gmail" },
    });
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("option", { name: /gmail/i }));
    expect(await screen.findByText("Work Gmail")).toBeInTheDocument();
    expect(screen.getByText("Default")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Work Gmail" })).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: /Add another account/ }));
    await fireEvent.input(screen.getByLabelText("Name for the new account"), { target: { value: "Personal Gmail" } });
    await fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(mock.mock.calls.some(([url, init]) => String(url).includes("/api/connector-store/gmail/accounts") && (init as RequestInit).method === "POST")).toBe(true),
    );
  });
});

// QUI-G06: a missing response does not prove a write was rolled back.
describe("Connections recovery", () => {
  const failed = { __status: 503, detail: { reason_code: "injected_failure" } };

  it("stops loading after a failed read and recovers using Refresh connections", async () => {
    const data = routes([]);
    const mock = stubFetch({ ...data, "GET /api/connector-store": failed });
    render(ConnectionsView);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load connections");
    expect(screen.queryByText("Loading connections…")).not.toBeInTheDocument();
    stubFetch(data);
    await fireEvent.click(screen.getByRole("button", { name: "Refresh connections" }));
    expect(await screen.findByText(/Nothing is connected yet/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mock).toHaveBeenCalled();
  });

  it("keeps the Add dialog and gives a read-back step after a failed install", async () => {
    stubFetch(routes([connector()], [], { "POST /api/connector-store/gmail/install": failed }));
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("button", { name: "Add connection" }));
    await fireEvent.click(screen.getByRole("button", { name: /Gmail/ }));
    await fireEvent.click(screen.getByRole("button", { name: "Add Gmail" }));
    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("check whether it was added");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(within(dialog).getByRole("button", { name: "Refresh connections" })).toBeEnabled();
  });

  it("retains a failed credential entry as a password without claiming it was not saved", async () => {
    stubFetch(routes([connector()]));
    render(ConnectionsView);
    await fireEvent.click(await screen.findByRole("button", { name: "Add connection" }));
    await fireEvent.click(screen.getByRole("button", { name: /Gmail/ }));
    stubFetch(routes([connector({ installed: true })], [], {
      "POST /api/connector-store/gmail/install": { ok: true },
      "PUT /api/connector-store/gmail/credentials": failed,
    }));
    await fireEvent.click(screen.getByRole("button", { name: "Add Gmail" }));
    // Gmail signs in at Google in the browser; a pasted token is the fallback.
    expect(await screen.findByRole("button", { name: "Sign in with Google" })).toBeInTheDocument();
    const input = await screen.findByLabelText("OAuth access token");
    await fireEvent.input(input, { target: { value: "private-test-entry" } });
    await fireEvent.click(screen.getByRole("button", { name: "Connect with this token" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("saved sign-in is unconfirmed");
    expect(input).toHaveValue("private-test-entry");
    expect(input).toHaveAttribute("type", "password");
    expect(screen.getByRole("alert")).not.toHaveTextContent("private-test-entry");
  });

  for (const action of ["toggle", "uninstall"] as const) {
    it(`keeps the service after a failed ${action} and asks for read-back`, async () => {
      stubFetch(routes([connector({ installed: true, auth_status: "connected" })], [], {
        [`${action === "toggle" ? "PUT /api/connector-store/gmail/enabled" : "DELETE /api/connector-store/gmail"}`]: failed,
      }));
      render(ConnectionsView);
      await fireEvent.click(await screen.findByRole("option", { name: /Gmail/ }));
      await fireEvent.click(screen.getByRole("button", { name: action === "toggle" ? "Turn on for this session" : "Disconnect and remove its credential" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(/unconfirmed/);
      expect(screen.getByRole("option", { name: /Gmail/ })).toBeInTheDocument();
    });
  }
});
