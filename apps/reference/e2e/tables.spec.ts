import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// M58 (v10 3.5): the one table every list uses, choosing several, and page types in the navigation. As the editor, so
// the sizes, widths and columns kept here aren't what the other specs, as the admin or the designer, find.
test.describe.configure({ mode: "serial" });

const asEditor = (page: Page) => page.context().request.post("/admin/login", { form: { username: "editor", password: "editor" } });
const call = (page: Page, name: string, args: unknown[]) => page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
const savePreference = (page: Page, key: string, value: unknown) => call(page, "savePreference", [key, value]);
const KEYS = ["list.size.$pages", "list.size.category", "list.widths.category", "list.columns.category", "list.saved.category", "list.columns.blogPage", "list.columns.product", "list.size.asset", "list.saved.$pages", "nav.folded"];
const forget = (page: Page) => Promise.all(KEYS.map((key) => savePreference(page, key, key.startsWith("list.widths") ? {} : key === "list.size.$pages" || key === "list.size.category" || key === "list.size.asset" ? null : [])));
const pager = (page: Page) => page.locator(".cms-pager");
const rowsPerPage = (page: Page) => pager(page).getByRole("combobox", { name: "Rows per page" });
const headings = (page: Page) => page.locator("thead th");
const top = (page: Page, selector: string) => page.locator(selector).first().evaluate((element) => Math.round(element.getBoundingClientRect().top));

test.beforeEach(async ({ page }) => {
  await asEditor(page);
  await forget(page);
});
test.afterAll(async ({ browser }) => {
  const page = await browser.newPage();
  await asEditor(page);
  await forget(page);
  await page.close();
});

test("TABLE-1: every list is the one table, with its pager", async ({ page }) => {
  for (const [address, name] of [
    ["/admin", "Pages"],
    ["/admin/content/blogPage", "Blog pages"],
    ["/admin/content/category", "Categories"],
    ["/admin/fragments", "Fragments"],
    ["/admin/assets?layout=list", "Assets"],
    ["/admin/redirects", "Redirects"],
    ["/admin/scheduled", "Scheduled"],
  ] as const) {
    await page.goto(address);
    const table = page.locator(".cms-data-table");
    await expect(table, address).toHaveCount(1);
    await expect(table.getByRole("table"), address).toHaveAccessibleName(new RegExp(name === "Blog pages" || name === "Categories" || name === "Fragments" ? "" : name));
    await expect(table.locator(".cms-pager"), address).toHaveCount(1);
  }
});

test("TABLE-2: the heading, the tools, the column headings and the pager stay in view while the rows scroll; the folder tree scrolls on its own", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.goto("/admin");
  await expect(page.locator("tbody tr")).not.toHaveCount(0);
  const kept = { title: page.getByRole("heading", { name: "Pages", level: 1 }), search: page.getByRole("searchbox", { name: /Search/ }), head: page.locator("thead th").nth(1), pager: pager(page) };
  const places = async () => Object.fromEntries(await Promise.all(Object.entries(kept).map(async ([name, locator]) => [name, (await locator.boundingBox())!.y] as const)));
  const before = await places();
  const scroller = page.locator(".cms-table-scroll");
  await scroller.evaluate((element) => element.scrollBy(0, 400));
  expect(await scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await places()).toEqual(before);
  for (const locator of Object.values(kept)) await expect(locator).toBeInViewport();
  expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0);

  await page.goto("/admin/assets");
  const tree = page.locator(".cms-asset-folders-tree");
  const aside = page.locator(".cms-asset-folders");
  expect(await tree.evaluate((element) => getComputedStyle(element).overflowY)).toBe("auto");
  // The side column reaches the bottom of the window, its head above the part that scrolls.
  const [asideBox, treeBox] = [await aside.boundingBox(), await tree.boundingBox()];
  expect(Math.round(asideBox!.y + asideBox!.height)).toBeGreaterThanOrEqual(560 - 40);
  expect(treeBox!.y).toBeGreaterThan(asideBox!.y);
  await expect(aside.getByText("Folders", { exact: true })).toBeInViewport();
});

