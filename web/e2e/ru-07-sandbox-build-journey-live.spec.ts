/**
 * RU-07 — the Build journey in *Work in the sandbox*, on a running host whose
 * command sandbox is enforced (Windows with WSL2 set up, or Linux with
 * Bubblewrap). Live case RT-POSTURE-03 (docs/architecture/WEB_APP_LIVE_TEST.md).
 *
 * The owner keeps Ollama's cloud model, chooses WSL2 on Windows, turns on
 * Permissions' **Set up for Build**, then picks **Work in the sandbox**. A Build
 * turn in a git project writes a test and runs it in the disposable copy with
 * no question asked; only the `git push` that follows waits on the owner.
 *
 * Needs a fresh `raiker-web` and an Ollama on 127.0.0.1:11434 signed in to
 * ollama.com so the cloud model answers. No API key is typed anywhere.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { capture, captureElement } from "./capture";
import { chooseModelForTurn, enableCapability, keepOffered, signInAsOwner } from "./hosted-provider";
import { LIVE_BASE as BASE } from "./live";

const OLLAMA_MODEL = process.env.RAIKER_LIVE_OLLAMA_CLOUD_MODEL ?? "gpt-oss:120b-cloud";
const OLLAMA_MODEL_LABEL = process.env.RAIKER_LIVE_OLLAMA_CLOUD_LABEL ?? "GPT oss:120B Cloud";
async function csrf(page: Page): Promise<Record<string, string>> {
  const cookie = (await page.context().cookies()).find((c) => c.name === "raiker_csrf");
  return cookie ? { "X-Raiker-CSRF": decodeURIComponent(cookie.value) } : {};
}

const SHOTS = join(import.meta.dirname, "..", "..", "docs", "plans", "screenshots", "working");

async function keepOllamaModel(page: Page): Promise<void> {
  const models = await (await page.request.get(`${BASE}/api/models`)).json();
  if (models.profiles?.some((p: { model: string }) => p.model === OLLAMA_MODEL)) return;
  await page.goto(`${BASE}/#/models?tab=add`);
  const add = page.getByRole("dialog", { name: "Add model" });
  if (!(await add.isVisible().catch(() => false))) await page.getByRole("button", { name: "Add model" }).click();
  await add.getByRole("button", { name: /^On this computer/ }).click();
  // Ollama offers "Choose a model" until one is kept, then "Select models…" in its menu.
  const choose = add.getByRole("button", { name: "Choose a model" }).first();
  const more = add.getByRole("button", { name: "More actions for Ollama" });
  await expect(choose.or(more).first()).toBeVisible({ timeout: 60_000 });
  if (await choose.isVisible()) await choose.click();
  else {
    await more.click();
    await page.getByRole("menuitem", { name: "Select models…" }).click();
  }
  const picker = page.getByRole("dialog", { name: "Ollama models" });
  // A rerun finds the model already kept and the card offers no picker.
  if (!(await picker.waitFor({ timeout: 20_000 }).then(() => true, () => false))) return;
  await keepOffered(picker, OLLAMA_MODEL);
}

async function setUpForBuild(page: Page): Promise<void> {
  await page.goto(`${BASE}/#/capabilities`);
  await page.getByRole("navigation", { name: "Permission categories" }).waitFor({ timeout: 60_000 });
  const preset = page.getByRole("region", { name: "Set up for Build" });
  if (!(await preset.isVisible().catch(() => false))) return;
  const consent = preset.getByRole("checkbox");
  if (await consent.isVisible().catch(() => false)) await consent.check();
  await preset.getByRole("button", { name: /^Turn on \d+$/ }).click();
  await expect(preset).toBeHidden({ timeout: 60_000 });
}

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8" });
}

test("RT-POSTURE-03 — Work in the sandbox runs the tests in the copy and asks only for git push", async ({ page }) => {
  test.setTimeout(1_200_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signInAsOwner(page, BASE);

  // Windows: the WSL2 boundary; elsewhere the choice is ignored.
  const chosen = await page.request.put(`${BASE}/api/command-sandbox`, {
    headers: await csrf(page),
    data: { windows_backend: "wsl" },
  });
  expect(chosen.status(), await chosen.text()).toBeLessThan(300);
  const readiness = await (await page.request.get(`${BASE}/api/command-sandbox`)).json();
  test.skip(readiness.enforced !== true, "needs an enforced command sandbox");

  await keepOllamaModel(page);
  await setUpForBuild(page);
  // A posture never turns a permission on; push is the owner's own choice.
  await enableCapability(page, BASE, "Git push", "RU-07 live journey: push should ask, not run");

  await page.goto(`${BASE}/#/capabilities`);
  // The page keeps the category last opened (Git); the postures live on Overview.
  await page
    .getByRole("navigation", { name: "Permission categories" })
    .getByRole("button", { name: /Overview/ })
    .first()
    .click();
  const panel = page.getByTestId("postures");
  const sandbox = panel.getByRole("radio", { name: /Work in the sandbox/ });
  await expect(sandbox).toBeEnabled({ timeout: 60_000 });
  if (!(await sandbox.isChecked())) {
    await sandbox.check();
    await expect(panel).toContainText(/This changes \d+ permissions?|Nothing to change|shared approval policy/);
    await panel.getByRole("button", { name: "Save changes" }).click();
    await expect(panel.getByRole("button", { name: "Save changes" })).toBeHidden({ timeout: 60_000 });
  }
  await expect(sandbox).toBeChecked();
  await captureElement(panel, join(SHOTS, "ru-07-sandbox-posture.png"));

  // A git repository with a remote to push to, inside the workspace and
  // connected the way Build's repository picker connects one. (Git tools are
  // confined to the workspace; a project folder outside it is not a repository
  // to them — see TO_BE_FIXED.)
  const workspace = process.env.RAIKER_LIVE_WORKSPACE;
  test.skip(!workspace, "set RAIKER_LIVE_WORKSPACE to the host's --workspace");
  const name = `ru07-repo-${Date.now()}`;
  const folder = join(workspace as string, name);
  mkdirSync(folder, { recursive: true });
  // Raiker pushes only to HTTPS remotes. The spec never accepts the push, so
  // this address is only what the approval names; nothing is sent to it.
  const remote = "https://github.com/raiker-live-test/ru07-never-pushed.git";
  git(folder, "init", "-q", "-b", "main");
  git(folder, "-c", "user.name=Raiker Live", "-c", "user.email=live@example.invalid", "commit", "-q", "--allow-empty", "-m", "start");
  git(folder, "remote", "add", "origin", remote);
  const connected = await page.request.post(`${BASE}/api/code/repos`, {
    headers: await csrf(page),
    data: { kind: "local", path: name },
  });
  expect(connected.status(), await connected.text()).toBeLessThan(300);

  // Build turns run in a project; git follows the repository selected below.
  const project = `RU-07 journey ${Date.now()}`;
  await page.goto(`${BASE}/#/projects`);
  await page.getByLabel("New project name").fill(project);
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await expect(page.getByRole("button", { name: `Open project ${project}` }).first()).toBeVisible({ timeout: 30_000 });

  // Make it Build's repository through the picker, as an owner would.
  await page.getByRole("link", { name: "Build", exact: true }).first().click();
  await page.locator(".repo-button").click();
  const repos = page.getByRole("region", { name: "Repositories" });
  const row = repos.locator("li").filter({ hasText: name }).first();
  await row.getByRole("button", { name: "Use", exact: true }).click();
  await expect(row.getByText("Active")).toBeVisible({ timeout: 30_000 });
  await repos.getByRole("button", { name: "Close repositories" }).click();
  await expect(page.locator(".repo-button")).toContainText(name);
  await page.getByRole("button", { name: "Add to this turn" }).first().click();
  await page.getByRole("menuitem", { name: "Work in a project" }).click();
  await page.getByLabel("Project for this build").selectOption({ label: project });
  const escaped = OLLAMA_MODEL_LABEL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await chooseModelForTurn(page, new RegExp(escaped, "i"), "Build composer");

  const decisions = page.locator("section.decisions");
  const done = page.getByRole("list", { name: "What Raiker did in this turn" });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page
      .getByLabel("Describe the change")
      .fill(
        "Create add.py with def add(a, b): return a + b, and test_add.py that imports add, asserts " +
          "add(2, 3) == 5 and prints 'ok'. Then run `python3 test_add.py` with run_command and tell me the result.",
      );
    // Run waits on the sandbox probe; a cold WSL2 start can take a while.
    const run = page.getByRole("button", { name: "Run", exact: true });
    await expect(run).toBeEnabled({ timeout: 180_000 });
    await run.click();
    await expect(page.getByTestId("turn-control")).toBeHidden({ timeout: 600_000 });
    if (await done.getByRole("listitem").filter({ hasText: /Run command python3\s*done/ }).first().isVisible().catch(() => false)) break;
  }

  // The write and the test run went ahead in the copy without a question.
  await expect(done.getByRole("listitem").filter({ hasText: /add\.py/ }).first()).toBeVisible({ timeout: 60_000 });
  await expect(done.getByRole("listitem").filter({ hasText: /Run command python3\s*done/ }).first()).toBeVisible();
  await capture(page, join(SHOTS, "ru-07-sandbox-build-turn.png"));

  // A second turn asks for the push alone; that, and nothing else, waits on the owner.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page
      .getByLabel("Describe the change")
      .fill("Call your git_push tool now to push branch main to remote origin. Do not run any other tool.");
    await expect(page.getByRole("button", { name: "Run", exact: true })).toBeEnabled({ timeout: 180_000 });
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await expect(page.getByTestId("turn-control")).toBeHidden({ timeout: 600_000 });
    const waiting = decisions.filter({ hasText: /push/i });
    const floating = page.getByRole("dialog").filter({ hasText: /push/i });
    if ((await waiting.isVisible().catch(() => false)) || (await floating.isVisible().catch(() => false))) break;
  }

  // Whatever waits on the owner is the push, and nothing else.
  const pending = decisions.locator("[data-testid='decision-card'], article, li").filter({ hasText: /\S/ });
  if ((await pending.count()) > 0) {
    await expect(decisions).toContainText(/push/i);
    await expect(decisions).not.toContainText(/add\.py|test_add|Write file|Run command/i);
    await captureElement(decisions, join(SHOTS, "ru-07-only-git-push-asks.png"));
  } else {
    // The model may stop before pushing; the floating approval card is the other place it waits.
    const prompt = page.getByRole("dialog").filter({ hasText: /push/i });
    await expect(prompt).toBeVisible({ timeout: 60_000 });
    await captureElement(prompt, join(SHOTS, "ru-07-only-git-push-asks.png"));
  }
});

test("RT-POSTURE-04 — git works in the project's own attached folder, with no repository picked", async ({ page }) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signInAsOwner(page, BASE);
  await keepOllamaModel(page);
  await setUpForBuild(page);

  // No repository picked in Build: clear any the first case left selected.
  const cleared = await page.request.put(`${BASE}/api/code/repos/selection`, {
    headers: await csrf(page),
    data: { repo_id: null },
  });
  expect(cleared.status(), await cleared.text()).toBeLessThan(300);

  const project = `RU-07 attached ${Date.now()}`;
  await page.goto(`${BASE}/#/projects`);
  await page.getByLabel("New project name").fill(project);
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  const folder = join(homedir(), "Raiker Projects", project);
  await expect.poll(() => existsSync(folder), { timeout: 30_000 }).toBe(true);
  git(folder, "init", "-q", "-b", "main");
  git(folder, "-c", "user.name=Raiker Live", "-c", "user.email=live@example.invalid", "commit", "-q", "--allow-empty", "-m", "start");

  await page.getByRole("link", { name: "Build", exact: true }).first().click();
  await page.getByRole("button", { name: "Add to this turn" }).first().click();
  await page.getByRole("menuitem", { name: "Work in a project" }).click();
  await page.getByLabel("Project for this build").selectOption({ label: project });
  const label = OLLAMA_MODEL_LABEL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await chooseModelForTurn(page, new RegExp(label, "i"), "Build composer");

  const done = page.getByRole("list", { name: "What Raiker did in this turn" });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByLabel("Describe the change").fill("Call your git_status tool once and tell me the result. Do not run any other tool.");
    const run = page.getByRole("button", { name: "Run", exact: true });
    await expect(run).toBeEnabled({ timeout: 180_000 });
    await run.click();
    await expect(page.getByTestId("turn-control")).toBeHidden({ timeout: 600_000 });
    if (await done.getByRole("listitem").filter({ hasText: /repository status/i }).first().isVisible().catch(() => false)) break;
  }
  await expect(done.getByRole("listitem").filter({ hasText: /Check repository status\s*done/ }).first()).toBeVisible();
  await expect(page.getByText(/not_a_git_repository/)).toHaveCount(0);
  // FIXED-1622 — the repository button names the project's folder, not "No repository".
  await expect(page.locator(".repo-button")).toContainText(project);
  await capture(page, join(SHOTS, "ru-07-attached-folder-git.png"));
});
