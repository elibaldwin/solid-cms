import type { APIRequestContext, Page } from "@playwright/test";
import { chooseEntries, expect, showInsert, test } from "@cms/e2e";

// FIELD (v9 3.8): the field editors made general, each declared in the demo's schema: the Spotlight and Post teaser
// components, the product card's picker and the button's link. Everything a test makes is named for its run.
const run = Date.now().toString(36);
const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });
const preview = (page: Page) => page.frameLocator('iframe[title="Preview"]');
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> }).value;
};
async function openPage(page: Page, name: string, blocks: unknown[] = []) {
  const data = { title: `${name} ${run}`, path: `/${name}-${run}` };
  const made = await call(page.request, "createPage", "landingPage", data);
  expect(made.ok).toBe(true);
  if (blocks.length > 0) expect((await call(page.request, "saveDraft", made.id, { ...data, blocks })).ok).toBe(true);
  await page.goto(`/admin/pages/${made.id as string}`);
  await expect(preview(page).locator("main")).toBeAttached();
  return made.id as string;
}
async function insert(page: Page, label: string, group?: string) {
  const palette = await showInsert(page);
  const add = palette.getByRole("button", { name: `Add ${label}`, exact: true });
  // A group may start folded (INSERT-4).
  if (group && !(await add.isVisible())) await palette.getByRole("button", { name: new RegExp(`^${group}`) }).click();
  await add.click();
}
const blockProps = async (page: Page, id: string) => {
  const loaded = (await call(page.request, "loadEntry", id)) as unknown as { data: { blocks?: { type: string; props: Record<string, unknown> }[] } };
  return loaded.data.blocks?.at(-1)?.props ?? {};
};

test("INPUT-7: an address is tidied on paste and on leaving the field, never while typing, and one that can't be read isn't kept", async ({ page }) => {
  const id = await openPage(page, "tidy");
  await insert(page, "Spotlight");
  await panel(page).getByLabel("Title", { exact: true }).fill("Tidy");
  const link = panel(page).getByLabel("Link", { exact: true });
  // Typed: left as typed until the field is left.
  await link.pressSequentially("bls.gov/cpi");
  await expect(link).toHaveValue("bls.gov/cpi");
  await link.press("Tab");
  await expect(link).toHaveValue("https://bls.gov/cpi");
  await expect(preview(page).locator("aside a")).toHaveAttribute("href", "https://bls.gov/cpi");
  // Pasted: tidied at once. The site's own host goes, the doubled slash is made one and the closing slash follows the rule.
  await link.evaluate((input: HTMLInputElement) => {
    input.value = "  https://www.solidgoods.example/shop//mugs/?sort=price  ";
    input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }));
  });
  await expect(link).toHaveValue("/shop/mugs?sort=price");
  // Unreadable: said so, and the last good address is what is kept.
  await link.fill("about us");
  await link.press("Tab");
  await expect(panel(page).getByRole("alert")).toHaveText("Couldn't read this address: it has a space in it.");
  await expect(preview(page).locator("aside a")).toHaveAttribute("href", "/shop/mugs?sort=price");
  await expect.poll(async () => (await blockProps(page, id)).link).toBe("/shop/mugs?sort=price");

  // A link field's web address is tidied the same way.
  await insert(page, "Button");
  await panel(page).getByLabel("To address", { exact: true }).fill("solidgoods.example/about/");
  await panel(page).getByLabel("To address", { exact: true }).press("Tab");
  await expect(panel(page).getByLabel("To address", { exact: true })).toHaveValue("/about");
});