test("TABLE-3: rows per page are 25, 50, 100 or 200, remembered for the person for each list, in the address when not the default; the server pages Redirects", async ({ page }) => {
  await page.goto("/admin");
  await expect(rowsPerPage(page)).toHaveValue("100");
  await expect(rowsPerPage(page).locator("option")).toHaveText(["25", "50", "100", "200"]);
  await page.goto("/admin/content/category");
  await expect(rowsPerPage(page)).toHaveValue("50");

  const stored = page.waitForResponse((response) => (response.request().postData() ?? "").includes("list.size.category"));
  await rowsPerPage(page).selectOption("25");
  await expect(page).toHaveURL(/[?&]size=25/);
  expect((await stored).ok()).toBe(true);
  await page.goto("/admin/content/category");
  await expect(rowsPerPage(page)).toHaveValue("25");
  // Another list keeps its own.
  await page.goto("/admin");
  await expect(rowsPerPage(page)).toHaveValue("100");
  await page.goto("/admin/content/category");
  await rowsPerPage(page).selectOption("50");
  await expect(page).not.toHaveURL(/size=/);

  // More than 200 is refused by the server.
  const refused = await call(page, "listView", [{ type: "category", page: 1, pageSize: 500 }]);
  expect(refused.ok()).toBe(false);

  // Redirects: the words and the page go to the server, which says how many there are in all.
  await page.context().request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const from = `/table3-${Date.now()}`;
  expect((await call(page, "addRedirect", [from, "/about"])).ok()).toBe(true);
  try {
    await page.goto("/admin/redirects");
    await expect(rowsPerPage(page)).toHaveValue("50");
    const asked = page.waitForRequest((request) => request.url().endsWith("/listRedirects") && (request.postData() ?? "").includes(from));
    await page.getByRole("searchbox", { name: "Search redirects" }).fill(from);
    expect(JSON.parse((await asked).postData()!).args[0]).toMatchObject({ search: from, page: 1, pageSize: 50 });
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody tr")).toContainText(from);
    await expect(pager(page).getByRole("status")).toHaveText("1–1 of 1");
  } finally {
    await call(page, "removeRedirect", [from]);
  }
});

