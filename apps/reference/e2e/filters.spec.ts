import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// FILTER and URL (v9 3.2, 3.4): the one list's filter, its view in the address, and saved searches. As the designer, so
// the searches saved here aren't the ones lists.spec.ts saves as the admin. Only the seeded products are matched: the
// other specs add and remove products of their own, in no category or, as content.spec.ts's Umbrella, priced over 25.
test.describe.configure({ mode: "serial" });

const asDesigner = (page: Page) => page.context().request.post("/admin/login", { form: { username: "designer", password: "designer" } });
const savePreference = async (page: Page, key: string, value: unknown) => {
  const response = await page.request.post("/admin/api/savePreference", { headers: { "x-cms-editor": "1" }, data: { args: [key, value] } });
  expect(response.ok(), `savePreference ${key}`).toBe(true);
};
// The list saves a preference without waiting for it: the test waits for its answer before it leaves the page.
const saving = (page: Page, key: string) =>
  page.waitForResponse((response) => response.url().endsWith("/admin/api/savePreference") && (response.request().postData() ?? "").includes(`"${key}"`));
const names = (page: Page) => page.locator("tbody tr td:nth-child(2)");
const status = (page: Page) => page.locator(".cms-pager").getByRole("status");

test.beforeEach(async ({ page }) => {
  await asDesigner(page);
  await savePreference(page, "list.saved.product", []);
  await savePreference(page, "list.columns.product", []);
});