test("INPUT-3 and INPUT-4: an image is chosen from its folder, narrowed by the theme's color in the file name, and uploads go into the folder", async ({ page }) => {
  test.setTimeout(60_000);
  const asset = (filename: string, folder: string) => call(page.request, "createEntry", "asset", { url: "/demo/mug.svg", filename, mime: "image/svg+xml", folder });
  await asset(`leaf-${run}-green.svg`, "Feature icons");
  await asset(`fern-${run}-olive.svg`, "Feature icons");
  await asset(`moss-${run}-green.svg`, "Elsewhere");
  await openPage(page, "icons");
  await insert(page, "Spotlight");
  const choose = async () => {
    await panel(page).getByRole("group", { name: "Icon from the library" }).getByRole("button", { name: /Choose…|Change…/ }).click();
    return page.getByRole("dialog", { name: "Choose an asset" });
  };
  // Blue, the default: no file is named for it, so the whole folder is shown, and the browser says so.
  let dialog = await choose();
  // Held to the folder: the tree is that folder and those in it, and the trail starts there (ASSET-7).
  await expect(dialog.getByRole("navigation", { name: "Where this is" })).toHaveText("Feature icons");
  await expect(dialog.getByRole("tree", { name: "Folders" }).getByRole("treeitem")).toHaveText([/^Feature icons/]);
  await expect(dialog.getByRole("note")).toHaveText("None of these is named for blue, so all of them are shown.");
  await dialog.getByRole("searchbox", { name: "Search assets" }).fill(run);
  await expect(dialog.getByRole("button", { name: /^Choose / })).toHaveCount(2);
  await dialog.getByRole("button", { name: "Close" }).click();

  // Green takes "green" and "olive", and only from the folder.
  await panel(page).getByLabel("Theme", { exact: true }).selectOption("green");
  dialog = await choose();
  await expect(dialog.getByRole("note")).toHaveText("Showing the ones named for green.");
  await dialog.getByRole("searchbox", { name: "Search assets" }).fill(run);
  const names = dialog.getByRole("button", { name: /^Choose / });
  await expect(names).toHaveCount(2);
  await expect(dialog).toContainText(`leaf-${run}-green.svg`);
  await expect(dialog).toContainText(`fern-${run}-olive.svg`);
  await expect(dialog).not.toContainText(`moss-${run}-green.svg`);

  // An upload from here goes into the field's folder.
  await dialog.locator('input[type="file"]').setInputFiles({ name: `sprout-${run}-green.svg`, mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>') });
  await expect(page.getByRole("dialog", { name: "Choose an asset" })).toBeHidden();
  const listed = (await call(page.request, "listAssets", { under: "Feature icons", search: `sprout-${run}`, page: 1, pageSize: 5 })) as unknown as { rows: { folder?: string }[] };
  expect(listed.rows.map((row) => row.folder)).toEqual(["Feature icons"]);
});

test("INPUT-1: the choices are the tags of the chosen post; one it no longer has stays, marked, until it is removed", async ({ page }) => {
  const body = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Tags." }] }] };
  const post = (await call(page.request, "createEntry", "blogPost", { title: `Tagged ${run}`, slug: `tagged-${run}`, body, tags: ["Alpha", "Beta"] })).id as string;
  const id = await openPage(page, "tags");
  await insert(page, "Post teaser");
  const tags = panel(page).getByRole("group", { name: "Tags to show" });
  await expect(tags).toContainText("Nothing to choose from yet: the choices are the tags of post.");
  const picker = panel(page).getByRole("group", { name: "Post", exact: true });
  await chooseEntries(page, picker, [`Tagged ${run}`]);
  await expect(tags.getByRole("checkbox")).toHaveCount(2);
  await tags.getByRole("checkbox", { name: "Alpha" }).check();
  await expect.poll(async () => (await blockProps(page, id)).tags).toEqual(["Alpha"]);

  // The post's tags change: Alpha is no longer offered, and stays chosen, marked, until it is unticked.
  await call(page.request, "saveDraft", post, { title: `Tagged ${run}`, slug: `tagged-${run}`, body, tags: ["Beta", "Gamma"] });
  await page.reload();
  await preview(page).getByText("PostTeaser: choose post").click();
  await expect(tags.getByRole("checkbox")).toHaveCount(3);
  await expect(tags.getByRole("checkbox", { name: "Alpha No longer offered" })).toBeChecked();
  // Unticked, it goes: it is no longer offered.
  await tags.getByRole("checkbox", { name: "Alpha No longer offered" }).click();
  await expect(tags.getByRole("checkbox")).toHaveCount(2);
  await expect.poll(async () => (await blockProps(page, id)).tags).toBeUndefined();
});

test("CHOOSE-1, CHOOSE-2 and CHOOSE-4: a page is chosen in a dialog with room: searched on the server one type at a time, in a table with paging, and shown in the field by its name and address", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page, "choose");
  await insert(page, "Button");
  await panel(page).getByLabel("Label", { exact: true }).fill("Go");
  await panel(page).getByLabel("To type").selectOption("internal");
  const asked: string[][] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/admin/api/chooseEntries")) asked.push((request.postDataJSON() as { args: [{ types: string[] }] }).args[0].types);
  });
  await panel(page).getByRole("button", { name: "Choose…" }).click();
  const picker = page.getByRole("dialog", { name: "Choose a page" });
  // Room: most of the window.
  expect((await picker.boundingBox())!.width).toBeGreaterThan(1000);
  const type = picker.getByRole("combobox", { name: "Type" });
  await expect(type.locator("option")).toHaveText(["Landing pages", "Blog pages", "Product pages", "All types"]);
  await expect(type).toHaveValue("landingPage");
  await expect(picker.locator("thead th")).toHaveText([/^Title/, /^Address/, /^Last changed/, /^Status/]);
  await expect(picker.locator(".cms-pager")).toContainText("Rows per page");
  // Typing asks for the type chosen, and for every type only once all are chosen (CHOOSE-2).
  await picker.getByRole("searchbox").fill("choose");
  await expect(picker.locator("tbody tr")).toHaveCount(1);
  expect(asked.every((types) => types.length === 1)).toBe(true);
  await type.selectOption("");
  await expect(picker.locator("thead th")).toHaveText([/^Title/, /^Type/, /^Address/, /^Last changed/, /^Status/]);
  expect(asked.at(-1)).toEqual(["landingPage", "blogPage", "productPage"]);
  await type.selectOption("blogPage");
  await picker.getByRole("searchbox").fill("");
  await expect(picker.locator("tbody tr").first()).toContainText("/blog/");
  await type.selectOption("landingPage");
  await picker.getByRole("searchbox").fill("about");
  const row = picker.locator("tbody tr").filter({ has: page.locator(".cms-pick > .cms-table-primary", { hasText: /^About$/ }) });
  await expect(row.getByRole("cell").nth(1)).toHaveText("/about");
  await row.click();
  await expect(picker).toHaveCount(0);
  // The field shows what is chosen, its address second, and a way to open it.
  const chosen = panel(page).locator(".cms-ref-item");
  await expect(chosen.locator(".cms-ref-label")).toHaveText("About");
  await expect(chosen.locator(".cms-ref-detail")).toHaveText("Landing page · /about");
  await expect(chosen.getByRole("link", { name: "Open About in a new tab" })).toHaveAttribute("href", /\/admin\/pages\//);
  await expect(preview(page).getByRole("link", { name: "Go" })).toHaveAttribute("href", "/about");
});

