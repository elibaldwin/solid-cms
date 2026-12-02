import type { APIRequestContext, Page } from "@playwright/test";
import sharp from "sharp";
import { expect, showInsert, test } from "@cms/e2e";

// ASSET (v9 3.10): finding assets by folder. Every folder and file a test makes is named for its run.
const run = Date.now().toString(36);
const library = (page: Page) => page.getByRole("list", { name: "Assets" });
const tree = (page: Page) => page.getByRole("tree", { name: "Folders" });
const trail = (page: Page) => page.getByRole("navigation", { name: "Where this is" });
const opened = (page: Page) => library(page).getByRole("button", { name: /^Open (?!folder )/ });
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> }).value;
};
const asset = async (request: APIRequestContext, filename: string, folder: string, more: Record<string, unknown> = {}) => {
  const data = { url: "/demo/mug.svg", filename, mime: "image/svg+xml", folder, ...more };
  const made = await call(request, "createEntry", "asset", data);
  expect(made.ok).toBe(true);
  // Published, as an upload is.
  expect((await call(request, "publishEntry", made.id, data)).ok).toBe(true);
  return made.id as string;
};
const picture = (width: number, height: number, color: string) => sharp({ create: { width, height, channels: 3, background: color } }).png().toBuffer();
const at = (folder: string) => `/admin/assets?folder=${encodeURIComponent(folder)}`;
/** A published page drawing one image. */
async function pageWith(request: APIRequestContext, name: string, image: string) {
  const data = { title: `${name} ${run}`, path: `/${name}-${run}` };
  const made = await call(request, "createPage", "landingPage", data);
  const full = { ...data, blocks: [{ id: `${name}-image`, type: "Image", props: { image } }] };
  expect((await call(request, "saveDraft", made.id, full)).ok).toBe(true);
  expect((await call(request, "publishEntry", made.id, full)).ok).toBe(true);
  return data.path;
}

