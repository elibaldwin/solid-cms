import type { Page } from "@playwright/test";
import { expect, outlineRow, showInsert, showOutline, test } from "@cms/e2e";

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

// GEN-5: the app generated from the Builder export opens in the editor, empty, with every imported component to place.
test("GEN-5: the generated app opens in the editor and offers 140+ components, each drawn as a placeholder", async ({ page }, testInfo) => {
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
  await expect.poll(() => palette.locator("button:not([data-fragment])").count()).toBeGreaterThanOrEqual(140);
  // A built-in that is a block here, and a placeholder that names its component and shows what is set. The scale
  // process's components stay placeholders (BASE-2).
  await expect(palette.getByRole("button", { name: "Add Rich text", exact: true })).toBeVisible();
  await palette.getByRole("searchbox", { name: "Search blocks" }).fill("Scale Big Number Group");
  await palette.getByRole("button", { name: "Add Scale Big Number Group", exact: true }).click();
  await expect(frame().locator('[data-component="Scale Big Number Group"]')).toContainText("Scale Big Number Group");
  await showOutline(page);
  await expect(outlineRow(page, "Scale Big Number Group")).toBeVisible();
  await expect(panel(page)).toContainText("Scale Big Number Group");
});