test("CHOOSE-1 and CHOOSE-3: a field that asked for cards gets the table, and several are chosen by their ticks", async ({ page }) => {
  await openPage(page, "cards");
  await insert(page, "Product card", "Commerce");
  const field = panel(page).getByRole("group", { name: "Product", exact: true });
  await field.getByRole("button", { name: "Choose…" }).click();
  const picker = page.getByRole("dialog", { name: "Choose a product" });
  await expect(picker.locator("tbody tr").first()).toBeVisible();
  await expect(page.locator("iframe.cms-ref-cards")).toHaveCount(0);
  await expect(picker.getByRole("radio")).toHaveCount(0);
  await picker.getByRole("searchbox").fill("Mug");
  await picker.locator("tbody tr").filter({ hasText: "Mug" }).first().click();
  await expect(field.locator(".cms-ref-label")).toHaveText("Mug");
  await expect(preview(page).locator("main article h3").last()).toHaveText("Mug");

  // Several: each ticked, kept in the order chosen, and ticked again when the picker opens.
  await insert(page, "Product carousel", "Commerce");
  const products = panel(page).getByRole("group", { name: "Products", exact: true });
  await products.getByRole("button", { name: "Choose…" }).click();
  const several = page.getByRole("dialog", { name: "Choose products" });
  await several.getByRole("searchbox").fill("Tote");
  await several.getByRole("checkbox", { name: "Select Tote" }).check();
  await several.getByRole("searchbox").fill("Mug");
  await several.getByRole("checkbox", { name: "Select Mug" }).check();
  await expect(several.getByRole("status").filter({ hasText: "chosen" })).toHaveText("2 chosen");
  await several.getByRole("button", { name: "Choose", exact: true }).click();
  await expect(products.locator(".cms-ref-label")).toHaveText(["Tote", "Mug"]);
  await products.getByRole("button", { name: "Choose…" }).click();
  await several.getByRole("searchbox").fill("Tote");
  await expect(several.getByRole("checkbox", { name: "Select Tote" })).toBeChecked();
  await several.getByRole("checkbox", { name: "Select Tote" }).uncheck();
  await several.getByRole("button", { name: "Choose", exact: true }).click();
  await expect(products.locator(".cms-ref-label")).toHaveText(["Mug"]);
});

