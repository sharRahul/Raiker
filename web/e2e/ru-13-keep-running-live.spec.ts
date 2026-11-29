/**
 * RU-13 — **Keep Raiker running** from the Host panel, on a running host started
 * with `raiker-app --no-browser --workspace <ws> --port <port>`. Live case
 * RT-HOST-KEEP-01 (docs/architecture/WEB_APP_LIVE_TEST.md). On Windows this
 * registers the per-user "Raiker host" logon task; the supervision itself
 * (Restart, a crash, closing the window) is driven from a shell and recorded
 * with the case. The spec removes the registration again at the end unless
 * RAIKER_LIVE_KEEP_REGISTRATION is set.
 */
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { captureElement } from "./capture";
import { dismissFirstRunModelSetup, signInAsOwner } from "./hosted-provider";
import { LIVE_BASE as BASE } from "./live";

async function csrf(page: Page): Promise<Record<string, string>> {
  const cookie = (await page.context().cookies()).find((c) => c.name === "raiker_csrf");
  return cookie ? { "X-Raiker-CSRF": decodeURIComponent(cookie.value) } : {};
}

const SHOTS = join(import.meta.dirname, "..", "..", "docs", "plans", "screenshots", "working");

test("RT-HOST-KEEP-01 — Keep Raiker running registers the supervised host", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signInAsOwner(page, BASE);
  await dismissFirstRunModelSetup(page).catch(() => undefined);
  await page.getByRole("button", { name: /^(Host status|Host:|Host$)/ }).click();
  const panel = page.getByRole("region", { name: "Host control" });
  const keep = panel.getByRole("button", { name: "Keep Raiker running" });
  const stop = panel.getByRole("button", { name: "Stop keeping Raiker running" });
  await expect(keep.or(stop).first()).toBeVisible({ timeout: 30_000 });
  if (await stop.isVisible()) {
    await stop.click();
    await expect(keep).toBeVisible({ timeout: 60_000 });
  }
  await expect(panel.getByRole("button", { name: "Restart", exact: true })).toBeDisabled();
  await captureElement(panel, join(SHOTS, "ru-13-keep-running-off.png"));

  await keep.click();
  const handover = panel.getByText(/Handing Raiker over to/);
  await expect(panel.getByText("starts again after Restart or a crash").or(handover).first()).toBeVisible({
    timeout: 60_000,
  });
  if (await handover.isVisible()) {
    // Linux: the unit joined this desktop-started host and exited, so this host
    // let go of the port and systemd started its own in its place. The panel
    // must now describe the host the service manager runs.
    await expect
      .poll(async () => (await page.request.get(`${BASE}/api/host`).catch(() => null))?.json().then(
        (body: { service?: { owns_host?: boolean } }) => body.service?.owns_host === true,
      ).catch(() => false), { timeout: 90_000, intervals: [2_000] })
      .toBe(true);
    await page.reload();
    await page.getByRole("button", { name: /^(Host status|Host:|Host$)/ }).click();
  }
  await expect(panel.getByTestId("host-service")).toContainText(/Yes — (Windows logon task \(supervised\)|systemd --user|launchd)/);
  await expect(panel.getByRole("button", { name: "Restart", exact: true })).toBeEnabled();
  await captureElement(panel, join(SHOTS, "ru-13-keep-running-on.png"));

  if (!process.env.RAIKER_LIVE_KEEP_REGISTRATION) {
    await stop.click();
    await expect(keep).toBeVisible({ timeout: 60_000 });
  }
});

const LOCAL_MODEL = process.env.RAIKER_LIVE_ROUTINE_MODEL ?? "qwen3.5:9b";

test("RT-HOST-KEEP-02 — a routine runs and records its result with no Raiker window open", async ({ page, browser }) => {
  test.setTimeout(1_500_000);
  await signInAsOwner(page, BASE);
  await dismissFirstRunModelSetup(page).catch(() => undefined);

  // Keep the local Ollama model, as an owner does in Models.
  await page.goto(`${BASE}/#/models?tab=add`);
  const add = page.getByRole("dialog", { name: "Add model" });
  if (!(await add.isVisible().catch(() => false))) await page.getByRole("button", { name: "Add model" }).click();
  await add.getByRole("button", { name: /^On this computer/ }).click();
  const choose = add.getByRole("button", { name: "Choose a model" }).first();
  const more = add.getByRole("button", { name: "More actions for Ollama" });
  await expect(choose.or(more).first()).toBeVisible({ timeout: 60_000 });
  if (await choose.isVisible()) await choose.click();
  else {
    await more.click();
    await page.getByRole("menuitem", { name: "Select models…" }).click();
  }
  const picker = page.getByRole("dialog", { name: "Ollama models" });
  await expect(picker).toBeVisible({ timeout: 60_000 });
  const box = picker.locator(`input[type="checkbox"][value="${LOCAL_MODEL}"]`);
  if (!(await box.isChecked())) await box.click();
  await picker.getByRole("button", { name: "Done" }).click();

  const profile = "ollama-local-openai-compatible";
  // A fresh workspace refuses a task on a model nothing has checked
  // (model_not_checked): run the exact-model check a model card's Test runs.
  await expect
    .poll(
      async () => {
        const checked = await page.request.post(`${BASE}/api/model-readiness/check`, {
          headers: await csrf(page),
          data: { profile_id: profile, model: LOCAL_MODEL },
        });
        return checked.ok() ? (await checked.json()).state : `http ${checked.status()}`;
      },
      { timeout: 300_000, intervals: [5_000] },
    )
    .toBe("ready");
  const due = new Date(Date.now() + 3 * 60_000).toISOString().replace(/\.\d+Z$/, "Z");
  const created = await page.request.post(`${BASE}/api/tasks`, {
    headers: await csrf(page),
    data: {
      title: "RU-13 window-closed check",
      description: "Reply with exactly: routine ran.",
      scheduled_at: due,
      model_profile: profile,
      model: LOCAL_MODEL,
    },
  });
  expect(created.status(), await created.text()).toBeLessThan(300);
  const taskId = (await created.json()).task_id as string;
  const storage = await page.context().storageState();

  // No Raiker page is open while the routine is due.
  await page.context().close();
  await new Promise((resolve) => setTimeout(resolve, 4 * 60_000));

  const later = await browser.newContext({ storageState: storage });
  // The run's own record, not the request: its summary, its delivery, and the
  // notification it raised (the description itself says "routine ran").
  await expect
    .poll(
      async () => {
        const { task } = await (await later.request.get(`${BASE}/api/tasks/${taskId}`)).json();
        return `${task.status}|${task.delivery_state}|${task.summary ?? ""}`;
      },
      { timeout: 900_000, intervals: [15_000] },
    )
    .toMatch(/^completed\|delivered\|.*routine ran/i);
  const notifications = await (await later.request.get(`${BASE}/api/notifications`)).json();
  expect(
    notifications.some((n: { kind: string; subject_id: string }) => n.kind === "task_finished" && n.subject_id === taskId),
  ).toBe(true);
  await later.close();
});

