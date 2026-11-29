/**
 * RU-05 — Settings → Advanced → Runtime measures Microsoft's MXC
 * ProcessContainer with Raiker's own runner, on a running Windows host whose
 * runner was built by `scripts/build_native_runner.py`. Live case RT-MXC-01
 * (docs/architecture/WEB_APP_LIVE_TEST.md). Synthetic fixtures only; nothing
 * changes which boundary runs commands.
 */
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { captureElement } from "./capture";
import { chooseModelForTurn, dismissFirstRunModelSetup, signInAsOwner } from "./hosted-provider";
import { LIVE_BASE as BASE } from "./live";

const SHOTS = join(import.meta.dirname, "..", "..", "docs", "plans", "screenshots", "working");

test("RT-MXC-01 — Check this PC measures every MXC observation and reports it", async ({ page }) => {
  test.setTimeout(300_000);
  test.skip(process.platform !== "win32", "MXC is Windows only");
  await page.setViewportSize({ width: 1440, height: 1100 });
  await signInAsOwner(page, BASE);
  await dismissFirstRunModelSetup(page).catch(() => undefined);
  await page.goto(`${BASE}/#/settings?tab=advanced&kind=runtime`);
  const card = page.getByTestId("mxc-probe");
  await expect(card).toBeVisible({ timeout: 60_000 });
  await expect(card).toContainText("sends Microsoft none of MXC's diagnostic data");
  await card.getByRole("button", { name: /^(Check this PC|Check again)$/ }).click();
  await expect(card).toContainText(/Every check passed on this PC|Not every check passed/, { timeout: 240_000 });
  await expect(card.locator("li")).toHaveCount(11);
  await captureElement(card, join(SHOTS, "ru-05-mxc-probe.png"));
  const view = await (await page.request.get(`${BASE}/api/command-sandbox`)).json();
  expect(view.mxc.telemetry_routed).toBe(false);
  // The measurement is reported; choosing it is a separate step.
  expect(["account", "wsl", "mxc"]).toContain(view.windows_backend);
});

const MODEL_LABEL = process.env.RAIKER_LIVE_OLLAMA_CLOUD_LABEL ?? "Qwen 3.5:9B";

test("RT-MXC-02 — choosing MXC runs a Build turn's command in it", async ({ page }) => {
  test.setTimeout(900_000);
  test.skip(process.platform !== "win32", "MXC is Windows only");
  await page.setViewportSize({ width: 1440, height: 1100 });
  await signInAsOwner(page, BASE);
  await dismissFirstRunModelSetup(page).catch(() => undefined);
  await page.goto(`${BASE}/#/settings?tab=advanced&kind=runtime`);
  const mxc = page.getByRole("radio", { name: /Windows process isolation \(MXC\)/ });
  await expect(mxc).toBeEnabled({ timeout: 60_000 });
  if (!(await mxc.isChecked())) {
    await mxc.check();
    await expect(page.getByText("Commands now run in Windows process isolation (MXC).")).toBeVisible({ timeout: 60_000 });
  }
  await expect(page.getByText("Every check passed on this PC. Commands run in it.")).toBeVisible({ timeout: 60_000 });
  await captureElement(page.getByTestId("mxc-probe"), join(SHOTS, "ru-05-mxc-chosen.png"));
  const view = await (await page.request.get(`${BASE}/api/command-sandbox`)).json();
  expect(view.windows_backend).toBe("mxc");
  expect(view.enforced).toBe(true);

  const project = `RU-05 MXC ${Date.now()}`;
  await page.goto(`${BASE}/#/projects`);
  await page.getByLabel("New project name").fill(project);
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await expect(page.getByRole("button", { name: `Open project ${project}` }).first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "Build", exact: true }).first().click();
  await page.getByRole("button", { name: "Add to this turn" }).first().click();
  await page.getByRole("menuitem", { name: "Work in a project" }).click();
  await page.getByLabel("Project for this build").selectOption({ label: project });
  await chooseModelForTurn(page, new RegExp(MODEL_LABEL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "Build composer");

  const done = page.getByRole("list", { name: "What Raiker did in this turn" });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page
      .getByLabel("Describe the change")
      .fill("Run exactly this with run_command: python --version. Then tell me what it printed. Do not run any other tool.");
    const run = page.getByRole("button", { name: "Run", exact: true });
    await expect(run).toBeEnabled({ timeout: 180_000 });
    await run.click();
    await expect(page.getByTestId("turn-control")).toBeHidden({ timeout: 600_000 });
    if (await done.getByRole("listitem").filter({ hasText: /Run command python\s*done/ }).first().isVisible().catch(() => false)) break;
  }
  await expect(done.getByRole("listitem").filter({ hasText: /Run command python\s*done/ }).first()).toBeVisible();
  await captureElement(page.locator("main"), join(SHOTS, "ru-05-mxc-build-command.png"));
});
