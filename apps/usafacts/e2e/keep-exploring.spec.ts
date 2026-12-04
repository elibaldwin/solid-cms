import { execFileSync } from "node:child_process";
import type { Locator, Page } from "@playwright/test";
import { e2eDatabase, expect, openEditor, outlineRow, showInsert, test } from "@cms/e2e";

// "Keep exploring" under answers and explainers (MORE-1), on invented content.
test.describe.configure({ mode: "serial" });
let made = false;
const ready = (project: string) => {
  if (!made) execFileSync("bun", ["e2e/keep-exploring-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });
  made = true;
};
const keepExploring = (page: Page) => page.locator("section.uf-keep-exploring");
const iconOf = (list: Locator, title: string) => list.locator("li", { hasText: title }).locator(".uf-card-thumb[data-icon] img");

test("MORE-1: an answer whose blocks hold no related list ends with Keep exploring: four cards from its categories, newest first, leaving out its question's other answers, other places, hidden pages and formats live leaves out", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/answers/reefs/reefs-in-coral-bay");
  await expect(keepExploring(page).getByRole("heading", { level: 2 })).toHaveText("Keep exploring");
  await expect(keepExploring(page).locator("li")).toHaveCount(4);
  await expect(keepExploring(page).locator("li")).toContainText(["A reef story", "Water in the United States", "Water in Coral Bay", "Reefs explained"]);
  // It comes after the blocks.
  expect(await page.getByText("Coral Bay has eleven reefs.").evaluate((lead, section) => !!(lead.compareDocumentPosition(section!) & Node.DOCUMENT_POSITION_FOLLOWING), await keepExploring(page).elementHandle())).toBe(true);
});

test("THUMB-4: a card's banner icon is drawn in its page's banner color, indigo's where the page names no theme", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/answers/reefs/reefs-in-coral-bay");
  await expect(iconOf(keepExploring(page), "Water in Coral Bay")).toHaveAttribute("src", /arrowhead--down\.svg\?color=428D7D$/);
  await expect(iconOf(keepExploring(page), "Water in the United States")).toHaveAttribute("src", /arrowhead--down\.svg\?color=5F70FF$/);
});

test("MORE-1: an explainer's list leaves out answers for a place, and holds what its category has when that is fewer than four", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/explainers/reefs/reefs-explained");
  await expect(keepExploring(page).locator("li")).toHaveCount(1);
  await expect(keepExploring(page).locator("li")).toContainText(["Kelp forests explained"]);
});

test("MORE-1: a RelatedPages block takes its place, except one inside Columns, which live's route doesn't look in", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/answers/reefs/reefs-with-their-own-list");
  await expect(keepExploring(page)).toHaveCount(0);
  await page.goto("/answers/reefs/reefs-with-a-list-in-columns");
  await expect(keepExploring(page)).toHaveCount(1);
});

test.describe("in the editor", () => {
  test.use({ javaScriptEnabled: true });

  test("MORE-1: the preview draws it as the page does, and it goes when a RelatedPages block is added", async ({ page }, testInfo) => {
    ready(testInfo.project.name);
    const frame = await openEditor(page, `u${"20".padStart(31, "0")}`, { fresh: true });
    const section = frame.locator("section.uf-keep-exploring");
    await expect(section.locator("li")).toHaveCount(4);
    await expect(section.locator("li")).toContainText(["A reef story", "Water in the United States", "Water in Coral Bay", "Reefs explained"]);
    // THUMB-4 in the preview.
    await expect(iconOf(section, "Water in Coral Bay")).toHaveAttribute("src", /arrowhead--down\.svg\?color=428D7D$/);
    await outlineRow(page, "Rich text").click();
    await (await showInsert(page)).getByRole("button", { name: "Add Related Pages", exact: true }).click();
    await expect(section).toHaveCount(0);
  });
});
