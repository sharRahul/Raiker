// BUG-44 — the panel's account of what this Raiker is.
//
// The property under test is not "does it render a version": it is that the
// panel never claims provenance the installation cannot support. A checkout says
// checkout, an unsigned build says unsigned, and a status read never causes an
// outbound check.
import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import HostControl from "./HostControl.svelte";
import { stubFetch } from "../test-helpers";

afterEach(() => vi.unstubAllGlobals());

const HOST = {
  state: "running",
  detail: "Raiker is running.",
  pid: 1234,
  port: 8765,
  started_at: "2026-08-02T00:00:00Z",
  paused: false,
  paused_since: null,
  paused_reason: null,
  waiting: [],
  service: { supported: true, registered: false, mechanism: "systemd --user", label: "", path: null, note: "", runs_signed_out: false, owns_host: false },
  restartable: false,
  access: { state: "disabled", mode: "local", address: null },
};

const TARGETS = [
  {
    target_id: "linux-x86_64",
    os: "linux",
    arch: "x86_64",
    runner: "ubuntu-22.04",
    installer_formats: [".AppImage", ".deb"],
    signing: { tool: "gpg", secrets: ["LINUX_PACKAGE_SIGNING_KEY"], note: "" },
  },
];

function update(partial: Record<string, unknown> = {}) {
  return {
    state: "source_checkout",
    message: "Running from a source checkout.",
    installation: {
      version: "0.0.0",
      target: null,
      packaged: false,
      signed: false,
      channel: null,
      commit: null,
      built_at: null,
      installer_formats: [],
      install_root: "/home/owner/raiker",
      note: "Running from a source checkout.",
    },
    channel: null,
    available: null,
    recovery_points: [],
    checked_at: null,
    targets: TARGETS,
    last_check: null,
    ...partial,
  };
}

async function open(routes: Record<string, unknown>) {
  stubFetch({ "GET /api/host": HOST, ...routes });
  render(HostControl);
  await fireEvent.click(await screen.findByRole("button", { name: /host/i }));
}

describe("HostControl keep running (RU-13)", () => {
  it("registers the background host from the panel and says what it now does", async () => {
    const fetch = stubFetch({
      "GET /api/host": HOST,
      "GET /api/host/update": update(),
      "POST /api/host/service": {
        ...HOST,
        service: { ...HOST.service, registered: true, owns_host: true, mechanism: "Windows logon task (supervised)" },
        restartable: true,
      },
    });
    render(HostControl);
    await fireEvent.click(await screen.findByRole("button", { name: /host/i }));
    expect(await screen.findByText(/Raiker stops when you quit it or sign out/)).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: "Keep Raiker running" }));
    expect(await screen.findByText(/starts again after Restart or a crash/)).toBeTruthy();
    expect(screen.getByTestId("host-service").textContent).toContain("Windows logon task (supervised)");
    expect(screen.getByRole("button", { name: "Stop keeping Raiker running" })).toBeTruthy();
    const call = fetch.mock.calls.find((args: unknown[]) => String(args[0]).includes("/api/host/service"));
    expect(JSON.parse(String((call?.[1] as RequestInit | undefined)?.body))).toEqual({ action: "install" });
  });
});

describe("HostControl keep running on Linux (RU-13)", () => {
  it("says a lingering systemd host keeps running while the owner is signed out", async () => {
    await open({
      "GET /api/host/update": update(),
      "GET /api/host": {
        ...HOST,
        service: { ...HOST.service, registered: true, runs_signed_out: true, owns_host: true },
        restartable: true,
      },
    });
    expect((await screen.findByTestId("host-service")).textContent).toContain(
      "Yes — systemd --user, and keeps running while you are signed out",
    );
  });
});

describe("HostControl hands a desktop-started host to systemd (RU-13)", () => {
  it("says the tab will reconnect while the unit takes over", async () => {
    stubFetch({
      "GET /api/host": HOST,
      "GET /api/host/update": update(),
      "POST /api/host/service": { ...HOST, service: { ...HOST.service, registered: true, owns_host: false } },
    });
    render(HostControl);
    await fireEvent.click(await screen.findByRole("button", { name: /host/i }));
    await fireEvent.click(await screen.findByRole("button", { name: "Keep Raiker running" }));
    expect(await screen.findByText(/Handing Raiker over to systemd --user/)).toBeTruthy();
  });
});