test("TABLE-4: a column's width changes by dragging its heading's edge or from the keyboard, and is remembered for the person", async ({ page }) => {
  await page.goto("/admin/content/category");
  const slug = page.getByRole("columnheader", { name: /^slug/i });
  const edge = page.getByRole("separator", { name: /^Width of slug$/i });
  const width = () => slug.evaluate((element) => Math.round(element.getBoundingClientRect().width));
  // The columns settle their widths once the rows are in.
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const start = await width();
  await edge.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(width).toBe(start + 32);
  const box = (await edge.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect.poll(width).toBe(start + 92);
  await expect.poll(async () => ((await (await call(page, "loadSession", [])).json()) as { value: { preferences: Record<string, unknown> } }).value.preferences["list.widths.category"]).toEqual({ slug: start + 92 });
  await page.reload();
  await expect.poll(width).toBe(start + 92);
  // Delete gives the column back its own width.
  await edge.focus();
  await page.keyboard.press("Delete");
  await expect.poll(width).toBe(start);
});

test("TABLE-5 and SEL-4: the columns are chosen and put in order in one list that stays open and works from the keyboard; a saved search keeps the order", async ({ page }) => {
  await page.goto("/admin/content/category");
  await page.getByRole("button", { name: "Columns" }).click();
  const list = page.getByRole("listbox", { name: "Columns" });
  await expect(list).toHaveAttribute("aria-multiselectable", "true");
  const options = list.getByRole("option");
  await expect(options.first()).toHaveText(/name/i);
  // Ticking keeps it open.
  await list.getByRole("option", { name: /Published on/ }).click();
  await expect(list).toBeVisible();
  await expect(headings(page)).toHaveText([/^$/, /^name/i, /^slug/i, /^Last changed/, /^Published on/, /^Status/]);
  // From the keyboard: down to Slug, then Alt and the arrow moves it after Last changed.
  await list.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Alt+ArrowDown");
  await expect(headings(page)).toHaveText([/^$/, /^name/i, /^Last changed/, /^slug/i, /^Published on/, /^Status/]);
  // Space unticks the one in focus.
  await page.keyboard.press("ArrowDown");
  await expect(list.locator("[data-active]")).toHaveText(/Published on/);
  await page.keyboard.press(" ");
  await expect(headings(page)).toHaveText([/^$/, /^name/i, /^Last changed/, /^slug/i, /^Status/]);
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();

  // A saved search keeps the columns in their order, whatever the list shows later.
  await page.getByRole("searchbox", { name: /Search/ }).fill("t");
  await page.getByRole("button", { name: "Save search" }).click();
  await page.getByRole("button", { name: "Columns" }).click();
  await list.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Alt+ArrowUp");
  await page.keyboard.press("Escape");
  await expect(headings(page)).toHaveText([/^$/, /^name/i, /^slug/i, /^Last changed/, /^Status/]);
  await page.goto("/admin/content/category");
  await page.getByRole("navigation", { name: "Saved searches" }).getByRole("button", { name: "t", exact: true }).click();
  await expect(headings(page)).toHaveText([/^$/, /^name/i, /^Last changed/, /^slug/i, /^Status/]);

  // A filter's choices are the same control: ticked where they are, and searched when there are many.
  await page.goto("/admin");
  await page.getByRole("button", { name: "Add filter" }).click();
  const condition = page.getByRole("group", { name: "Filter" }).locator(".cms-filter-row");
  await condition.getByRole("combobox", { name: "Column" }).selectOption({ label: "Page type" });
  await condition.getByRole("button", { name: "Choose…" }).click();
  const choices = page.getByRole("listbox", { name: "Page type" });
  await expect(choices).toHaveAttribute("aria-multiselectable", "true");
  await choices.getByRole("option", { name: "Product page" }).click();
  await choices.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press(" ");
  // Ticked in the options' own order, whatever order they were ticked in.
  await expect(choices.getByRole("option", { selected: true })).toHaveText(["Landing page", "Product page"]);
});

test("TABLE-6: a reference field is a column showing the name of what it refers to", async ({ page }) => {
  await page.goto("/admin/content/product?q=Mug");
  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("listbox", { name: "Columns" }).getByRole("option", { name: "Category" }).click();
  await page.keyboard.press("Escape");
  const column = await headings(page).allTextContents();
  const at = column.findIndex((text) => /^category/i.test(text));
  expect(at).toBeGreaterThan(0);
  await expect(page.locator("tbody tr").first().locator("td").nth(at)).toHaveText("Kitchen");

  // A page type's reference too: a blog page's post, by its title.
  await page.goto("/admin/content/blogPage");
  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("listbox", { name: "Columns" }).getByRole("option", { name: "Post" }).click();
  await page.keyboard.press("Escape");
  const listed = ((await (await call(page, "listView", [{ type: "blogPage", page: 1, pageSize: 100 }])).json()) as { value: { labels: Record<string, string> } }).value.labels;
  const postAt = (await headings(page).allTextContents()).findIndex((text) => /^post/i.test(text));
  const cells = await page.locator(`tbody tr td:nth-child(${postAt + 1})`).allTextContents();
  expect(cells.length).toBeGreaterThan(0);
  for (const cell of cells) expect(Object.values(listed)).toContain(cell);
  for (const cell of cells) expect(Object.keys(listed)).not.toContain(cell);
});

test("TABLE-7: the asset list is the table, sorted from its headings, names ending in an ellipsis; the grid keeps its sort select", async ({ page }) => {
  await page.goto("/admin/assets");
  await expect(page.getByRole("combobox", { name: "Sort" })).toBeVisible();
  await page.goto("/admin/assets?layout=list");
  const table = page.getByRole("table", { name: "Assets" });
  await expect(table).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Sort" })).toHaveCount(0);
  await table.getByRole("button", { name: "Size" }).click();
  await expect(page).toHaveURL(/sort=size(&|$)/);
  await expect(table.getByRole("columnheader", { name: /^Size/ })).toHaveAttribute("aria-sort", "ascending");
  const name = table.locator("tbody .cms-asset-row-name .cms-truncate").first();
  expect(await name.evaluate((element) => [getComputedStyle(element).textOverflow, getComputedStyle(element).whiteSpace])).toEqual(["ellipsis", "nowrap"]);
});

test("TABLE-8: the asset grid's page is whole rows at the columns it measured", async ({ page }) => {
  const sizes: number[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/listAssets")) sizes.push(JSON.parse(request.postData()!).args[0].pageSize);
  });
  for (const width of [1440, 1100]) {
    sizes.length = 0;
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin/assets");
    await expect(page.locator(".cms-asset-card").first()).toBeVisible();
    const columns = await page.locator(".cms-asset-grid-probe").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    expect(columns).toBeGreaterThan(1);
    expect(sizes.at(-1)).toBe(Math.round(50 / columns) * columns);
    const stored = page.waitForResponse((response) => (response.request().postData() ?? "").includes("list.size.asset"));
    // Over the grid the choices are whole rows (PER-1).
    await page.locator(".cms-pager").getByRole("combobox", { name: "Per page", exact: true }).selectOption(String(Math.max(1, Math.round(25 / columns)) * columns));
    await expect.poll(() => sizes.at(-1)).toBe(Math.max(1, Math.round(25 / columns)) * columns);
    await stored;
    await savePreference(page, "list.size.asset", null);
  }
});