test("FILTER-5, FILTER-2, COND-1, COND-2, COND-3, COND-4, COND-5: Add filter adds a condition set where it stands, all of or any of is asked at two, Add group adds one level down, with the keyboard alone", async ({ page }) => {
  await page.goto("/admin/content/product?sort=name");
  const filters = page.getByRole("group", { name: "Filter" });
  const rows = filters.locator(".cms-filter-row");

  // Add filter is the one way to start; the new condition's column has the focus, and the keyboard sets the rest.
  await expect(page.getByRole("button", { name: "Add group" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add filter" }).focus();
  await page.keyboard.press("Enter");
  const column = rows.first().getByRole("combobox", { name: "Column" });
  await expect(column).toBeFocused();
  await column.selectOption("price");
  await page.keyboard.press("Tab");
  const comparison = rows.first().getByRole("combobox", { name: "Comparison" });
  await expect(comparison).toBeFocused();
  await expect(comparison.locator("option")).toHaveText(["is", "is below", "is above", "is between", "is empty"]);
  await comparison.selectOption("between");
  await page.keyboard.press("Tab");
  await expect(rows.first().getByRole("spinbutton", { name: "Price, from" })).toBeFocused();
  await page.keyboard.type("10");
  await page.keyboard.press("Tab");
  await page.keyboard.type("20");
  await page.keyboard.press("Enter");
  await expect(filters.getByRole("group", { name: "Price is between 10 and 20", exact: true })).toBeVisible();
  await expect(names(page)).toHaveText(["Backpack", "Mug", "Poster", "Socks", "Tote", "Water bottle"]);
  await expect(status(page)).toHaveText("1–6 of 6");
  // One condition: nothing to match all of or any of yet.
  await expect(page.getByRole("combobox", { name: "Match", exact: true })).toHaveCount(0);

  // A reference is chosen in the entry picker (COND-5).
  await page.getByRole("button", { name: "Add filter" }).click();
  await rows.nth(1).getByRole("combobox", { name: "Column" }).selectOption("category");
  await rows.nth(1).getByRole("button", { name: "Category: choose…" }).click();
  const picker = page.getByRole("dialog", { name: "Filter by category" });
  await picker.getByRole("checkbox", { name: "Select Travel" }).check();
  await picker.getByRole("button", { name: "Choose", exact: true }).click();
  await expect(picker).toHaveCount(0);
  await expect(names(page)).toHaveText(["Backpack", "Poster", "Tote"]);
  // The address is written as it was before (COND-4).
  await expect(page).toHaveURL(/\?f=price\.between%3A10\.\.20&f=category\.anyOf%3Acat-travel&sort=name$/);
  await page.getByRole("combobox", { name: "Match", exact: true }).selectOption("any");
  await expect(status(page)).toHaveText(/of (9|1\d)$/);
  await page.getByRole("combobox", { name: "Match", exact: true }).selectOption("all");

  // A group, any of whose conditions may hold: price and category and (Tote or Poster).
  await filters.getByRole("button", { name: "Add group" }).click();
  const group = filters.getByRole("group", { name: "Group" });
  await expect(group.getByRole("combobox", { name: "Group match" })).toHaveValue("any");
  const inGroup = group.locator(".cms-filter-row");
  await expect(inGroup.first().getByRole("combobox", { name: "Column" })).toBeFocused();
  await inGroup.first().getByRole("combobox", { name: "Column" }).selectOption("name");
  await inGroup.first().getByRole("combobox", { name: "Comparison" }).selectOption("is");
  await inGroup.first().getByRole("textbox", { name: "Name" }).fill("Tote");
  await page.keyboard.press("Enter");
  await group.getByRole("button", { name: "Add to group" }).focus();
  await page.keyboard.press("Enter");
  await inGroup.nth(1).getByRole("combobox", { name: "Column" }).selectOption("name");
  await inGroup.nth(1).getByRole("combobox", { name: "Comparison" }).selectOption("startsWith");
  await inGroup.nth(1).getByRole("textbox", { name: "Name" }).focus();
  await page.keyboard.type("Post");
  await page.keyboard.press("Enter");
  await expect(group.getByRole("group", { name: /^Name / })).toHaveCount(2);
  await expect(names(page)).toHaveText(["Poster", "Tote"]);
  // Deeper isn't offered: a group has no group of its own to add.
  await expect(group.getByRole("button", { name: "Add group" })).toHaveCount(0);

  // A condition is changed where it stands, and removed by its own control.
  await rows.first().getByRole("combobox", { name: "Comparison" }).selectOption("after");
  await rows.first().getByRole("spinbutton", { name: "Price" }).fill("18");
  await page.keyboard.press("Enter");
  await expect(names(page)).toHaveText(["Tote"]);
  await filters.getByRole("button", { name: "Remove “Price is above 18”" }).click();
  await expect(filters.getByRole("group", { name: /^Price/ })).toHaveCount(0);
  await filters.getByRole("button", { name: "Clear" }).click();
  await expect(filters).toHaveCount(0);
  await expect(page).toHaveURL(/\/admin\/content\/product\?sort=name$/);
});

test("URL-1 to URL-4: the whole view is in the address, Back and Forward move between views, and an entry's way back returns to it", async ({ page }) => {
  await page.goto("/admin/content/product");
  const search = page.getByRole("searchbox", { name: "Search products" });
  const before = await page.evaluate(() => history.length);
  // Typing adds one history entry for the words, not one a letter.
  await search.pressSequentially("ug");
  await expect(page).toHaveURL(/\?q=ug$/);
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
  await page.getByRole("button", { name: "price" }).click();
  await expect(page).toHaveURL(/\?q=ug&sort=price$/);
  await page.goBack();
  await expect(page).toHaveURL(/\?q=ug$/);
  await expect(page.getByRole("columnheader", { name: "price" })).toHaveAttribute("aria-sort", "none");
  await page.goBack();
  await expect(search).toHaveValue("");
  await page.goForward();
  await expect(search).toHaveValue("ug");

  // An address made earlier opens the same view, at the same page size (TABLE-3); a simple filter reads as it was meant.
  const view = "/admin/content/product?f=category.anyOf:cat-travel,cat-kitchen&f=price.before:25&sort=price.desc&size=25";
  await page.goto(view);
  // Each condition is drawn where it can be changed (COND-4).
  const filter = page.getByRole("group", { name: "Filter" });
  await expect(filter.getByRole("group", { name: "Category is any of: Travel, Kitchen", exact: true }).getByRole("button", { name: "Category: Travel, Kitchen. Change…" })).toBeVisible();
  await expect(filter.getByRole("group", { name: "Price is below 25", exact: true }).getByRole("spinbutton", { name: "Price" })).toHaveValue("25");
  await expect(names(page).nth(10)).toHaveText("Pen");
  await expect(names(page).nth(11)).toHaveText("Notebook");
  await expect(status(page)).toHaveText("1–12 of 12");
  await page.getByRole("link", { name: "Pen", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Edit product" })).toBeVisible();
  await page.goBack();
  await expect(names(page).nth(11)).toHaveText("Notebook");
  // The form's own way back returns to that view too.
  await page.getByRole("link", { name: "Notebook", exact: true }).click();
  await page.getByRole("link", { name: "← Product" }).click();
  await expect(page).toHaveURL((url) => url.pathname + url.search === view);
  await expect(status(page)).toHaveText("1–12 of 12");

  // A part of an address that can't be read any more is left out, and the list says so.
  await page.goto("/admin/content/product?f=weight.after:3&f=name.is:Mug");
  await expect(page.getByRole("note")).toHaveText("Couldn't use part of this view, so it was left out: weight after 3.");
  await expect(names(page)).toHaveText(["Mug"]);
});

test("FILTER-6 and FILTER-8: a saved search keeps the whole view, older ones still work, and a filter that matches nothing offers to take back its last condition", async ({ page }) => {
  // One saved before filters: the words and the order.
  await savePreference(page, "list.saved.product", [{ name: "Bottles", search: "bott", field: "price", direction: "desc" }]);
  await page.goto("/admin/content/product?f=category.anyOf:cat-travel&sort=price.desc");
  await expect(page.locator("thead th")).toHaveText([/^$/, /^name/i, /^slug/i, /^price/i, /^description/i, /^Last changed/, /^Status/]);
  await page.getByRole("button", { name: "Columns" }).click();
  const columnsSaved = saving(page, "list.columns.product");
  await page.getByRole("listbox", { name: "Columns" }).getByRole("option", { name: "Slug" }).click();
  expect((await columnsSaved).ok()).toBe(true);
  await page.keyboard.press("Escape");
  const searchSaved = saving(page, "list.saved.product");
  await page.getByRole("button", { name: "Save search" }).click();
  expect((await searchSaved).ok()).toBe(true);
  const saved = page.getByRole("navigation", { name: "Saved searches" });
  await expect(saved.getByRole("button", { name: "Category is Travel", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/admin/content/product");
  await saved.getByRole("button", { name: "Bottles", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search products" })).toHaveValue("bott");
  await expect(names(page)).toHaveText(["Water bottle"]);
  await saved.getByRole("button", { name: "Category is Travel", exact: true }).click();
  await expect(page).toHaveURL(/f=category\.anyOf%3Acat-travel&sort=price\.desc&cols=name%2Cprice%2Cdescription%2C%24updatedAt$/);
  await expect(page.locator("thead th")).toHaveText([/^$/, /^name/i, /^price/i, /^description/i, /^Last changed/, /^Status/]);
  await expect(names(page).first()).toHaveText("Lanyard");

  // Nothing matches: it says so plainly, and takes back the last condition.
  await page.goto("/admin/content/product?f=category.anyOf:cat-travel&f=name.contains:Zz");
  await expect(page.locator("tbody")).toContainText("No entries match");
  await page.locator("tbody").getByRole("button", { name: "Remove “Name contains “Zz””" }).click();
  await expect(status(page)).toHaveText("1–7 of 7");
  await savePreference(page, "list.saved.product", []);
  await savePreference(page, "list.columns.product", []);
});

test("FILTER-4 and FILTER-3: the page list is the same list, its page type a condition like any other, and no list loads every page", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/admin/api/")) asked.push(new URL(request.url()).pathname);
  });
  await page.goto("/admin");
  await page.getByRole("combobox", { name: "Page type" }).selectOption("blogPage");
  const filters = page.getByRole("group", { name: "Filter" });
  await expect(filters.getByRole("group", { name: "Page type is Blog page", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\?f=%24type\.anyOf%3AblogPage$/);
  await page.getByRole("button", { name: "Add filter" }).click();
  const adding = filters.locator(".cms-filter-row").nth(1);
  await expect(adding.getByRole("combobox", { name: "Column" }).locator("option")).toContainText(["Title", "Address", "Status", "Last changed", "Published on", "Page type"]);
  await adding.getByRole("combobox", { name: "Column" }).selectOption("path");
  await adding.getByRole("combobox", { name: "Comparison" }).selectOption("startsWith");
  await adding.getByRole("textbox", { name: "Address" }).fill("/blog/");
  await page.keyboard.press("Enter");
  await expect(page.locator("tbody tr").first()).toContainText("/blog/");
  for (const address of await page.locator("tbody tr td:nth-child(3)").allTextContents()) expect(address.startsWith("/blog/")).toBe(true);
  // Sorted by a column, then back to the tree's order.
  await page.getByRole("button", { name: "Title" }).click();
  await page.getByRole("button", { name: "Title" }).click();
  await page.getByRole("button", { name: "Title" }).click();
  await expect(page.getByRole("columnheader", { name: "Title" })).toHaveAttribute("aria-sort", "none");
  // The bulk actions are the same as a type's.
  await page.getByRole("checkbox", { name: "Select every page shown" }).check();
  await expect(page.getByRole("toolbar", { name: "Selected pages" })).toBeVisible();
  expect(asked.filter((path) => path.endsWith("/listPages"))).toEqual([]);
  expect(asked.filter((path) => path.endsWith("/listView")).length).toBeGreaterThan(2);
});

test("SMALL-9: a menu with room doesn't scroll, and one that scrolls shows there is more", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1100 });
  await page.goto("/admin/content/product");
  const menu = page.getByRole("dialog", { name: "Columns" });
  const read = () => menu.evaluate((panel) => ({ scrolls: panel.scrollHeight > panel.clientHeight + 1, more: panel.dataset.more ?? "" }));
  await page.getByRole("button", { name: "Columns" }).click();
  await expect(menu.getByRole("option").first()).toBeVisible();
  expect(await read()).toEqual({ scrolls: false, more: "" });
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 1400, height: 300 });
  await page.getByRole("button", { name: "Columns" }).click();
  await expect(menu).toHaveAttribute("data-more", /below/);
  await menu.evaluate((panel) => panel.scrollTo({ top: 0 }));
  await expect(menu).toHaveAttribute("data-more", "below");
  expect((await read()).scrolls).toBe(true);
  await menu.evaluate((panel) => panel.scrollTo({ top: panel.scrollHeight }));
  await expect(menu).toHaveAttribute("data-more", "above");
});
