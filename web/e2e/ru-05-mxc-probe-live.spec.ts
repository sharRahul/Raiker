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
import { dismissFirstRunModelSetup, signInAsOwner } from "./hosted-provider";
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
  // The measurement is reported; the commands' boundary is unchanged.
  expect(["account", "wsl"]).toContain(view.windows_backend);
});
