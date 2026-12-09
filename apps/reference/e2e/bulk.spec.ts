import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// BULK (v9 3.9): deleting several at once, behind a warning that is hard to pass by accident. Each test makes its own
// entries, named for the run, and deletes only those: notices and authors, which no other test counts. The reference
// app asks for the count above three (its config). Deleting what is used only by others in the batch is the host's test.
test.describe.configure({ mode: "serial" });
const run = Date.now().toString(36);
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: { ok?: boolean; id?: string } }).value;
};
async function make(request: APIRequestContext, type: string, data: Record<string, unknown>) {
  const made = await call(request, "createEntry", type, data);
  expect(made.ok).toBe(true);
  return made.id!;
}
const notice = (request: APIRequestContext, title: string) => make(request, "notice", { title });
const rows = (page: Page) => page.locator("tbody tr");
async function selectAll(page: Page, list: string, words: string, count: number) {
  await page.goto(`/admin/content/${list}?q=${encodeURIComponent(words)}`);
  await expect(rows(page)).toHaveCount(count);
  await page.getByRole("checkbox", { name: "Select every entry shown" }).check();
  await page.getByRole("toolbar", { name: "Selected entries" }).getByRole("button", { name: "Delete…" }).click();
}

test("BULK-1 and BULK-2: Delete joins the selected entries' actions, behind a warning that names them; Enter and Escape cancel", async ({ page }) => {
  const request = page.request;
  const ids = [await notice(request, `Kettle ${run} a`), await notice(request, `Kettle ${run} b`), await notice(request, `Kettle ${run} c`)];
  await call(request, "publishEntries", ids.slice(0, 2));
  await selectAll(page, "notice", `Kettle ${run}`, 3);
  const dialog = page.getByRole("dialog", { name: "Delete 3 notices?" });
  // How many, of which type, each by name, how many leave the site, and that it can't be undone.
  await expect(dialog).toContainText("This deletes 3 notices.");
  const named = dialog.getByRole("list", { name: "Entries to delete" }).getByRole("listitem");
  await expect(named).toHaveCount(3);
  expect((await named.allTextContents()).sort()).toEqual([`Kettle ${run} a`, `Kettle ${run} b`, `Kettle ${run} c`]);
  await expect(dialog).toContainText("2 of them are published, so they will leave the site.");
  await expect(dialog.getByRole("note")).toContainText("This can't be undone");
  // The destructive button names the action and the count, and isn't where the focus starts.
  const confirm = dialog.getByRole("button", { name: "Delete 3 notices" });
  await expect(confirm).toHaveAttribute("data-variant", "danger");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(rows(page)).toHaveCount(3);
  await page.getByRole("toolbar", { name: "Selected entries" }).getByRole("button", { name: "Delete…" }).click();
  await expect(confirm).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(rows(page)).toHaveCount(3);

  await page.getByRole("toolbar", { name: "Selected entries" }).getByRole("button", { name: "Delete…" }).click();
  await confirm.click();
  const done = page.getByRole("dialog", { name: "Deleted" });
  await expect(done).toContainText("Deleted 3 notices.");
  await done.getByRole("button", { name: "Done" }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("No entries");
});

test("BULK-2: above the config's threshold the count is typed to confirm, and the first few are named", async ({ page }) => {
  const request = page.request;
  for (const letter of ["a", "b", "c", "d", "e", "f", "g"]) await notice(request, `Ladle ${run} ${letter}`);
  await selectAll(page, "notice", `Ladle ${run}`, 7);
  const dialog = page.getByRole("dialog", { name: "Delete 7 notices?" });
  await expect(dialog.getByRole("list", { name: "Entries to delete" }).getByRole("listitem")).toHaveCount(6);
  await expect(dialog.getByRole("list", { name: "Entries to delete" })).toContainText("and 2 more");
  await expect(dialog).toContainText("None of them is published.");
  const confirm = dialog.getByRole("button", { name: "Delete 7 notices" });
  await expect(confirm).toBeDisabled();
  const typed = dialog.getByRole("textbox", { name: "Type 7 to confirm" });
  await typed.fill("6");
  await expect(confirm).toBeDisabled();
  // Enter in the box cancels too.
  await typed.fill("7");
  await expect(confirm).toBeEnabled();
  await typed.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(rows(page)).toHaveCount(7);
  await page.getByRole("toolbar", { name: "Selected entries" }).getByRole("button", { name: "Delete…" }).click();
  await typed.fill("7");
  await confirm.click();
  await expect(page.getByRole("dialog", { name: "Deleted" })).toContainText("Deleted 7 notices.");
});

test("BULK-2 and BULK-3: one something else uses is kept, and said with what uses it", async ({ page }) => {
  const request = page.request;
  const used = await make(request, "author", { name: `Pantry ${run} used` });
  await make(request, "author", { name: `Pantry ${run} free` });
  const body = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Jars." }] }] };
  await make(request, "blogPost", { title: `Jar ${run}`, slug: `jar-${run}`, body, author: used });
  await selectAll(page, "author", `Pantry ${run}`, 2);
  await page.getByRole("dialog", { name: "Delete 2 authors?" }).getByRole("button", { name: "Delete 2 authors" }).click();
  const done = page.getByRole("dialog", { name: "Deleted" });
  await expect(done).toContainText("Deleted 1 author.");
  await expect(done.getByRole("note")).toContainText("1 is still referenced, so it can't be deleted");
  await expect(done.getByRole("list", { name: `“Pantry ${run} used” is referenced in/on:` }).getByRole("listitem")).toContainText(`Jar ${run}`);
  await done.getByRole("button", { name: "Done" }).click();
  await expect(rows(page)).toHaveCount(1);
  // Once the action is done, nothing stays selected, what was kept included (SEL-2).
  await expect(page.getByRole("checkbox", { name: `Select Pantry ${run} used` })).not.toBeChecked();
});

test("BULK-3: a deleted page takes the redirects that led to it, as deleting it alone does", async ({ page }) => {
  const request = page.request;
  const made = await call(request, "createPage", "landingPage", { title: `Bulk page ${run}`, path: `/bulk-page-${run}` });
  expect(made.ok).toBe(true);
  await call(request, "publishEntries", [made.id]);
  await call(request, "addRedirect", `/bulk-old-${run}`, { page: made.id });
  expect((await request.get(`/bulk-old-${run}`, { maxRedirects: 0 })).status()).toBe(301);
  await page.goto(`/admin?q=${encodeURIComponent(`Bulk page ${run}`)}`);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Select every page shown" }).check();
  await page.getByRole("toolbar", { name: "Selected pages" }).getByRole("button", { name: "Delete…" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete 1 page?" });
  await expect(dialog).toContainText("1 of them is published, so it will leave the site.");
  await expect(dialog.getByRole("note")).toContainText("Addresses that lead to them are removed too.");
  await dialog.getByRole("button", { name: "Delete 1 page" }).click();
  await expect(page.getByRole("dialog", { name: "Deleted" })).toContainText("Deleted 1 page.");
  expect((await request.get(`/bulk-old-${run}`, { maxRedirects: 0 })).status()).toBe(404);
});