test("INPUT-6: an object of a key and a reference is edited as one choice, which stores both; a key alone shows the entry it names", async ({ page }) => {
  // A key alone isn't a use of the category it names; the choice made here is, of Travel, whose uses no other test counts one by one.
  const id = await openPage(page, "shelf", [{ id: "spot-key", type: "Spotlight", props: { title: "Keyed", shelf: { slug: "kitchen" } } }]);
  await preview(page).locator("aside h3", { hasText: "Keyed" }).click();
  const shelf = panel(page).getByRole("combobox", { name: "Shelf" });
  await expect(shelf.locator("option:checked")).toHaveText("Kitchen");
  await shelf.selectOption({ label: "Travel" });
  await expect(preview(page).locator("aside")).toContainText("On the Travel shelf");
  await expect.poll(async () => (await blockProps(page, id)).shelf).toEqual({ slug: "travel", category: "cat-travel" });
});

test("INPUT-2: a choice is shown by its label where the schema gives one, and stored as its value", async ({ page }) => {
  const id = await openPage(page, "labels");
  await insert(page, "Spotlight");
  await panel(page).getByLabel("Title", { exact: true }).fill("Labels");
  const theme = panel(page).getByLabel("Theme", { exact: true });
  await expect(theme.locator("option")).toHaveText(["Green", "Blue"]);
  await theme.selectOption({ label: "Green" });
  await expect.poll(async () => (await blockProps(page, id)).theme).toBe("green");
});

test("CHOOSE-1: the picker's names read as the lists' do, its types come in the navigation's order, and it starts on the type last chosen there", async ({ page }) => {
  await page.goto("/admin/content/product?sort=name");
  const nav = await page.getByRole("navigation").getByRole("link").allTextContents();
  const open = async () => {
    await page.getByRole("button", { name: "Add filter" }).click();
    const row = page.getByRole("group", { name: "Filter" }).locator(".cms-filter-row").last();
    await row.getByRole("combobox", { name: "Column" }).selectOption({ label: "References" });
    await row.getByRole("button", { name: /choose…$/i }).click();
    return page.getByRole("dialog", { name: /^Filter by / });
  };
  let picker = await open();
  const type = picker.getByRole("combobox", { name: "Type" });
  const offered = (await type.locator("option").allTextContents()).map((each) => each.trim());
  expect(offered.at(-1)).toBe("All types");
  const types = offered.slice(0, -1);
  // In the navigation's order: the page types first, as the Pages section lists them.
  expect(types).toEqual(nav.map((each) => each.trim()).filter((each) => types.includes(each)));
  expect(types[0]).toBe(nav.map((each) => each.trim()).find((each) => types.includes(each)));
  // A name is plain text in its cell, as in the lists: no box around it.
  const name = picker.locator("tbody tr .cms-pick > .cms-table-primary").first();
  await expect(name).toBeVisible();
  for (const side of ["top", "left"]) await expect(name).toHaveCSS(`border-${side}-width`, "0px");
  await expect(picker.locator("tbody tr .cms-pick").first()).toHaveCSS("border-top-width", "0px");
  // The type chosen is where it starts next time, after a reload too.
  const saved = page.waitForResponse((response) => response.url().includes("/admin/api/savePreference"));
  await type.selectOption({ label: "Products" });
  await saved;
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await page.reload();
  picker = await open();
  await expect(picker.getByRole("combobox", { name: "Type" })).toHaveValue("product");
  await expect(picker.getByRole("table")).toContainText("Mug");
});