test("ASSET-1, ASSET-2 and ASSET-4: the folders are a tree with counts beside the grid; in one, its folders come first under a trail, and the place is in the address", async ({ page }) => {
  const top = `Tour-${run}`;
  await asset(page.request, `map-${run}.svg`, top);
  await asset(page.request, `stop-${run}.svg`, `${top}/Stops`);
  await page.goto("/admin/assets");
  await expect(tree(page).getByRole("treeitem").nth(0)).toHaveAccessibleName(/^All assets, \d+ assets$/);
  await expect(tree(page).getByRole("treeitem").nth(1)).toHaveAccessibleName(/^Not in a folder, \d+ assets?$/);
  // Each counts its own and its folders' together, and starts closed.
  const tour = tree(page).getByRole("treeitem", { name: `${top}, 2 assets` });
  await expect(tour).toHaveAttribute("aria-expanded", "false");
  await tour.click();
  await expect(page).toHaveURL(new RegExp(`folder=${top}$`));
  await expect(tour).toHaveAttribute("aria-selected", "true");
  await expect(tree(page).getByRole("treeitem", { name: "Stops, 1 asset" })).toBeVisible();
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", top]);
  // Its folders first, compact, then its assets.
  const inside = page.getByRole("list", { name: `Folders in ${top}` });
  await expect(inside.getByRole("button")).toHaveText([/Stops\s*1 asset/]);
  await expect(opened(page)).toHaveText([new RegExp(`map-${run}`)]);
  expect(await inside.evaluate((list) => list.compareDocumentPosition(document.querySelector('[aria-label="Assets"]')!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
  await inside.getByRole("button", { name: "Open folder Stops" }).click();
  await expect(page).toHaveURL(new RegExp(`folder=${top}%2FStops$`));
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", top, "Stops"]);
  await expect(trail(page).getByRole("link", { name: top })).toHaveAttribute("href", at(top));

  // Back returns to the folder just left, and the order is kept in the address too.
  await page.goBack();
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", top]);
  await page.getByRole("combobox", { name: "Sort" }).selectOption({ label: "Newest first" });
  await expect(page).toHaveURL(/sort=%24createdAt\.desc/);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Sort" })).toHaveValue("$createdAt.desc");
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", top]);

  // The tree folds away, and is a drawer where there's no room for it.
  await page.getByRole("button", { name: "Hide folders" }).click();
  await expect(tree(page)).toBeHidden();
  await page.getByRole("button", { name: "Show folders" }).click();
  await expect(tree(page)).toBeVisible();
  await page.setViewportSize({ width: 640, height: 900 });
  await expect(tree(page)).toBeHidden();
  await page.getByRole("button", { name: "Folders", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Folders" });
  await drawer.getByRole("treeitem", { name: "Stops, 1 asset" }).click();
  await expect(drawer).toBeHidden();
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", top, "Stops"]);
});

test("ASSET-3: a search looks in the chosen folder and those in it, with one step to everywhere, and each result names its folder", async ({ page }) => {
  const top = `Hunt-${run}`;
  await asset(page.request, `clue-${run}-a.svg`, top);
  await asset(page.request, `clue-${run}-b.svg`, `${top}/Cellar`);
  await asset(page.request, `clue-${run}-c.svg`, `Attic-${run}`);
  await page.goto(at(top));
  const search = page.getByRole("searchbox", { name: "Search assets" });
  await expect(search).toHaveAttribute("placeholder", `Search in ${top}`);
  await search.fill(`clue-${run}`);
  await expect(opened(page)).toHaveCount(2);
  await page.getByRole("radio", { name: "Everywhere" }).click();
  await expect(opened(page)).toHaveCount(3);
  await expect(page).toHaveURL(/everywhere=1/);
  // A result names its folder, which leads there.
  const attic = library(page).getByRole("listitem").filter({ hasText: `clue-${run}-c.svg` });
  await attic.getByRole("link", { name: `Attic-${run}` }).click();
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", `Attic-${run}`]);
  await expect(search).toHaveValue("");
});

test("ASSET-5: selected assets move to a folder chosen from the tree or dropped on one, and a page drawn before still draws its image after", async ({ page }) => {
  const from = `Shoot-${run}`;
  const to = `Kept-${run}`;
  await call(page.request, "makeAssetFolder", from);
  await call(page.request, "makeAssetFolder", to);
  await page.goto(at(from));
  await page.locator('input[type="file"]').setInputFiles([
    { name: `dock-${run}.png`, mimeType: "image/png", buffer: await picture(800, 500, "#16a085") },
    { name: `buoy-${run}.png`, mimeType: "image/png", buffer: await picture(600, 600, "#d35400") },
  ]);
  await expect(opened(page)).toHaveCount(2);
  const listed = (await call(page.request, "listAssets", { folder: from, page: 1, pageSize: 10 })) as unknown as { rows: { id: string; filename: string }[] };
  const idOf = (name: string) => listed.rows.find((row) => row.filename === name)!.id;
  const path = await pageWith(page.request, "dock", idOf(`dock-${run}.png`));
  const drawn = async () => {
    await page.goto(path);
    const image = page.locator("main img").first();
    await expect(image).toHaveJSProperty("complete", true);
    return { src: await image.getAttribute("src"), width: await image.evaluate((element: HTMLImageElement) => element.naturalWidth) };
  };
  const before = await drawn();
  expect(before.width).toBeGreaterThan(0);

  // Chosen, then moved to a folder picked from the same tree.
  await page.goto(at(from));
  await library(page).getByRole("checkbox", { name: `Select dock-${run}.png` }).check();
  const bar = page.getByRole("toolbar", { name: "Selected assets" });
  await expect(bar).toContainText("1 selected");
  await bar.getByRole("button", { name: "Move to folder…" }).click();
  const dialog = page.getByRole("dialog", { name: "Move 1 asset to…" });
  await dialog.getByRole("treeitem", { name: `${to}, 0 assets` }).click();
  await dialog.getByRole("button", { name: "Move here" }).click();
  await expect(dialog).toBeHidden();
  await expect(opened(page)).toHaveText([new RegExp(`buoy-${run}`)]);

  // Dragged onto a folder in the tree.
  await opened(page).dragTo(tree(page).getByRole("treeitem", { name: `${to}, 1 asset` }));
  await expect(library(page)).toContainText("This folder is empty.");
  await expect(tree(page).getByRole("treeitem", { name: `${to}, 2 assets` })).toBeVisible();
  // The folder they left stays.
  await expect(tree(page).getByRole("treeitem", { name: `${from}, 0 assets` })).toBeVisible();

  // A folder is where an asset is filed, not its address: the page draws the same image.
  expect(await drawn()).toEqual(before);
});

test("ASSET-6, ASSET-10 and SMALL-11: a folder is made with New folder beside the trail and stays while empty; it is renamed and moved with what is in it, and removed only when empty", async ({ page }) => {
  const name = `Lab-${run}`;
  const inner = `Inner-${run}`;
  const actions = () => page.getByRole("button", { name: /^Folder “/ });
  await page.goto("/admin/assets");
  await page.getByRole("button", { name: "New folder", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "New folder" });
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Create folder" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await tree(page).getByRole("treeitem", { name: `${name}, 0 assets` }).click();
  await expect(library(page)).toContainText("This folder is empty.");

  // A folder in it, from the same button; the folder's menu has no other way (SMALL-11). Then a file in that.
  await actions().click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /New folder/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.locator(".cms-asset-where").getByRole("button", { name: "New folder", exact: true }).click();
  dialog = page.getByRole("dialog", { name: `New folder in “${name}”` });
  await dialog.getByLabel("Name").fill(inner);
  await dialog.getByRole("button", { name: "Create folder" }).click();
  await page.getByRole("button", { name: `Open folder ${inner}` }).click();
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", name, inner]);
  await page.locator('input[type="file"]').setInputFiles({ name: `note-${run}.csv`, mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2") });
  await expect(opened(page)).toHaveText([new RegExp(`note-${run}`)]);

  // One that holds something isn't removed, and says what it holds.
  await trail(page).getByRole("link", { name }).click();
  await actions().click();
  await page.getByRole("menuitem", { name: "Remove…" }).click();
  dialog = page.getByRole("dialog", { name: `Remove “${name}”?` });
  await expect(dialog).toContainText("It holds 1 asset and 1 folder, so it can't be removed. Move them out first.");
  await expect(dialog.getByRole("button", { name: "Remove folder" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  // Renamed, with what is in it.
  await actions().click();
  await page.getByRole("menuitem", { name: "Rename…" }).click();
  dialog = page.getByRole("dialog", { name: `Rename “${name}”` });
  await expect(dialog.getByLabel("Name")).toHaveValue(name);
  await dialog.getByLabel("Name").fill(`${name} renamed`);
  await dialog.getByRole("button", { name: "Rename" }).click();
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", `${name} renamed`]);
  await expect(tree(page).getByRole("treeitem", { name: `${name} renamed, 1 asset` })).toBeVisible();

  // Moved to the top level, with its file.
  await page.getByRole("button", { name: `Open folder ${inner}` }).click();
  await actions().click();
  await page.getByRole("menuitem", { name: "Move…", exact: true }).click();
  dialog = page.getByRole("dialog", { name: `Move “${inner}” to…` });
  await dialog.getByRole("treeitem", { name: "Top level" }).click();
  await dialog.getByRole("button", { name: "Move here" }).click();
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets", inner]);
  await expect(opened(page)).toHaveText([new RegExp(`note-${run}`)]);

  // Empty now, it is removed.
  await tree(page).getByRole("treeitem", { name: `${name} renamed, 0 assets` }).click();
  await actions().click();
  await page.getByRole("menuitem", { name: "Remove…" }).click();
  dialog = page.getByRole("dialog", { name: `Remove “${name} renamed”?` });
  await expect(dialog).toContainText("It's empty");
  await dialog.getByRole("button", { name: "Remove folder" }).click();
  await expect(trail(page).getByRole("listitem")).toHaveText(["All assets"]);
  await expect(tree(page).getByRole("treeitem", { name: new RegExp(`^${name} renamed`) })).toHaveCount(0);
});

test("ASSET-7: an image field's picker has the tree, the trail and the search, and opens in the folder of the image chosen", async ({ page }) => {
  const folder = `Pick-${run}/Deep`;
  await asset(page.request, `pick-${run}.svg`, folder);
  const made = await call(page.request, "createPage", "landingPage", { title: `Pick ${run}`, path: `/pick-${run}` });
  await page.goto(`/admin/pages/${made.id as string}`);
  await expect(page.frameLocator('iframe[title="Preview"]').locator("main")).toBeAttached();
  const palette = await showInsert(page);
  const add = palette.getByRole("button", { name: "Add Image", exact: true });
  if (!(await add.isVisible())) await palette.getByRole("button", { name: /^Content/ }).click();
  await add.click();
  const field = page.getByRole("complementary", { name: "Properties" }).getByRole("group", { name: "Image" });
  await field.getByRole("button", { name: "Choose…" }).click();
  let dialog = page.getByRole("dialog", { name: "Choose an asset" });
  await expect(dialog.getByRole("tree", { name: "Folders" })).toBeVisible();
  await expect(dialog.getByRole("navigation", { name: "Where this is" })).toHaveText("All assets");
  await dialog.getByRole("searchbox", { name: "Search assets" }).fill(`pick-${run}`);
  await dialog.getByRole("button", { name: `Choose pick-${run}.svg` }).click();
  await expect(dialog).toBeHidden();

  await field.getByRole("button", { name: "Change…" }).click();
  dialog = page.getByRole("dialog", { name: "Choose an asset" });
  await expect(dialog.getByRole("navigation", { name: "Where this is" }).getByRole("listitem")).toHaveText(["All assets", `Pick-${run}`, "Deep"]);
  await expect(dialog.getByRole("tree", { name: "Folders" }).getByRole("treeitem", { name: "Deep, 1 asset" })).toHaveAttribute("aria-selected", "true");
  await expect(dialog.getByRole("button", { name: `Choose pick-${run}.svg` })).toHaveAttribute("aria-pressed", "true");
});

test("ASSET-8: the library filters as the other lists do, kept in the address and held to the folder", async ({ page }) => {
  const box = `Sift-${run}`;
  await asset(page.request, `table-${run}.csv`, box, { mime: "text/csv", size: 300 });
  const photo = await asset(page.request, `photo-${run}.jpg`, box, { mime: "image/jpeg", width: 1600, height: 900, alt: "A pier", size: 90_000 });
  await pageWith(page.request, "sift", photo);
  await page.goto(at(box));
  await page.getByRole("button", { name: "Add filter" }).click();
  const condition = page.getByRole("group", { name: "Filter" }).locator(".cms-filter-row");
  await condition.getByRole("combobox", { name: "Column" }).selectOption({ label: "Kind of file" });
  await condition.getByRole("button", { name: "Choose…" }).click();
  // Its values are chosen in the one list for choosing several (SEL-4), which stays open while ticking.
  await page.getByRole("listbox", { name: "Kind of file" }).getByRole("option", { name: "Document" }).click();
  await expect(page.getByRole("listbox", { name: "Kind of file" }).getByRole("option", { name: "Document" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(opened(page)).toHaveText([new RegExp(`table-${run}`)]);
  await expect(page).toHaveURL(/f=%24kind\.anyOf%3Adocument/);
  await page.reload();
  await expect(page.getByRole("group", { name: "Filter" }).getByRole("group", { name: "Kind of file is Document", exact: true })).toBeVisible();
  await expect(opened(page)).toHaveText([new RegExp(`table-${run}`)]);
  // Whether it has alt text, whether anything uses it, its dimensions and its size.
  for (const condition of ["$hasAlt.is:true", "$inUse.is:true", "width.after:1000", "size.after:1000"]) {
    await page.goto(`${at(box)}&f=${encodeURIComponent(condition)}`);
    await expect(opened(page), condition).toHaveText([new RegExp(`photo-${run}`)]);
  }
  // When it was added: today, both.
  const today = new Date().toISOString().slice(0, 10);
  await page.goto(`${at(box)}&f=${encodeURIComponent(`$createdAt.is:${today}`)}`);
  await expect(opened(page)).toHaveCount(2);
});

test("ASSET-9: a list of rows shows each one's size, dimensions, folder and where it is used", async ({ page }) => {
  const box = `Rows-${run}`;
  const photo = await asset(page.request, `row-${run}.jpg`, box, { mime: "image/jpeg", width: 1600, height: 900, size: 90_000 });
  await pageWith(page.request, "rows", photo);
  await page.goto(at(box));
  await page.getByRole("radio", { name: "List" }).click();
  await expect(page).toHaveURL(/layout=list/);
  const row = page.getByRole("table", { name: "Assets" }).getByRole("row").filter({ hasText: `row-${run}.jpg` });
  await expect(row.getByRole("cell")).toHaveText(["", `Open row-${run}.jpg`, "JPEG", "88 kB", "1600 × 900", box, "1 entry"]);
  await expect(row.getByRole("link", { name: box })).toBeVisible();
});

test("ASSET-1 and ASSET-2: at 1440 a count shows whole beside a name that gives way, the library has the lists' width, its folders are a compact row, and Upload is in the tools' row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // The real library's counts, four digits and all, and a name longer than the tree.
  const long = "A folder whose name runs on far longer than the tree has room for";
  const folders = { folders: [{ path: "Article", assets: 0 }, { path: "Article/Answers", assets: 397 }, { path: long, assets: 1234 }, { path: "SOTU 2026", assets: 5 }], unfiled: 1826, total: 3061 };
  await page.route("**/admin/api/assetFolderTree", (route) => route.fulfill({ json: { value: folders } }));
  const shown = (scope: Page | ReturnType<Page["getByRole"]>) =>
    scope.getByRole("tree", { name: "Folders" }).evaluate((root) => {
      // The box the tree is seen in: the column beside the grid.
      const box = (root.closest("aside") ?? root).getBoundingClientRect();
      return [...root.querySelectorAll(".cms-tree-row")].map((row) => {
        const count = row.querySelector(".cms-tree-detail")!;
        const label = row.querySelector<HTMLElement>(".cms-tree-label")!;
        const at = count.getBoundingClientRect();
        return { count: count.textContent, inside: at.left >= box.left - 0.5 && at.right <= box.right + 0.5, cut: label.scrollWidth > label.clientWidth };
      });
    });
  // Upload is on the search's row, unless the row can't hold everything with the search at its narrowest.
  const tools = (scope: Page | ReturnType<Page["getByRole"]>) =>
    scope.locator(".cms-asset-main .cms-list-tools").evaluate((row) => {
      const kids = [...row.children].filter((kid) => kid.getBoundingClientRect().width > 0) as HTMLElement[];
      const search = kids.find((kid) => kid.classList.contains("cms-input"))!;
      const upload = row.querySelector(".cms-asset-tools-end")!.getBoundingClientRect();
      const gap = Number.parseFloat(getComputedStyle(row).columnGap);
      const narrowest = kids.reduce((sum, kid) => sum + (kid === search ? Number.parseFloat(getComputedStyle(kid).flexBasis) : kid.getBoundingClientRect().width), 0) + gap * (kids.length - 1);
      return { together: Math.abs(upload.top - search.getBoundingClientRect().top) < 8, fits: narrowest <= row.getBoundingClientRect().width };
    });

  await page.goto("/admin/assets");
  await expect(page.getByRole("tree", { name: "Folders" }).getByRole("treeitem").first()).toHaveAccessibleName("All assets, 3061 assets");
  expect(await shown(page)).toEqual([
    { count: "3061", inside: true, cut: false },
    { count: "1826", inside: true, cut: false },
    { count: "397", inside: true, cut: false },
    { count: "1234", inside: true, cut: true },
    { count: "5", inside: true, cut: false },
  ]);
  // The lists' width, so the grid gains columns, and the folders here a row of small tiles.
  const grid = await library(page).evaluate((list) => getComputedStyle(list).gridTemplateColumns.split(" ").length);
  expect(grid).toBeGreaterThanOrEqual(5);
  const tile = (await page.getByRole("list", { name: "Top-level folders" }).getByRole("button").first().boundingBox())!;
  const card = (await library(page).getByRole("button").first().boundingBox())!;
  expect(tile.height).toBeLessThan(card.height / 3);
  expect(await tools(page)).toEqual({ together: true, fits: true });

  // The picker, where the tree and the tiles are the same.
  await page.goto("/admin/content/product/prod-mug");
  await page.getByRole("group", { name: "Image" }).getByRole("button", { name: "Change…" }).click();
  const dialog = page.getByRole("dialog", { name: "Choose an asset" });
  await expect(dialog.getByRole("tree", { name: "Folders" }).getByRole("treeitem").first()).toHaveAccessibleName("All assets, 3061 assets");
  expect((await shown(dialog)).every((row) => row.inside)).toBe(true);
  expect((await shown(dialog)).map((row) => row.count)).toEqual(["3061", "1826", "397", "1234", "5"]);
  const picker = await tools(dialog);
  expect(picker.together).toBe(picker.fits);
});

test("SMALL-3: a folder that holds only folders gives no count of its own, and the tree's counts are clear of its scrollbar", async ({ page }) => {
  const top = `Only-${run}`;
  await asset(page.request, `deep-${run}.svg`, `${top}/Inner`);
  await page.goto(at(top));
  await expect(page.getByRole("list", { name: `Folders in ${top}` }).getByRole("button")).toHaveText([/Inner\s*1 asset/]);
  await expect(page.locator(".cms-pager")).toHaveCount(0);
  await page.getByRole("radio", { name: "List" }).click();
  await expect(page.getByRole("table", { name: "Assets" })).toContainText("Inner");
  await expect(page.locator(".cms-pager")).toHaveCount(0);

  await page.setViewportSize({ width: 1440, height: 500 });
  const folders = { folders: Array.from({ length: 40 }, (_, index) => ({ path: `Folder ${index}`, assets: 1000 + index })), unfiled: 0, total: 41_000 };
  await page.route("**/admin/api/assetFolderTree", (route) => route.fulfill({ json: { value: folders } }));
  await page.goto("/admin/assets");
  await expect(tree(page).getByRole("treeitem", { name: "Folder 39, 1039 assets" })).toBeAttached();
  // The tree scrolls on its own under a head that stays, as tall as the library (TABLE-2).
  const room = await page.getByRole("complementary", { name: "Folders" }).evaluate((aside) => {
    const scroller = aside.querySelector<HTMLElement>(".cms-asset-folders-tree")!;
    const head = aside.querySelector(".cms-asset-folders-head")!;
    const edge = scroller.getBoundingClientRect().left + scroller.clientWidth;
    return {
      scrolls: scroller.scrollHeight > scroller.clientHeight,
      headApart: !scroller.contains(head),
      fullHeight: Math.abs(aside.getBoundingClientRect().bottom - document.querySelector(".cms-main")!.getBoundingClientRect().bottom) < 40,
      closest: Math.min(...[...aside.querySelectorAll(".cms-tree-detail")].map((count) => edge - count.getBoundingClientRect().right)),
    };
  });
  expect(room).toMatchObject({ scrolls: true, headApart: true, fullHeight: true });
  // Room for a scrollbar drawn over the rows, as the platform's overlay scrollbars are.
  expect(room.closest).toBeGreaterThanOrEqual(12);
});
