import type { Page } from "@playwright/test";
import { attempt, expect, outlineRow, showInsert, showOutline, test } from "@cms/e2e";

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

// GEN-5: the app generated from the Builder export opens in the editor, empty, with every imported component to place.
test("GEN-5 and INSERT-4: the generated app opens in the editor and offers 100+ components in two columns, every name whole, each drawn as a placeholder", async ({ page }, testInfo) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("basic-page");
  await dialog.getByLabel("Title", { exact: true }).fill("A first page");
  await dialog.getByLabel("Address", { exact: true }).fill(`/generated-${testInfo.project.name}${attempt(testInfo)}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;

  const palette = await showInsert(page);
  // Every group opened, the ones that start folded too (INSERT-4).
  await expect(palette.locator(".cms-insert-fold").first()).toBeVisible();
  const folded = palette.locator('.cms-insert-fold[aria-expanded="false"]');
  while ((await folded.count()) > 0) await folded.first().click();
  await expect.poll(() => palette.locator(".cms-insert-item").count()).toBeGreaterThanOrEqual(100);
  await expect(palette.locator(".cms-insert-fold")).toContainText([/^Charts/, /^Layout/, /^Navigation/, /^Content/, /^Newsletter/]);
  // INSERT-4: every name whole, in two columns. A long one wraps and its tile grows; the two tiles of a row match.
  const fit = await palette.evaluate((panel) => {
    const cut = [...panel.querySelectorAll<HTMLElement>(".cms-insert-label, .cms-insert-fold .cms-caps, .cms-insert-item")]
      .filter((element) => element.scrollWidth > element.clientWidth)
      .map((element) => element.textContent);
    const rows = new Map<number, number[]>();
    for (const item of panel.querySelectorAll<HTMLElement>(".cms-insert-item")) {
      const box = item.getBoundingClientRect();
      rows.set(Math.round(box.top), [...(rows.get(Math.round(box.top)) ?? []), Math.round(box.height)]);
    }
    const columns = Math.max(...[...rows.values()].map((heights) => heights.length));
    const uneven = [...rows.values()].filter((heights) => new Set(heights).size > 1);
    const wrapped = [...panel.querySelectorAll<HTMLElement>(".cms-insert-label")].filter((label) => label.getClientRects().length > 0 && label.offsetHeight > 24).length;
    return { cut, columns, uneven, wrapped };
  });
  expect(fit.cut).toEqual([]);
  expect(fit.columns).toBe(2);
  expect(fit.uneven).toEqual([]);
  expect(fit.wrapped).toBeGreaterThan(0);
  // A built-in that is a block here, and a placeholder that names its component and shows what is set.
  await expect(palette.getByRole("button", { name: "Add Rich text", exact: true })).toBeVisible();
  await palette.getByRole("searchbox", { name: "Search blocks" }).fill("Generic Tile Grid");
  await palette.getByRole("button", { name: "Add Generic Tile Grid", exact: true }).click();
  await expect(frame().locator('[data-component="Generic Tile Grid"]')).toContainText("Generic Tile Grid");
  await showOutline(page);
  await expect(outlineRow(page, "Generic Tile Grid")).toBeVisible();
  await expect(panel(page)).toContainText("Generic Tile Grid");
});