test("RT-HOST-KEEP-03 — Restart brings the registered host back as a new process", async ({ page }) => {
  test.setTimeout(180_000);
  await signInAsOwner(page, BASE);
  await dismissFirstRunModelSetup(page).catch(() => undefined);
  const before = await (await page.request.get(`${BASE}/api/host`)).json();
  expect(before.restartable, JSON.stringify(before.service)).toBe(true);
  const restarted = await page.request.post(`${BASE}/api/host/restart`, {
    headers: await csrf(page),
    data: { confirm: true },
  });
  expect((await restarted.json()).restarting).toBe(true);
  await expect
    .poll(
      async () => {
        const response = await page.request.get(`${BASE}/api/host`).catch(() => null);
        if (!response?.ok()) return false;
        const pid = (await response.json()).pid as number;
        return pid !== before.pid;
      },
      { timeout: 90_000, intervals: [2_000] },
    )
    .toBe(true);
});

// RT-HOST-KEEP-L04 — the host survives a sign-out and a reboot (Linux, with
// lingering). Run `-g "L04 schedule"` just before signing out or rebooting:
// it schedules a routine due RAIKER_LIVE_DUE_MINUTES later (default 5) and
// writes its id to RU13_TASK_FILE. After signing back in, `-g "L04 verify"`
// checks that routine ran, was delivered and notified.
const TASK_FILE = process.env.RU13_TASK_FILE ?? join(import.meta.dirname, "..", "output", "ru13-l04-task.json");

test("RT-HOST-KEEP-L04 schedule — a routine due while signed out or rebooting", async ({ page }) => {
  test.skip(!process.env.RU13_L04, "set RU13_L04=1 to run the sign-out/reboot step");
  test.setTimeout(400_000);
  const { mkdirSync, writeFileSync } = await import("node:fs");
  const { dirname } = await import("node:path");
  mkdirSync(dirname(TASK_FILE), { recursive: true });
  await signInAsOwner(page, BASE);
  await dismissFirstRunModelSetup(page).catch(() => undefined);
  const minutes = Number(process.env.RAIKER_LIVE_DUE_MINUTES ?? "5");
  const due = new Date(Date.now() + minutes * 60_000).toISOString().replace(/\.\d+Z$/, "Z");
  const label = process.env.RU13_L04_LABEL ?? "survived";
  const created = await page.request.post(`${BASE}/api/tasks`, {
    headers: await csrf(page),
    data: {
      title: `RU-13 ${label}`,
      description: `Reply with exactly: ${label}.`,
      scheduled_at: due,
      model_profile: "ollama-local-openai-compatible",
      model: LOCAL_MODEL,
    },
  });
  expect(created.status(), await created.text()).toBeLessThan(300);
  const taskId = (await created.json()).task_id as string;
  writeFileSync(TASK_FILE, JSON.stringify({ taskId, due, label }));
  console.log(`scheduled ${taskId} due ${due}`);
});

test("RT-HOST-KEEP-L04 verify — the routine ran with nobody watching", async ({ page }) => {
  test.skip(!process.env.RU13_L04, "set RU13_L04=1 to run the sign-out/reboot step");
  test.setTimeout(1_200_000);
  const { readFileSync } = await import("node:fs");
  const { taskId, label } = JSON.parse(readFileSync(TASK_FILE, "utf8")) as { taskId: string; label: string };
  await signInAsOwner(page, BASE);
  await expect
    .poll(
      async () => {
        const { task } = await (await page.request.get(`${BASE}/api/tasks/${taskId}`)).json();
        return `${task.status}|${task.delivery_state}|${task.summary ?? ""}|${task.completed_at ?? ""}`;
      },
      { timeout: 900_000, intervals: [15_000] },
    )
    .toMatch(new RegExp(`^completed\\|delivered\\|.*${label}`, "i"));
  const { task } = await (await page.request.get(`${BASE}/api/tasks/${taskId}`)).json();
  console.log(JSON.stringify({ status: task.status, delivery: task.delivery_state, summary: task.summary, completed_at: task.completed_at, scheduled_at: task.scheduled_at }));
  const notifications = await (await page.request.get(`${BASE}/api/notifications`)).json();
  expect(
    notifications.some((n: { kind: string; subject_id: string }) => n.kind === "task_finished" && n.subject_id === taskId),
  ).toBe(true);
});
