import type { Locator, Page } from "@playwright/test";
import { canonical, expect, openEditor, outline, outlineRow, showInsert, showOutline, test } from "@cms/e2e";

// DEMO-FOOD-8: the restaurant's editor story. A dish is added to a menu and another marked sold out; a "Valentine's
// prix fixe" page is built from a template, rearranged, laid out for tablets, given a hover state, checked in the
// dark preview and published; and the published page matches what the editor previewed, in both schemes.
test.use({ colorScheme: null });
const styles = (page: Page) => page.getByRole("region", { name: "Styles" });
async function section(page: Page, name: string) {
  const trigger = styles(page).getByRole("button", { name: new RegExp(`^${name}`) });
  if ((await trigger.getAttribute("aria-expanded")) === "false") await trigger.click();
  return styles(page).getByRole("region", { name: new RegExp(`^${name}`) });
}

test("DEMO-FOOD-8: a dish and a sold-out mark on a menu, and a Valentine's page from a template, styled and published", async ({ page, browser }) => {
  test.setTimeout(150_000);

  // 1. A new dish with dietary tags and a photo, added to a section of a menu; another dish marked sold out.
  await page.goto("/admin/content/dish");
  await page.getByRole("link", { name: "New dish" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Beet tartare");
  await page.getByLabel("Description", { exact: true }).fill("Roasted beets, horseradish, rye crumbs, dill");
  await page.getByLabel("Price in dollars", { exact: true }).fill("16");
  await page.getByRole("button", { name: "Add to dietary" }).click();
  await page.getByLabel("Dietary 1", { exact: true }).selectOption("vegan");
  await page.getByRole("button", { name: "Add to dietary" }).click();
  await page.getByLabel("Dietary 2", { exact: true }).selectOption("dairy-free");
  await page.getByRole("group", { name: "Photo" }).getByRole("button", { name: "Choose…" }).click();
  const assets = page.getByRole("dialog", { name: "Choose an asset" });
  await assets.getByRole("searchbox").fill("salad");
  await assets.getByRole("button", { name: /^Choose salad\.jpg/ }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name: "Edit dish" })).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  await page.goto("/admin/content/menuSection/section-wharf-dinner-small-plates");
  const dishes = page.getByRole("group", { name: "Dishes" });
  await dishes.getByRole("button", { name: "Add…" }).click();
  await dishes.getByRole("searchbox").fill("Beet tartare");
  await dishes.getByRole("option", { name: /Beet tartare/ }).click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  await page.goto("/admin/content/dish");
  await page.getByRole("searchbox").fill("Charred carrots");
  await page.getByRole("link", { name: "Charred carrots" }).click();
  await page.getByRole("checkbox", { name: "Sold out" }).check();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  // The published menu has both, and the vegan filter finds the new dish.
  await page.goto("/menus/wharf-dinner?diet=vegan", { waitUntil: "networkidle" });
  const tartare = page.locator(".salt-dish", { hasText: "Beet tartare" });
  await expect(tartare).toContainText("Roasted beets, horseradish, rye crumbs, dill");
  await expect(tartare.locator("abbr")).toHaveText(["VG", "DF"]);
  await expect(tartare.locator("img")).toHaveAttribute("alt", /.+/);
  await expect(page.locator(".salt-dish", { hasText: "Charred carrots" })).toContainText("Sold out");

  // 2. A page from the "Prix fixe" template.
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landing");
  await dialog.getByRole("radio", { name: /Prix fixe/ }).check();
  await dialog.getByLabel("Title", { exact: true }).fill("Valentine's prix fixe");
  await dialog.getByLabel("Address", { exact: true }).fill("/valentines");
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  // The preview frame is attached a moment after the editor opens.
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  await expect(frame().getByRole("heading", { name: "The menu" })).toBeVisible();

  // 3. Rearranged: the menu goes above the introduction.
  await showOutline(page);
  const first = () => frame().locator("main > *").first().evaluate((element) => element.textContent ?? "");
  expect(await first()).toContain("A night's set menu");
  await outline(page).getByRole("treeitem", { name: "Box", exact: true }).click();
  const toolbar = page.getByRole("toolbar", { name: "Block actions" });
  await toolbar.getByRole("button", { name: "Move up" }).click();
  await expect.poll(() => frame().locator("main > *").first().evaluate((element) => element.textContent?.includes("The menu"))).toBe(true);

  // 4. At the tablet breakpoint and up, the courses sit in two columns; on a phone, one under another.
  await page.getByRole("tab", { name: "Style" }).click();
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("md");
  const layout = await section(page, "Layout");
  await layout.getByRole("radiogroup", { name: "Display" }).getByRole("radio", { name: "Grid" }).click();
  await layout.getByRole("spinbutton", { name: "Columns" }).fill("2");
  await layout.getByRole("spinbutton", { name: "Columns" }).press("Enter");
  await expect.poll(() => frame().locator("#cms-styles").textContent()).toMatch(/@media \(min-width: ?720px\)\{[^}]*\{display:grid;grid-template-columns:repeat\(2, minmax\(0, 1fr\)\)/);

  // 5. A hover state on the button: coral, from the tokens.
  await outlineRow(page, "Button").click();
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("");
  await styles(page).getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Hover" }).click();
  const background = await section(page, "Background");
  await background.getByRole("combobox", { name: "Color" }).click();
  await page.getByRole("listbox", { name: "Color" }).getByRole("option", { name: /^coral/ }).click();
  await expect.poll(() => frame().locator("#cms-styles").textContent()).toMatch(/:hover\{background-color:var\(--color-coral\)\}/);

  // 6. The dark preview: the page takes the dark tokens.
  await page.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio", { name: "Preview in dark" }).click();
  await expect.poll(() => frame().evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(true);
  await expect.poll(() => frame().evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe("rgb(16, 22, 20)");

  // 7. Published.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const editorCss = await frame().locator("#cms-styles").textContent();

  // 8. RENDER-8: the published page is what the editor previewed, in both schemes.
  for (const scheme of ["light", "dark"] as const) {
    const visitor = await browser.newContext({ colorScheme: scheme });
    const live = await visitor.newPage();
    await live.goto("/valentines", { waitUntil: "networkidle" });
    const published = { dom: await live.locator("main").evaluate(canonical), css: await live.locator("#cms-styles").textContent(), background: await live.evaluate(() => getComputedStyle(document.documentElement).backgroundColor) };
    await visitor.close();
    expect(published.css).toBe(editorCss);
    await page.goto(`/admin/pages/${id}?scheme=${scheme}`);
    await expect.poll(() => frame()?.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(scheme === "dark");
    await expect.poll(() => frame().locator("main").evaluate(canonical)).toBe(published.dom);
    expect(await frame().evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe(published.background);
    expect(published.background).toBe(scheme === "dark" ? "rgb(16, 22, 20)" : "rgb(250, 247, 241)");
  }
});

// PREVIEW-2 to PREVIEW-4 and LAYOUT-1 (the editor's side): the site header and footer are regions, edited in place.
// The header is published here, and every page draws it, so these run with the stories.
test("PREVIEW-2: the site header is edited in place over a page, with the page around it, its own history and its own publish; the page is as it was after", async ({ page, request }) => {
  test.setTimeout(120_000);
  const frame = await openEditor(page, "page-home", { fresh: true });
  const over = page.locator(".cms-editor-over");
  const tree = outline(page);
  const header = page.getByRole("group", { name: "Site header, on every page" });
  const footer = page.getByRole("group", { name: "Site footer, on every page" });
  // The regions are locked rows above and below the page's blocks, not blocks of the page.
  const top = async (locator: Locator) => (await locator.boundingBox())!.y;
  expect(await top(header)).toBeLessThan(await top(tree));
  expect(await top(footer)).toBeGreaterThan(await top(tree));

  // The page has history of its own, and a selection.
  const blocks = await tree.getByRole("treeitem").count();
  await tree.getByRole("treeitem").first().click();
  await page.keyboard.press("ControlOrMeta+d");
  await expect(tree.getByRole("treeitem")).not.toHaveCount(blocks);
  const selected = await tree.getByRole("treeitem", { selected: true }).getAttribute("data-outline-block");

  // In the preview the header is no page block: hovering outlines it as the region, and a click selects nothing.
  const book = frame.locator("header.salt-header .cms-button");
  await frame.locator("header.salt-header .salt-menu a").first().hover();
  await expect(frame.locator('[data-cms-overlay-label="region"]')).toContainText("Site header · used on every page");
  await book.click();
  await expect(tree.getByRole("treeitem", { selected: true })).toHaveAttribute("data-outline-block", selected!);

  // Edit opens it over the page's editor, with the page around it in the preview, and a banner saying where it shows.
  await frame.getByRole("button", { name: "Edit site header" }).click();
  await expect(over.getByRole("note")).toContainText("Editing the site header, on every page");
  const inPlace = over.locator("iframe").contentFrame();
  await expect(inPlace.locator("main")).not.toBeEmpty();
  await expect(inPlace.locator('[data-cms-overlay-label="fragment"]')).toHaveText("Site header · every page");
  await over.getByRole("tree", { name: "Blocks" }).getByRole("treeitem", { name: "Button", exact: true }).click();
  const label = over.getByRole("complementary", { name: "Properties" }).getByLabel("Label", { exact: true });
  await label.fill("Book with us");
  await expect(inPlace.locator("header .cms-button")).toHaveText("Book with us");
  // Undo here is the region's: the page's duplicate stays.
  await over.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(inPlace.locator("header .cms-button")).toHaveText("Book a table");
  await over.getByRole("button", { name: "Redo" }).click();
  await expect(inPlace.locator("header .cms-button")).toHaveText("Book with us");
  // Its Publish publishes the region, on every page.
  await over.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(over.locator(".cms-publication")).toHaveText("Published");
  await expect.poll(async () => (await request.get("/our-story")).text()).toContain("Book with us<");
  // A change left as a draft stays out of the page's publish.
  await label.fill("Book with us tonight");
  await over.getByRole("button", { name: "Done" }).click();
  await expect(over).toHaveCount(0);

  // The page's editor is as it was: its selection, and its own history. Its preview shows the published header.
  await expect(tree.getByRole("treeitem", { selected: true })).toHaveAttribute("data-outline-block", selected!);
  await expect(frame.locator("header.salt-header .cms-button")).toHaveText("Book with us");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(tree.getByRole("treeitem")).toHaveCount(blocks);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const home = await (await request.get("/")).text();
  expect(home).toContain("Book with us<");
  expect(home).not.toContain("Book with us tonight");

  // A double-click opens it too, and Escape, with nothing selected, closes it.
  await frame.locator("header.salt-header .cms-button").dblclick();
  await expect(over.getByRole("note")).toContainText("Editing the site header");
  await expect(inPlace.locator("header .cms-button")).toHaveText("Book with us tonight");
  await page.keyboard.press("Escape");
  await expect(over).toHaveCount(0);
  await expect(page.getByRole("note")).toHaveCount(0);
  await expect(header).toBeVisible();
});

test("PREVIEW-3, PREVIEW-4 and LAYOUT-1: a region's fragment opens inside a page from the fragments list, its own address and the palette, and is never content", async ({ page }) => {
  test.setTimeout(90_000);
  // A region opened from the fragments list opens inside the page last edited.
  await openEditor(page, "page-story");
  await page.goto("/admin/content/fragment");
  const rows = page.locator(".cms-table tbody tr");
  await expect(rows.nth(0)).toHaveAttribute("data-region", "header");
  await expect(rows.nth(1)).toHaveAttribute("data-region", "footer");
  await rows.nth(0).getByRole("link", { name: "Site header · every page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/page-story\/fragments\/region-header\/region-header(\?|$)/);
  await expect(page.getByRole("note")).toContainText("Editing the site header, on every page");
  // Its own address leads there too, and it can't be deleted.
  await page.goto("/admin/fragments/region-footer");
  await expect(page).toHaveURL(/\/admin\/pages\/page-story\/fragments\/region-footer\/region-footer(\?|$)/);
  await page.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Duplicate fragment" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /^Delete/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.goto("/admin/content/fragment/region-header");
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  const refused = await page.request.post("/admin/api/deleteEntry", { headers: { "x-cms-editor": "1" }, data: { args: ["region-header"] } });
  expect(refused.status()).toBe(409);

  // The palette, away from a page's editor: the region opens in place on the home page.
  await page.goto("/admin");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("edit site footer");
  await page.getByRole("option", { name: /Edit site footer/ }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/page-home\/fragments\/region-footer\/region-footer(\?|$)/);

  // In a page's editor, the regions are no content to insert, and the palette opens one over the page.
  await openEditor(page, "page-story");
  const insert = await showInsert(page);
  await expect(insert.getByRole("group", { name: "Fragments" })).toBeVisible();
  await expect(insert.getByRole("button", { name: /^Add fragment Site/ })).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("edit site header");
  await page.getByRole("option", { name: /Edit site header/ }).click();
  await expect(page.locator(".cms-editor-over").getByRole("note")).toContainText("Editing the site header");
  await expect(page).toHaveURL(/\/admin\/pages\/page-story(\?|$)/);
});
