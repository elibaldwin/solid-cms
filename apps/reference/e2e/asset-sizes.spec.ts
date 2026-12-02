import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// PER-1 and PER-2: over the asset grid the page size control reads "Per page", shows the number really shown, and offers
// whole rows; a choice is kept as the list size it stands for.
const SIZES = [25, 50, 100, 200];
const wholeRows = (size: number, columns: number) => Math.max(1, Math.min(Math.round(size / columns), Math.floor(200 / columns))) * columns;
const columns = (page: Page) => page.locator(".cms-asset-grid-probe").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length);
const control = (page: Page, label: string) => page.locator(".cms-pager-size").filter({ hasText: label }).getByRole("combobox");

test("PER-1 and PER-2: the grid offers whole rows per page, shows the count in force, and keeps the list size it stands for", async ({ page }) => {
  // What would be kept for the person is caught here, not kept: other specs read the same preferences.
  const kept: unknown[] = [];
  await page.route("**/admin/api/savePreference", async (route) => {
    kept.push((route.request().postDataJSON() as { args: unknown[] }).args);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ value: null }) });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/assets");
  const across = await columns(page);
  expect(across).toBeGreaterThan(1);
  const offered = [...new Set(SIZES.map((size) => wholeRows(size, across)))];
  const grid = control(page, "Per page");
  await expect(grid).toBeVisible();
  await expect(page.locator(".cms-pager-size").filter({ hasText: "Rows per page" })).toHaveCount(0);
  expect(await grid.locator("option").allTextContents()).toEqual(offered.map(String));
  // The one in force is shown: never nothing chosen.
  expect(offered).toContain(Number(await grid.inputValue()));

  await grid.selectOption(String(wholeRows(100, across)));
  await expect(page).toHaveURL(/[?&]size=100(&|$)/);
  await expect(grid).toHaveValue(String(wholeRows(100, across)));
  expect(kept.at(-1)).toEqual(["list.size.asset", 100]);

  await page.getByRole("radiogroup", { name: "Show as" }).getByRole("radio", { name: "List" }).click();
  await expect(control(page, "Rows per page")).toHaveValue("100");
  expect(await control(page, "Rows per page").locator("option").allTextContents()).toEqual(SIZES.map(String));

  // Another width rounds the same list size to its own whole rows.
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.getByRole("radiogroup", { name: "Show as" }).getByRole("radio", { name: "Grid" }).click();
  await expect.poll(() => columns(page)).not.toBe(across);
  const now = await columns(page);
  await expect(control(page, "Per page")).toHaveValue(String(wholeRows(100, now)));
});
