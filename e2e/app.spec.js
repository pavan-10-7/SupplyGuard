import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const fixture = (name) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)).replace(/\/$/, "");
const VIEWS = ["Overview", "Findings", "Vulnerabilities", "Dependencies", "Graph", "History"];

async function scanProject(page, name) {
  await page.goto("/");
  await page.getByRole("button", { name: "New scan" }).locator("visible=true").click();
  await expect(page.getByRole("list", { name: "Folders" })).toBeVisible();
  await page.getByLabel("Project folder").fill(fixture(name));
  await page.getByRole("button", { name: "Start scan" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

const openView = (page, name) =>
  page.getByRole("navigation", { name: "Report sections" }).getByRole("link", { name: new RegExp(`^${name}`) }).click();

test("scan a project, follow a finding, and see it in history", async ({ page }) => {
  await scanProject(page, "usage-app");
  await expect(page.getByRole("heading", { name: "Start with lodash" })).toBeVisible();

  await openView(page, "Findings");
  await expect(page.getByRole("heading", { level: 2, name: "Example issue in lodash" })).toBeVisible();
  await expect(page.getByText("src/time.cjs:2")).toBeVisible();

  await openView(page, "Graph");
  await page.locator(".react-flow__node", { hasText: "minimist" }).click();
  await expect(page.getByLabel("Selected package").getByText("Example issue in minimist")).toBeVisible();

  await page.getByRole("button", { name: "Scan again" }).click();
  await openView(page, "History");
  await expect(page.getByText("2 saved scans")).toBeVisible();
  await expect(page.getByText("No change")).toBeVisible();

  await page.reload();
  await expect(page.getByText("2 saved scans")).toBeVisible();
});

test("a project that cannot be scanned explains why", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New scan" }).locator("visible=true").click();
  await expect(page.getByRole("list", { name: "Folders" })).toBeVisible();
  await page.getByLabel("Project folder").fill(fixture("malformed-lockfile"));
  await page.getByRole("button", { name: "Start scan" }).click();

  await expect(page.getByRole("alert")).toContainText("package-lock.json is not valid JSON");
});

test("a failed vulnerability lookup is never shown as clean", async ({ page }) => {
  await scanProject(page, "clean-app");

  await expect(page.getByRole("heading", { name: "This project was not checked for vulnerabilities" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Vulnerabilities were not checked");
});

test("an exported report can be opened as a file", async ({ page }) => {
  await scanProject(page, "multi-version-app");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();

  await page.goto("/#/");
  await page.getByLabel("Report file").setInputFiles(await (await download).path());

  await expect(page.getByText(/not in history/)).toBeVisible();
});

for (const colorScheme of ["light", "dark"]) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test("has no accessibility violations", async ({ page }) => {
      const check = async (name) => {
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
        expect(violations.map(({ id, nodes }) => `${name}: ${id}: ${nodes[0].html} ${nodes[0].failureSummary}`)).toEqual([]);
      };
      await scanProject(page, "usage-app");
      for (const view of VIEWS) {
        await openView(page, view);
        await expect(page.getByRole("link", { name: new RegExp(`^${view}`) }).first()).toHaveAttribute("aria-current", "page");
        await check(view);
      }
      await page.goto("/#/");
      await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
      await check("Home");
      await page.getByRole("button", { name: "New scan" }).locator("visible=true").click();
      await expect(page.getByRole("list", { name: "Folders" })).toBeVisible();
      await check("Scan dialog");
    });
  });
}

test("fits a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await scanProject(page, "usage-app");

  for (const view of VIEWS) {
    await openView(page, view);
    const overflow = await page.getByRole("main").evaluate((main) => main.scrollWidth - main.clientWidth);
    expect(overflow, view).toBeLessThanOrEqual(0);
  }
});