describe("HostControl install and updates", () => {
  it("explains why a Windows startup entry cannot restart the running host", async () => {
    await open({
      "GET /api/host/update": update(),
      "GET /api/host": {
        ...HOST,
        service: { ...HOST.service, registered: true, mechanism: "Windows per-user startup" },
      },
    });
    expect(await screen.findByText(/starts at sign-in; to restart, quit Raiker and open it again/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restart" })).toBeDisabled();
  });

  it("says source checkout when there is no installation record", async () => {
    await open({ "GET /api/host/update": update() });
    expect(await screen.findByText("source checkout")).toBeInTheDocument();
    expect(screen.getByText(/Raiker contacts no update service/)).toBeInTheDocument();
  });

  it("calls an unsigned release an unsigned build, never a signed one", async () => {
    await open({
      "GET /api/host/update": update({
        state: "unsigned_build",
        message: "This build was produced without platform signing.",
        installation: {
          ...update().installation,
          version: "1.2.3",
          target: "linux-x86_64",
          packaged: true,
          signed: false,
          channel: "stable",
        },
      }),
    });
    expect(await screen.findByText("unsigned build")).toBeInTheDocument();
    expect(screen.queryByText("signed release")).toBeNull();
    expect(screen.getByText(/1\.2\.3 · linux-x86_64/)).toBeInTheDocument();
  });

  it("names the pinned channel without ever showing its key", async () => {
    await open({
      "GET /api/host/update": update({
        state: "up_to_date",
        message: "This is the newest release on the configured channel.",
        installation: { ...update().installation, packaged: true, signed: true, version: "1.2.3" },
        channel: {
          url: "https://releases.example/stable.json",
          channel: "stable",
          public_key_fingerprint: "0123456789abcdef",
        },
      }),
    });
    expect(await screen.findByText("signed release")).toBeInTheDocument();
    expect(screen.getByText(/stable · https:\/\/releases\.example\/stable\.json/)).toBeInTheDocument();
    expect(screen.queryByText(/0123456789abcdef/)).toBeNull();
  });

  it("points an available update at the command that can apply it", async () => {
    await open({
      "GET /api/host/update": update({
        state: "available",
        message: "Version 2.0.0 is available.",
        installation: { ...update().installation, packaged: true, signed: true, version: "1.2.3" },
        channel: { url: "https://releases.example/stable.json", channel: "stable", public_key_fingerprint: "a" },
        available: {
          channel: "stable",
          version: "2.0.0",
          target: "linux-x86_64",
          artifact: "raiker-2.0.0-linux-x86_64.zip",
          sha256: "0".repeat(64),
          signed: true,
          released_at: "2026-08-02T00:00:00Z",
        },
        recovery_points: [{ version: "1.1.0", path: "/x/1.1.0", files: 12, bytes: 1024 }],
      }),
    });
    // The message line and the "how to apply it" callout both name the
    // version; what matters is that both are present and agree.
    expect((await screen.findAllByText(/Version 2\.0\.0 is available/)).length).toBeGreaterThan(0);
    // Applying is not done from this panel — it replaces what this host runs
    // from — but Settings now drives the verified external helper, so the
    // panel sends the owner there rather than to a command line.
    expect(screen.getByRole("link", { name: "Install it in Settings" })).toHaveAttribute(
      "href",
      "#/settings?tab=updates",
    );
    expect(screen.queryByText("raiker-app update --apply")).toBeNull();
    expect(screen.queryByRole("button", { name: /install|apply/i })).toBeNull();
    expect(screen.getByText("1.1.0")).toBeInTheDocument();
  });

  it("does not check for updates until asked to", async () => {
    const mock = stubFetch({
      "GET /api/host": HOST,
      "GET /api/host/update": update(),
      "POST /api/host/update/check": { ok: true, ...update({ message: "Nothing newer." }) },
    });
    render(HostControl);
    await fireEvent.click(await screen.findByRole("button", { name: /host/i }));
    await screen.findByText("source checkout");

    const checks = () =>
      mock.mock.calls.filter((call) => String(call[0]).includes("/api/host/update/check"));
    expect(checks()).toHaveLength(0);

    await fireEvent.click(screen.getByRole("button", { name: /Check for updates/ }));
    await waitFor(() => expect(checks()).toHaveLength(1));
    // Once as the panel's build message, once as the action's notice.
    await waitFor(() => expect(screen.getAllByText("Nothing newer.")).toHaveLength(2));
  });
});

// BUG-358 — the menu says how the running host is reached, as it reports it.
describe("HostControl reachability", () => {
  async function line(access: Record<string, unknown>) {
    stubFetch({ "GET /api/host": { ...HOST, access }, "GET /api/host/update": update() });
    render(HostControl);
    await fireEvent.click(await screen.findByRole("button", { name: /host/i }));
    return screen.findByTestId("host-access");
  }

  it("says this computer only when nothing else is open", async () => {
    expect(await line({ state: "disabled", mode: "local", address: null })).toHaveTextContent("This computer only.");
  });

  it("says other devices reach it through the proxy when the host reports it", async () => {
    const shown = await line({ state: "enabled", mode: "proxy", address: "127.0.0.1:8766" });
    expect(shown).toHaveTextContent("This computer, and other devices through your reverse proxy.");
    expect(shown.querySelector("a")).toHaveAttribute("href", "#/settings?tab=security");
  });

  it("says when remote access is suspended", async () => {
    expect(await line({ state: "suspended", mode: "private", address: "https://10.0.0.5:8443" })).toHaveTextContent(
      "Remote access through your private network is suspended.",
    );
  });
});