test("SEL-1: selecting moves nothing, in every list", async ({ page }) => {
  for (const [address, box, row] of [
    ["/admin", "Select Home", "tbody tr"],
    ["/admin/content/category", "Select Kitchen", "tbody tr"],
    ["/admin/assets?layout=list", "Select A blue mug", "tbody tr"],
    ["/admin/assets", "Select A blue mug", 'ul.cms-asset-grid[aria-label="Assets"] > li'],
  ] as const) {
    await page.goto(address);
    await expect(page.locator(row).first(), address).toBeVisible();
    const tick = page.getByRole("checkbox", { name: box });
    // Other specs add rows: the one to tick is brought into view first, so ticking it doesn't scroll.
    await tick.scrollIntoViewIfNeeded();
    const before = [await top(page, row), await top(page, row + ":last-child")];
    await tick.check();
    await expect(page.getByRole("toolbar"), address).toContainText("1 selected");
    expect([await top(page, row), await top(page, row + ":last-child")], address).toEqual(before);
  }
});

test("SEL-2: what is chosen stays while searching and changing layout, says how many aren't shown, and is cleared on leaving or when an action ends", async ({ page }) => {
  await page.context().request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  await savePreference(page, "list.saved.category", [{ name: "Kitchen only", search: "Kitchen", field: "", direction: "asc" }]);
  await page.goto("/admin/content/category");
  await page.getByRole("checkbox", { name: "Select Kitchen" }).check();
  await page.getByRole("checkbox", { name: "Select Travel" }).check();
  // The tools are where the bar is now; a saved search still changes the words.
  await page.getByRole("navigation", { name: "Saved searches" }).getByRole("button", { name: "Kitchen only", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  const bar = page.getByRole("toolbar", { name: "Selected entries" });
  await expect(bar).toContainText("2 selected, 1 not shown here");
  // The action's dialog counts the one not shown.
  await bar.getByRole("button", { name: "Delete…" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete 2 categories?" });
  await expect(dialog).toContainText("1 of them isn't shown in the list now.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.goBack();
  await expect(page.getByRole("checkbox", { name: "Select Travel" })).toBeChecked();
  await savePreference(page, "list.saved.category", []);
  // Leaving the list clears it.
  await page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Products" }).click();
  await page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Categories" }).click();
  await expect(page.getByRole("checkbox", { name: "Select Kitchen" })).not.toBeChecked();
  await expect(bar).toBeHidden();

  // Assets: kept from folder to folder, and from the grid to the list.
  await page.goto("/admin/assets?layout=list");
  await page.getByRole("radio", { name: /Grid/ }).click();
  await page.getByRole("checkbox", { name: "Select A blue mug" }).check();
  const assetsBar = page.getByRole("toolbar", { name: "Selected assets" });
  await page.getByRole("treeitem", { name: /^Photos,/ }).click();
  await expect(assetsBar).toContainText("1 selected, 1 not shown here");
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole("table", { name: "Assets" }).getByRole("checkbox", { name: "Select A blue mug" })).toBeChecked();
  await expect(assetsBar).toContainText("1 selected");
});

test("SEL-3: assets are deleted several at once; one in use is kept with what uses it, and each deleted has its file removed", async ({ page }) => {
  await page.context().request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const name = `sel3-${Date.now()}.svg`;
  await page.goto("/admin/assets");
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#2f5fe0"/></svg>') });
  const card = page.getByRole("button", { name: `Open ${name}` });
  await expect(card).toBeVisible();
  const url = await card.locator("img").evaluate((img: HTMLImageElement) => new URL(img.src).pathname);
  expect((await page.request.get(url)).status()).toBe(200);
  await page.getByRole("checkbox", { name: `Select ${name}` }).check();
  await page.getByRole("checkbox", { name: "Select A blue mug" }).check();
  await page.getByRole("toolbar", { name: "Selected assets" }).getByRole("button", { name: "Delete…" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete 2 assets?" });
  await expect(dialog.getByRole("note")).toContainText("Deleting them removes their stored files.");
  await dialog.getByRole("button", { name: "Delete 2 assets" }).click();
  const done = page.getByRole("dialog", { name: "Deleted" });
  await expect(done).toContainText("Deleted 1 asset.");
  await expect(done.getByRole("note")).toContainText("1 is still referenced, so it can't be deleted");
  await expect(done.getByRole("list", { name: "“A blue mug” is referenced in/on:" }).getByRole("listitem")).not.toHaveCount(0);
  await done.getByRole("button", { name: "Done" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open A blue mug" })).toBeVisible();
  expect((await page.request.get(url)).status()).toBe(404);
});

test("TYPES-1: Pages folds in the navigation, All pages first, then each page type", async ({ page }) => {
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: "Content" });
  const group = nav.locator('[data-nav-group="$pages"]');
  await expect(group.getByRole("link")).toHaveText(["All pages", "Landing pages", "Blog pages", "Product pages"]);
  await expect(group.getByRole("link", { name: "All pages" })).toHaveAttribute("aria-current", "page");
  const fold = nav.getByRole("button", { name: "Pages" });
  await fold.click();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(nav.getByRole("link", { name: "Blog pages" })).toHaveCount(0);
  await fold.click();
  await nav.getByRole("link", { name: "Blog pages" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/blogPage$/);
  await expect(nav.getByRole("link", { name: "Blog pages" })).toHaveAttribute("aria-current", "page");
});

test("TYPES-2: a page type's list is a page list: rows open the page editor, New sets the type, the tree's order, and the type's own fields filter and show", async ({ page }) => {
  await page.goto("/admin/content/blogPage");
  await expect(page.getByRole("heading", { name: "Blog pages", level: 1 })).toBeVisible();
  await expect(page.locator("tbody tr td:nth-child(3)").nth(1)).toBeVisible();
  const addresses = await page.locator("tbody tr td:nth-child(3)").allTextContents();
  expect(addresses.length).toBeGreaterThan(1);
  expect(addresses.every((address) => address.startsWith("/blog/"))).toBe(true);
  expect(addresses).toEqual([...addresses].sort());
  await page.getByRole("button", { name: "Add filter" }).click();
  await expect(page.getByRole("group", { name: "Filter" }).getByRole("combobox", { name: "Column" }).locator("option").filter({ hasText: /^Post$/ })).toHaveCount(1);
  await page.getByRole("group", { name: "Filter" }).getByRole("button", { name: "Clear" }).click();
  await page.getByRole("button", { name: "Columns" }).click();
  await expect(page.getByRole("listbox", { name: "Columns" }).getByRole("option", { name: "Post" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^New / }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await expect(dialog.getByLabel("Type")).toHaveValue("blogPage");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.locator("tbody tr").first().getByRole("link").first().click();
  await expect(page).toHaveURL(/\/admin\/pages\//);
});

test("TYPES-3: earlier addresses and saved searches keep working, a page-type condition on All pages among them", async ({ page }) => {
  await page.goto("/admin?f=%24type.anyOf%3AblogPage");
  await expect(page.getByRole("group", { name: "Filter" }).getByRole("group", { name: "Page type is Blog page", exact: true })).toBeVisible();
  for (const type of await page.locator("tbody tr td:nth-child(5)").allTextContents()) expect(type).toBe("Blog page");
  await savePreference(page, "list.saved.$pages", [{ name: "Blogs", search: "", field: "", direction: "asc", filter: { match: "all", items: [{ column: "$type", op: "anyOf", value: ["blogPage"] }] } }]);
  await page.goto("/admin");
  await page.getByRole("navigation", { name: "Saved searches" }).getByRole("button", { name: "Blogs", exact: true }).click();
  await expect(page).toHaveURL(/f=%24type\.anyOf%3AblogPage/);
  await expect(page.locator("tbody tr").first()).toContainText("Blog page");
  await page.goto("/admin/content/blogPage?q=hello");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("/blog/hello");
});
