import { expect, openEditor, outlineRow, test } from "@cms/e2e";

test("SHEET-2: a block selected in a hidden tab shows its panel, and the panel stays when the selection leaves", async ({ page }) => {
  const frame = await openEditor(page, "page-tabs", { fresh: true });
  const panels = frame.getByRole("tabpanel", { includeHidden: true });
  await expect(panels.nth(1)).toBeHidden();

  await outlineRow(page, "Product card").click();
  await expect(panels.nth(1)).toBeVisible();
  await expect(panels.nth(0)).toBeHidden();
  await expect(frame.getByRole("tab", { name: "Product" })).toHaveAttribute("aria-selected", "true");

  // Selecting the tabs block itself, or a block outside it, changes no panel.
  await outlineRow(page, "Tabs").click();
  await expect(panels.nth(1)).toBeVisible();
  await outlineRow(page, "Rich text").last().click();
  await expect(panels.nth(1)).toBeVisible();
  // The first panel's block brings its panel back.
  await outlineRow(page, "Rich text").first().click();
  await expect(panels.nth(0)).toBeVisible();
  await expect(panels.nth(1)).toBeHidden();
});
