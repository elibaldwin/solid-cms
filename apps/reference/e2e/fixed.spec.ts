import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// LOCK-1 to LOCK-3: a set-once field is given when the entry is made and reads as fixed after; a system field isn't
// asked for and reads as fixed; a copy asks for its own set-once values.
test.describe.configure({ mode: "serial" });

const row = (page: Page, title: string) => page.getByRole("row").filter({ has: page.getByRole("link", { name: title, exact: true }) });

test("LOCK-1 and LOCK-2: an author's handle is asked for when they are made and is fixed after; their count of posts is never asked for", async ({ page }) => {
  await page.goto("/admin/content/author/new");
  await expect(page.getByRole("heading", { name: "New author" })).toBeVisible();
  const handle = page.getByLabel("Handle", { exact: true });
  await expect(handle).toBeEditable();
  const help = page.getByText("The end of the author's address, as in /authors/ada. Can't be changed once the entry is made.");
  await expect(help).toBeVisible();
  // The note starts a line of its own, whatever the help ends with.
  expect(await help.evaluate((element) => (element as HTMLElement).innerText)).toBe("The end of the author's address, as in /authors/ada.\nCan't be changed once the entry is made.");
  await expect(page.getByText("Posts", { exact: true })).toHaveCount(0);
  await page.getByLabel("Name", { exact: true }).fill("Kai");
  await handle.fill("kaiw");
  await page.getByRole("button", { name: "Create" }).click();

  // Once made, both read as fixed: the value as text, no input, and why.
  await expect(page.getByRole("heading", { name: /Edit/ })).toBeVisible();
  const fixed = page.locator(".cms-fixed");
  await expect(fixed).toHaveCount(2);
  await expect(fixed.filter({ hasText: "Handle" })).toContainText("kaiw");
  await expect(fixed.filter({ hasText: "Handle" })).toContainText("Set when the entry was made.");
  await expect(fixed.filter({ hasText: "Posts" })).toContainText("Not set");
  await expect(fixed.filter({ hasText: "Posts" })).toContainText("Filled in by the site.");
  await expect(page.getByRole("textbox", { name: "Handle" })).toHaveCount(0);

  // The server refuses a change from the editor, whatever the form shows.
  const id = decodeURIComponent(new URL(page.url()).pathname.split("/").pop()!);
  const save = await page.request.post("/admin/api/saveDraft", { headers: { "x-cms-editor": "1" }, data: { args: [id, { name: "Kai", handle: "kai" }] } });
  expect(JSON.stringify(await save.json())).toContain("can't be changed after the entry is made");

  // Found by a search as any field is.
  await page.goto("/admin/content/author");
  await page.getByRole("searchbox", { name: "Search author" }).fill("kaiw");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("link", { name: "Kai" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete “Kai”?" }).getByRole("button", { name: "Delete author" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/author/);
});

test("LOCK-1 and LOCK-3: a page's set-once field reads as fixed in its Page tab, and a copy asks for its own", async ({ page }) => {
  await page.goto("/admin/pages/page-product-mug");
  await page.getByRole("tab", { name: "Page" }).click();
  const feed = page.locator(".cms-fixed").filter({ hasText: "Feed ID" });
  await expect(feed).toContainText("FEED-MUG");
  await expect(feed).toContainText("Set when the entry was made.");
  await expect(page.getByRole("textbox", { name: "Feed ID" })).toHaveCount(0);

  await page.goto("/admin/pages");
  await page.getByRole("searchbox", { name: "Search pages" }).fill("/products/mug");
  // The list redraws once the search has answered: the menu is opened after that.
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await row(page, "Mug").getByRole("button", { name: "Actions for Mug" }).click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  const dialog = page.getByRole("dialog", { name: "Duplicate “Mug”" });
  await expect(dialog).toContainText("The copy needs its own values for these. They can't be changed once it is made.");
  await expect(dialog.getByLabel("Feed ID", { exact: true })).toHaveValue("");
  await dialog.getByLabel("Feed ID", { exact: true }).fill("FEED-MUG-2");
  await dialog.getByRole("button", { name: "Duplicate" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("searchbox", { name: "Search pages" }).fill("mug-copy");
  await expect(row(page, "Mug (copy)")).toBeVisible();

  await row(page, "Mug (copy)").getByRole("link", { name: "Mug (copy)" }).click();
  await page.getByRole("tab", { name: "Page" }).click();
  await expect(page.locator(".cms-fixed").filter({ hasText: "Feed ID" })).toContainText("FEED-MUG-2");

  await page.goto("/admin/pages");
  await page.getByRole("searchbox", { name: "Search pages" }).fill("mug-copy");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await row(page, "Mug (copy)").getByRole("button", { name: "Actions for Mug (copy)" }).click();
  await page.getByRole("menuitem", { name: "Delete…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete page" }).click();
  await expect(row(page, "Mug (copy)")).toHaveCount(0);
});
