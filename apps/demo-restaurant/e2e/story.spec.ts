import type { APIRequestContext, Locator, Page } from "@playwright/test";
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

// REGION-3 and REGION-4 (the editor's side): the site header and footer are regions, each one component, selected
// from any page. The header is published here, and every page draws it, so these run with the stories.
test("REGION-3: one click on the site header in a page's preview selects it, with its fields, its own history and its own Publish; a click on the page goes back to the page as it was", async ({ page, request }) => {
  test.setTimeout(120_000);
  const frame = await openEditor(page, "page-home", { fresh: true });
  const tree = outline(page);
  const header = page.getByRole("button", { name: /^Site header, on every page/ });
  const footer = page.getByRole("button", { name: /^Site footer, on every page/ });
  // The regions are rows above and below the page's blocks, not blocks of the page.
  const top = async (locator: Locator) => (await locator.boundingBox())!.y;
  expect(await top(header)).toBeLessThan(await top(tree));
  expect(await top(footer)).toBeGreaterThan(await top(tree));

  // The page has history of its own, and a selection.
  const blocks = await tree.getByRole("treeitem").count();
  await tree.getByRole("treeitem").first().click();
  await page.keyboard.press("ControlOrMeta+d");
  await expect(tree.getByRole("treeitem")).not.toHaveCount(blocks);

  // One click on the header selects it: its label, where it stands, its own Publish and its fields, and nothing a block of a page has.
  const book = frame.locator("header.salt-header .cms-button");
  await book.click();
  const region = page.getByRole("region", { name: "Site header, on every page" });
  await expect(region.getByRole("heading", { name: "Site header · every page" })).toBeVisible();
  await expect(header).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tab", { name: "Style" })).toHaveCount(0);
  await expect(page.getByText("Parameter, so each use can set its own value")).toHaveCount(0);
  await expect(region.getByRole("group", { name: "Menus", exact: true }).getByRole("textbox", { name: /^Label/ })).toHaveValue("Menus");
  const label = region.getByRole("group", { name: "Booking button" }).getByLabel("Label", { exact: true });
  await expect(label).toHaveValue("Book a table");
  await label.fill("Book with us");
  await expect(book).toHaveText("Book with us");
  // Unpublished, said on its outline row and on the canvas.
  await expect(page.getByRole("button", { name: "Site header, on every page, unpublished changes" })).toBeVisible();
  await expect(frame.locator('[data-cms-overlay-label="fragment"]')).toContainText("Site header · every page · unpublished");
  // Undo is the region's while it is selected: the page's duplicate stays.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(book).toHaveText("Book a table");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(book).toHaveText("Book with us");
  await expect(tree.getByRole("treeitem")).not.toHaveCount(blocks);
  // Its Publish publishes the region, on every page.
  await region.getByRole("button", { name: "Publish site header" }).click();
  await expect.poll(async () => (await request.get("/our-story")).text()).toContain("Book with us<");
  await expect(page.getByRole("button", { name: "Site header, on every page" })).toBeVisible();
  // A change left as a draft shows here, marked, and stays out of the page's publish.
  await label.fill("Book with us tonight");
  await expect(book).toHaveText("Book with us tonight");

  // A click on the page goes back to it, at the block clicked, with its own history.
  await frame.locator("main h1").first().click();
  await expect(region).toHaveCount(0);
  await expect(header).toHaveAttribute("aria-pressed", "false");
  await expect(tree.getByRole("treeitem", { selected: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(tree.getByRole("treeitem")).toHaveCount(blocks);
  await expect(book).toHaveText("Book with us tonight");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const home = await (await request.get("/")).text();
  expect(home).toContain("Book with us<");
  expect(home).not.toContain("Book with us tonight");

  // Escape, from the region, goes back to the page too.
  await header.click();
  await expect(region).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(region).toHaveCount(0);
});

test("REGION-4: the palette, the Layout item and a region's own address open a page with the region selected; a component region is no fragment anywhere", async ({ page }) => {
  test.setTimeout(90_000);
  const selected = (name: string) => page.getByRole("region", { name: `${name}, on every page` });
  // Not among the fragments.
  await openEditor(page, "page-story");
  await page.goto("/admin/content/fragment");
  await expect(page.locator(".cms-table")).toBeVisible();
  await expect(page.locator("[data-region]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Site (header|footer)/ })).toHaveCount(0);
  // Its own address leads to the page last opened, with it selected.
  await page.goto("/admin/fragments/region-footer");
  await expect(page).toHaveURL(/\/admin\/pages\/page-story(\?(?!.*region=)|$)/);
  await expect(selected("Site footer")).toBeVisible();
  // The Layout item in the navigation, and the palette away from a page's editor.
  await page.goto("/admin");
  await page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Layout" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/page-story(\?(?!.*region=)|$)/);
  await expect(selected("Site header")).toBeVisible();
  await page.goto("/admin");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("edit site footer");
  await page.getByRole("option", { name: /Edit site footer/ }).click();
  await expect(selected("Site footer")).toBeVisible();
  // In a page's editor the palette selects it where it is, and it is nothing to insert.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("edit site header");
  await page.getByRole("option", { name: /Edit site header/ }).click();
  await expect(selected("Site header")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/pages\/page-story(\?(?!.*region=)|$)/);
  const insert = await showInsert(page);
  // A search lists fragments whether their section is folded or not (INSERT-5).
  await insert.getByRole("searchbox", { name: "Search blocks" }).fill("Site");
  await expect(insert.getByRole("button", { name: /^Add fragment Site/ })).toHaveCount(0);
  const refused = await page.request.post("/admin/api/deleteEntry", { headers: { "x-cms-editor": "1" }, data: { args: ["region-header"] } });
  expect(refused.status()).toBe(409);
});

// DIFF-6 in a demo: the site footer, a layout region edited apart from any page, shows what its draft changes from
// its own status, in words and drawn. The draft is the test's own, and is discarded after.
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> | null }).value;
};

test("DIFF-6: the site footer's draft is compared with what is published, from the footer's own status, in words and drawn", async ({ page }) => {
  const id = "region-footer";
  const entry = (await call(page.request, "loadEntry", id)) as { data: { blocks: { props: Record<string, unknown> }[] } };
  const [footer, ...rest] = entry.data.blocks;
  const note = `${String(footer!.props.note ?? "")} Closed on Mondays.`.trim();
  expect((await call(page.request, "saveDraft", id, { ...entry.data, blocks: [{ ...footer!, props: { ...footer!.props, note } }, ...rest] }))?.ok).toBe(true);
  try {
    await page.goto("/admin/pages/page-home");
    await page.getByRole("button", { name: /^Site footer, on every page/ }).click();
    const inspector = page.getByRole("region", { name: "Site footer, on every page" });
    await inspector.getByRole("button", { name: "Published · unpublished changes" }).click();
    const dialog = page.getByRole("dialog", { name: /^What changed in/ });
    await expect(dialog.getByRole("list", { name: "Changes" }).locator(":scope > li")).toHaveText([/^Changed Site footer[\s\S]*1st on the site footer\s*Note[\s\S]*Put in: [\s\S]*Closed on Mondays\.$/]);
    await expect(dialog.frameLocator('iframe[title="Published, as the site draws it"]').getByText("Closed on Mondays.")).toHaveCount(0);
    await expect(dialog.frameLocator('iframe[title="Draft, as the site draws it"]').getByText("Closed on Mondays.")).toBeVisible();
    await expect(dialog.frameLocator('iframe[title="Draft, as the site draws it"]').locator('[data-cms-mark="changed"]')).toHaveCount(1);
  } finally {
    await call(page.request, "discardDraft", id);
  }
});
