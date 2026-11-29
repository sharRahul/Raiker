import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/svelte";
import { api } from "../api";
import type { CapabilityGate } from "../apiTypes";
import ProfileChip from "./ProfileChip.svelte";

function gate(capability: string, decision_mode: string): CapabilityGate {
  return { capability, decision_mode } as unknown as CapabilityGate;
}

afterEach(() => vi.restoreAllMocks());

describe("ProfileChip (RU-09)", () => {
  it("names the owner's posture on Standard, the word first run used", async () => {
    vi.spyOn(api, "composerApprovalMode").mockResolvedValue({ approval_mode: "manual" } as never);
    vi.spyOn(api, "capabilityGates").mockResolvedValue([gate("shell_execution", "ask"), gate("file_write_execution", "ask")]);
    render(ProfileChip, { props: { profile: "standard" } });
    const chip = await screen.findByRole("button", { name: /without asking: Standard \(Ask first\)$/ });
    await waitFor(() => expect(chip.textContent).toContain("Ask first"));
  });

  it("keeps Standard when the modes match no posture, and Careful as chosen", async () => {
    vi.spyOn(api, "composerApprovalMode").mockResolvedValue({ approval_mode: "manual" } as never);
    vi.spyOn(api, "capabilityGates").mockResolvedValue([gate("shell_execution", "allow"), gate("git_push_execution", "deny")]);
    const { unmount } = render(ProfileChip, { props: { profile: "standard" } });
    await waitFor(() => expect(api.capabilityGates).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: /without asking: Standard$/ }).textContent).toContain("Standard");
    unmount();
    render(ProfileChip, { props: { profile: "careful" } });
    expect(screen.getByRole("button", { name: /without asking: Careful$/ })).toBeTruthy();
  });
});
