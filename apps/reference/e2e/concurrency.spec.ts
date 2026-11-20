import { expect, test } from "./fixtures";

// PG-8: two people editing one draft. Whoever saves second, from a copy older than the first one's save, is refused
// with a clear message and a way to reload; nothing the first one saved is lost.
test("PG-8: a form saved over someone else's newer save is refused, and reloads to theirs", async ({ page, context }) => {
  const slug = `conflict-${Date.now().toString(36)}`;
  await page.goto("/admin/content/category/new");
  await page.getByLabel("Name", { exact: true }).fill("Conflict lamps");
  await page.getByLabel("Slug", { exact: true }).fill(slug);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/category\/[\w-]{8,}$/);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.getByLabel("Name", { exact: true })).toHaveValue("Conflict lamps");

  await page.getByLabel("Name", { exact: true }).fill("Lamps, by Ada");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toHaveText("Draft saved");

  await other.getByLabel("Name", { exact: true }).fill("Lamps, by Grace");
  await other.getByRole("button", { name: "Save draft" }).click();
  const conflict = other.getByRole("alert").filter({ hasText: "Someone else saved this" });
  await expect(conflict).toBeVisible();
  await expect(other.getByRole("status")).toHaveText("Changed elsewhere");
  // Publishing the stale copy is refused the same way. Its answer is waited for, so it can't arrive after the reload.
  const answered = other.waitForResponse((response) => response.url().includes("/_server") && response.request().method() === "POST");
  await other.getByRole("button", { name: "Publish", exact: true }).click();
  await answered;
  await expect(conflict).toBeVisible();
  await conflict.getByRole("button", { name: "Reload" }).click();
  await expect(other.getByLabel("Name", { exact: true })).toHaveValue("Lamps, by Ada");
  await expect(conflict).toBeHidden();
  // From the reloaded copy, saving works again.
  await other.getByLabel("Name", { exact: true }).fill("Lamps, by Ada and Grace");
  await other.getByRole("button", { name: "Save draft" }).click();
  await expect(other.getByRole("status")).toHaveText("Draft saved");
});

test("PG-8: the page editor stops saving over a newer save, says so, and reloads", async ({ page, context }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(`Two editors ${Date.now().toString(36)}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  const other = await context.newPage();
  await other.goto(page.url());
  const title = (where: typeof page) => where.getByRole("tab", { name: "Page" });
  for (const where of [page, other]) {
    await expect(where.locator(".cms-save-state")).toHaveText("No changes");
    await title(where).click();
  }

  await page.getByLabel("Title", { exact: true }).fill("Saved first");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.locator(".cms-save-state")).toHaveText("Draft saved");

  await other.getByLabel("Title", { exact: true }).fill("Saved second");
  await other.getByRole("button", { name: "Save draft" }).click();
  await expect(other.locator(".cms-save-state")).toHaveText("Changed elsewhere");
  const conflict = other.getByRole("alert").filter({ hasText: "Someone else saved this page" });
  await conflict.getByRole("button", { name: "Reload" }).click();
  await expect(other.locator(".cms-save-state")).toHaveText("No changes");
  await title(other).click();
  await expect(other.getByLabel("Title", { exact: true })).toHaveValue("Saved first");
});
