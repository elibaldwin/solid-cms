import type { Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { outlineRow } from "../../reference/e2e/editor";
import { expect, test } from "../../reference/e2e/fixtures";

// IMP-6: a page brought in by the importer, from a small invented export shaped like this site's, is edited and published.
const database = (project: string) => `${process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329"}/cms_usafacts_e2e_${project}`;
const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

test("IMP-6: an imported page opens in the editor with placeholders, its fragment's parameter and a prop are edited, a legacy color is flagged, and it publishes", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/import-fixture.ts", database(testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  // As imported: placeholders with their props, and the symbol's text with the value this place gives it.
  await page.goto("/answers/fixture/rain");
  await expect(page.locator('[data-component="Highlight Quote"] dd[data-prop="quote"]')).toHaveText("Rain falls");
  await expect(page.getByRole("heading", { name: "Rain facts", level: 3 })).toBeVisible();

  await page.goto("/admin");
  await page.getByRole("link", { name: /Rain at the fixture/ }).first().click();
  await expect(outlineRow(page, "Highlight Quote")).toBeVisible();
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(frame().locator('[data-component="Highlight Quote"]')).toContainText("Rain falls");

  // The bright green isn't in the design system: kept, and flagged.
  await outlineRow(page, "Rich text").click();
  await expect(panel(page).getByRole("toolbar", { name: "Body formatting" }).locator("[data-legacy-count]")).toHaveText("1 value isn't in the design system");

  // The symbol is a fragment; this place's title is its parameter.
  await outlineRow(page, "Rain callout Fragment").click();
  const title = page.getByRole("group", { name: "Parameters" }).getByRole("textbox", { name: "title" });
  await title.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" today");
  await expect(title).toContainText("Rain facts today");
  const symbolText = () => frame().locator(".cms-rich-text", { has: frame().getByRole("heading", { name: "Rain facts" }) });
  await expect(symbolText()).toContainText("today");

  // A placeholder's prop, edited like any other.
  await outlineRow(page, "Highlight Quote").click();
  await panel(page).getByLabel("Quote", { exact: true }).fill("Rain falls hard");
  await expect(frame().locator('[data-component="Highlight Quote"]')).toContainText("Rain falls hard");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("No changes");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  await page.goto("/answers/fixture/rain");
  await expect(page.locator('[data-component="Highlight Quote"] dd[data-prop="quote"]')).toHaveText("Rain falls hard");
  await expect(page.locator(".cms-rich-text", { has: page.getByRole("heading", { name: "Rain facts", level: 3 }) })).toContainText("today");
});
