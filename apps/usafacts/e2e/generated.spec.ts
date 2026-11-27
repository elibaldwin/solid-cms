import type { Page } from "@playwright/test";
import { expect, outlineRow, showInsert, showOutline, test } from "@cms/e2e";

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

// GEN-5: the app generated from the Builder export opens in the editor, empty, with every imported component to place.
test("GEN-5: the generated app opens in the editor and offers 130+ components, each drawn as a placeholder", async ({ page }, testInfo) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("basic-page");
  await dialog.getByLabel("Title", { exact: true }).fill("A first page");
  await dialog.getByLabel("Address", { exact: true }).fill(`/generated-${testInfo.project.name}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;

  const palette = await showInsert(page);
  // Every group opened, the ones that start folded too (INSERT-4).
  await expect(palette.locator(".cms-insert-fold").first()).toBeVisible();
  const folded = palette.locator('.cms-insert-fold[aria-expanded="false"]');
  while ((await folded.count()) > 0) await folded.first().click();
  await expect.poll(() => palette.locator(".cms-insert-item").count()).toBeGreaterThanOrEqual(130);
  await expect(palette.locator(".cms-insert-fold")).toContainText([/^Charts/, /^Layout/, /^Navigation/, /^Content/, /^Newsletter/]);
  // A built-in that is a block here, and a placeholder that names its component and shows what is set.
  await expect(palette.getByRole("button", { name: "Add Rich text", exact: true })).toBeVisible();
  await palette.getByRole("searchbox", { name: "Search blocks" }).fill("Generic Tile Grid");
  await palette.getByRole("button", { name: "Add Generic Tile Grid", exact: true }).click();
  await expect(frame().locator('[data-component="Generic Tile Grid"]')).toContainText("Generic Tile Grid");
  await showOutline(page);
  await expect(outlineRow(page, "Generic Tile Grid")).toBeVisible();
  await expect(panel(page)).toContainText("Generic Tile Grid");
});