test("ROW-1: in the entry picker the whole row chooses, from a click anywhere in it or Enter or Space on it; where several can be chosen, it ticks", async ({ page }) => {
  await page.goto("/admin/content/product/new");
  const category = page.getByRole("group", { name: "Category" });
  const picker = page.getByRole("dialog", { name: /^Choose / });
  await category.getByRole("button", { name: "Choose…" }).click();
  // The last cell, nowhere near the name.
  await picker.locator("tbody tr").filter({ hasText: "Travel" }).locator("td").last().click();
  await expect(picker).toHaveCount(0);
  await expect(category).toContainText("Travel");
  await category.getByRole("button", { name: "Change…" }).click();
  const kitchen = picker.locator("tbody tr").filter({ hasText: "Kitchen" });
  await kitchen.focus();
  await page.keyboard.press("Enter");
  await expect(picker).toHaveCount(0);
  await expect(category).toContainText("Kitchen");

  await page.goto("/admin/content/product?sort=name");
  await page.getByRole("button", { name: "Add filter" }).click();
  const row = page.getByRole("group", { name: "Filter" }).locator(".cms-filter-row").last();
  await row.getByRole("combobox", { name: "Column" }).selectOption({ label: "References" });
  await row.getByRole("button", { name: /choose…$/i }).click();
  const several = page.getByRole("dialog", { name: /^Filter by / });
  await several.getByRole("combobox", { name: "Type" }).selectOption("product");
  const mug = several.locator("tbody tr").filter({ hasText: /^.*Mug/ }).first();
  await mug.locator("td").last().click();
  await expect(mug.getByRole("checkbox")).toBeChecked();
  // The row's own box ticks once, not twice.
  await mug.getByRole("checkbox").click();
  await expect(mug.getByRole("checkbox")).not.toBeChecked();
  const cap = several.locator("tbody tr").filter({ hasText: "Cap" }).first();
  await cap.focus();
  await page.keyboard.press(" ");
  await expect(cap.getByRole("checkbox")).toBeChecked();
  await expect(several).toBeVisible();
});

test("OPEN-1 to OPEN-3: a chosen reference opens in a new tab, its icon the size of its neighbours'; the box-with-arrow icon is only on what opens a new tab", async ({ page, context }) => {
  await page.goto("/admin/content/product/prod-mug");
  const category = page.getByRole("group", { name: "Category" });
  const open = category.getByRole("link", { name: /^Open .+ in a new tab$/ });
  await expect(open).toHaveAttribute("target", "_blank");
  const [tab] = await Promise.all([context.waitForEvent("page"), open.click()]);
  await expect(tab).toHaveURL(/\/admin\/content\/category\/cat-/);
  await tab.close();
  await expect(page).toHaveURL(/\/admin\/content\/product\/prod-mug$/);
  const icons = category.locator(".cms-ref-actions .cms-icon");
  const boxes = await icons.evaluateAll((all) => all.map((icon) => {
    const box = icon.getBoundingClientRect();
    return { size: `${box.width}x${box.height}`, middle: box.top + box.height / 2 };
  }));
  expect(boxes.length).toBeGreaterThan(1);
  expect(new Set(boxes.map((box) => box.size)).size).toBe(1);
  expect(Math.max(...boxes.map((box) => box.middle)) - Math.min(...boxes.map((box) => box.middle))).toBeLessThanOrEqual(1);

  // OPEN-2, wherever the editor shows the icon: a page's top bar, an asset, a chosen reference.
  const misplaced = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("svg.cms-icon")]
        .filter((icon) => icon.querySelector('path[d="M15 3h6v6"]'))
        .filter((icon) => !icon.closest('a[target="_blank"]') && icon.closest("button")?.textContent?.trim() !== "View draft")
        .map((icon) => icon.parentElement?.outerHTML.slice(0, 200)),
    );
  expect(await misplaced()).toEqual([]);
  await page.goto("/admin/pages/page-about");
  await expect(page.getByRole("button", { name: "View draft" })).toBeVisible();
  expect(await misplaced()).toEqual([]);
  const assets = await page.request.post("/admin/api/listAssets", { headers: { "x-cms-editor": "1" }, data: { args: [{ page: 1, pageSize: 1 }] } });
  const [asset] = ((await assets.json()) as { value: { rows: { id: string }[] } }).value.rows;
  await page.goto(`/admin/assets/${asset!.id}`);
  await expect(page.getByRole("link", { name: "Open file" })).toHaveAttribute("target", "_blank");
  expect(await misplaced()).toEqual([]);
});
