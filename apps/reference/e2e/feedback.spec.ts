import { expect, test } from "./fixtures";

// UI-9: a list of what is wrong that takes you to each problem, errors beside their fields, and a toast for what
// was done.
const toasts = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Notifications" }).locator(".cms-toast");

test("UI-9: a form's problems are listed, each a link to its field, and a save is confirmed by a toast", async ({ page }) => {
  await page.goto("/admin/content/category/new");
  await page.getByRole("button", { name: "Create" }).click();
  const summary = page.getByRole("alert").filter({ hasText: "That didn't go through" });
  const nameProblem = summary.getByRole("button", { name: /Name: is required/ });
  await expect(nameProblem).toBeVisible();
  // The same problem is shown beside the field.
  await expect(page.locator('[data-field-path="name"]').getByRole("note")).toHaveText("is required");
  await nameProblem.click();
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();

  await page.getByLabel("Name", { exact: true }).fill("Feedback lamps");
  await page.getByLabel("Slug", { exact: true }).fill(`feedback-${Date.now().toString(36)}`);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/category\/[\w-]{8,}$/);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(toasts(page).filter({ hasText: "Draft saved" })).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(toasts(page).filter({ hasText: "Published" })).toBeVisible();
});

test("UI-9: on the canvas, a problem with a page field leads to the Page tab and the field; publishing says it is done", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(`Feedback ${Date.now().toString(36)}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await page.getByRole("tab", { name: "Page" }).click();
  await page.getByLabel("Title", { exact: true }).fill("");
  await page.getByRole("button", { name: "Save draft" }).click();
  const problem = page.getByRole("list", { name: "Problems" }).getByRole("button", { name: /Title: is required/ });
  await expect(problem).toBeVisible();
  // From anywhere in the editor, the problem leads to its field.
  await page.getByRole("tab", { name: "Outline" }).click();
  await problem.click();
  await expect(page.getByRole("tab", { name: "Page" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Title", { exact: true })).toBeFocused();

  // Leaving now would lose a change that can't be saved: the editor stays, and says why.
  const here = page.url();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("all pages");
  await page.getByRole("combobox", { name: "Search commands" }).press("Enter");
  await expect(toasts(page).filter({ hasText: "Not left: this page has unsaved changes" })).toBeVisible();
  expect(page.url()).toBe(here);

  await page.getByLabel("Title", { exact: true }).fill("Feedback page");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(toasts(page).filter({ hasText: "Published" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Problems" })).toHaveCount(0);
});
