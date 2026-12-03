import { expect, test } from "@cms/e2e";

test("UNIQUE-1: a value another entry already holds is refused on the field, naming that entry with a link to it", async ({ page }) => {
  await page.goto("/admin/content/author/new");
  await page.getByLabel("Name", { exact: true }).fill("Ada Two");
  await page.getByLabel("Handle", { exact: true }).fill("ada");
  await page.getByRole("button", { name: "Create" }).click();

  const field = page.locator(".cms-field").filter({ has: page.getByLabel("Handle", { exact: true }) });
  await expect(field.locator(".cms-field-error")).toHaveText("is already used by “Ada”");
  await expect(page).toHaveURL(/\/author\/new$/);
  await field.getByRole("link", { name: "“Ada”" }).click();
  // What was typed isn't made, so leaving asks first (SAFE-13).
  await page.getByRole("dialog", { name: "You have unsaved changes" }).getByRole("button", { name: "Leave without saving" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/author\/author-ada$/);
});
