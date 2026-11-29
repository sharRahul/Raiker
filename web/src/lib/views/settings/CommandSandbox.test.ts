import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, expect, it, vi } from "vitest";
import { api, ApiError } from "../../api";
import CommandSandbox from "./CommandSandbox.svelte";

afterEach(() => vi.restoreAllMocks());

const windows = {
  windows_backend: "account",
  applies: true,
  wsl_configured: false,
  wsl_missing: ["distribution_present", "runner_installed"],
  wsl_setup_command: '"C:\\Raiker\\raiker-command-runner.exe" --setup-wsl --linux-runner "x" --rootfs <rootfs.tar>',
  native_ready: null as boolean | null,
  native_install_command: null as string | null,
};

it("chooses WSL2 for commands and says what is still missing", async () => {
  vi.spyOn(api, "commandSandbox").mockResolvedValue(windows);
  const save = vi
    .spyOn(api, "setCommandSandbox")
    .mockResolvedValue({ ...windows, windows_backend: "wsl" });
  render(CommandSandbox);

  expect(await screen.findByText(/Raiker's WSL distribution is not installed/)).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("radio", { name: /WSL2/ }));

  await waitFor(() => expect(save).toHaveBeenCalledWith("wsl"));
  expect(await screen.findByText("Commands now run in WSL2.")).toBeInTheDocument();
  expect(screen.getByText(/commands will be refused until it is/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Set up WSL2" })).toBeInTheDocument();
});

it("is not shown where the choice does not apply", async () => {
  const load = vi.spyOn(api, "commandSandbox").mockResolvedValue({ ...windows, applies: false, native_ready: null });
  render(CommandSandbox);

  await waitFor(() => expect(load).toHaveBeenCalled());
  expect(screen.queryByRole("region", { name: "Command sandbox" })).not.toBeInTheDocument();
});

it("sets WSL2 up from a root filesystem the owner names", async () => {
  vi.spyOn(api, "commandSandbox").mockResolvedValue(windows);
  const setup = vi
    .spyOn(api, "setupCommandSandboxWsl")
    .mockResolvedValue({ ...windows, wsl_configured: true, wsl_missing: [] });
  render(CommandSandbox);

  const field = await screen.findByRole("textbox", { name: /Linux root filesystem/ });
  await fireEvent.input(field, { target: { value: "  C:\\Temp\\ubuntu-base.tar.gz " } });
  await fireEvent.click(screen.getByRole("button", { name: "Set up WSL2" }));

  await waitFor(() => expect(setup).toHaveBeenCalledWith("C:\\Temp\\ubuntu-base.tar.gz"));
  expect(await screen.findAllByText("WSL2 is set up.")).not.toHaveLength(0);
});

it("explains a refused setup in words the owner can act on", async () => {
  vi.spyOn(api, "commandSandbox").mockResolvedValue(windows);
  vi.spyOn(api, "setupCommandSandboxWsl").mockRejectedValue(
    new ApiError(422, "native_sandbox_wsl_rootfs_invalid", "refused"),
  );
  render(CommandSandbox);

  await fireEvent.input(await screen.findByRole("textbox", { name: /Linux root filesystem/ }), {
    target: { value: "C:\\notes.txt" },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Set up WSL2" }));

  expect(await screen.findByText("That file is not a .tar or .tar.gz root filesystem.")).toBeInTheDocument();
});

it("removes WSL2 only after the owner confirms in the shared dialog", async () => {
  vi.spyOn(api, "commandSandbox").mockResolvedValue({ ...windows, windows_backend: "wsl", wsl_configured: true, wsl_missing: [] });
  const remove = vi.spyOn(api, "removeCommandSandboxWsl").mockResolvedValue(windows);
  // Rendered without the shell, askConfirm asks the browser in the same words.
  const ask = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(CommandSandbox);

  const button = await screen.findByRole("button", { name: "Remove WSL2…" });
  await fireEvent.click(button);
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
  expect(ask.mock.calls[0][0]).toMatch(/every task copy inside it/);
  expect(remove).not.toHaveBeenCalled();

  await fireEvent.click(button);
  await waitFor(() => expect(remove).toHaveBeenCalled());
  expect(await screen.findByText("WSL2 removed. Commands run as the sandbox account.")).toBeInTheDocument();
});

it("names the package that installs Bubblewrap on Linux when it is missing (RU-04)", async () => {
  vi.spyOn(api, "commandSandbox").mockResolvedValue({
    ...windows,
    applies: false,
    native_ready: false,
    native_install_command: "sudo apt install bubblewrap",
  });
  render(CommandSandbox);
  expect(await screen.findByText(/Bubblewrap is not installed/)).toBeInTheDocument();
  expect(screen.getByText("sudo apt install bubblewrap")).toBeInTheDocument();
});

it("says Bubblewrap is in use on Linux when it is installed (RU-04)", async () => {
  vi.spyOn(api, "commandSandbox").mockResolvedValue({ ...windows, applies: false, native_ready: true });
  render(CommandSandbox);
  expect(await screen.findByText(/Bubblewrap is installed/)).toBeInTheDocument();
});

it("checks MXC on this PC and lists each result, without using it for commands (RU-05)", async () => {
  vi.spyOn(api, "commandSandbox").mockResolvedValue({ ...windows, mxc: null });
  const measured = {
    available: false,
    reason_code: "mxc_observation_unenforced",
    observations: { relay: "enforced", egress: "unenforced", descendant_reaped: "indeterminate" },
    sdk_version: "1.1.0",
    telemetry_routed: false,
    checked_at: "2026-11-29T00:00:00Z",
  };
  const probe = vi.spyOn(api, "probeCommandSandboxMxc").mockResolvedValue({ ...windows, mxc: measured });
  render(CommandSandbox);

  expect(await screen.findByText("Not checked on this PC yet.")).toBeInTheDocument();
  expect(screen.getByText(/sends Microsoft none of MXC's diagnostic data/)).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("button", { name: "Check this PC" }));

  await waitFor(() => expect(probe).toHaveBeenCalled());
  expect(await screen.findByText(/Not every check passed on this PC/)).toBeInTheDocument();
  expect(screen.getByText("No internet — failed")).toBeInTheDocument();
  expect(screen.getByText("Leftover processes are stopped — could not tell")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Check again" })).toBeInTheDocument();
});

it("offers MXC for commands only once every check passed, then runs commands in it (RU-05)", async () => {
  const passed = {
    available: true, reason_code: null, observations: { relay: "enforced" },
    sdk_version: "1.1.0", telemetry_routed: false, checked_at: "2026-11-29T00:00:00Z",
  };
  vi.spyOn(api, "commandSandbox").mockResolvedValue({ ...windows, mxc: null });
  const { unmount } = render(CommandSandbox);
  const closed = await screen.findByRole("radio", { name: /Windows process isolation \(MXC\)/ });
  expect(closed).toBeDisabled();
  expect(screen.getByText(/Available once Check this PC passes/)).toBeInTheDocument();
  unmount();

  vi.spyOn(api, "commandSandbox").mockResolvedValue({ ...windows, mxc: passed });
  const save = vi.spyOn(api, "setCommandSandbox").mockResolvedValue({ ...windows, windows_backend: "mxc", mxc: passed });
  render(CommandSandbox);
  const open = await screen.findByRole("radio", { name: /Windows process isolation \(MXC\)/ });
  expect(open).toBeEnabled();
  await fireEvent.click(open);
  await waitFor(() => expect(save).toHaveBeenCalledWith("mxc"));
  expect(await screen.findByText("Commands now run in Windows process isolation (MXC).")).toBeInTheDocument();
  expect(screen.getByText("Every check passed on this PC. Commands run in it.")).toBeInTheDocument();
});
