import type { Locator, Page } from "@playwright/test";
import { expect, openEditor, outline, outlineRow, publish, showInsert, showOutline, test, tagNames } from "@cms/e2e";

test("FRAG-6: a fragment placed twice renders inline with each place's parameters, and the island inside it hydrates both times", async ({ page, request }) => {
  await page.goto("/fragments");
  const promos = page.locator("main > section");
  await expect(promos).toHaveCount(2);
  // The fragment's own values, and the second place's parameters: a text, a reference and an island's prop.
  await expect(promos.nth(0).getByRole("heading", { level: 2 })).toHaveText("Featured");
  await expect(promos.nth(0).getByRole("heading", { level: 3 })).toHaveText("Mug");
  await expect(promos.nth(1).getByRole("heading", { level: 2 })).toHaveText("For the road");
  await expect(promos.nth(1).getByRole("heading", { level: 3 })).toHaveText("Tote");
  // A fragment inside the fragment, with the value the outer one gives it.
  await expect(promos.nth(0).getByRole("link", { name: "Browse everything" })).toHaveAttribute("href", "/shop");
  // The fragment's styles reach both places, each under a class of its own.
  for (const promo of await promos.all()) await expect(promo).toHaveCSS("padding-top", "24px");
  expect(await promos.evaluateAll((nodes) => new Set(nodes.map((node) => node.className)).size)).toBe(2);

  // Each island is its own: opening one leaves the other closed.
  const first = promos.nth(0).getByRole("button", { name: "Why this one?" });
  const second = promos.nth(1).getByRole("button", { name: "Why a tote?" });
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await expect(promos.nth(0).getByText("Because we use it every day.")).toBeVisible();
  await expect(second).toHaveAttribute("aria-expanded", "false");
  await second.click();
  await expect(second).toHaveAttribute("data-clicks", "1");
  await expect(first).toHaveAttribute("data-clicks", "1");

  // The page depends on both fragments and on what each place's parameters point at: an entry's own tag, or one of its views.
  const tags = tagNames((await request.get("/fragments")).headers()["x-cms-tags"]).map((tag) => tag.split("~")[0]);
  expect(tags).toEqual(expect.arrayContaining(["frag-promo", "frag-badge", "prod-mug", "prod-tote", "page-shop", "page-fragments"]));
});

test("FRAG-5: the site's footer is a fragment the settings point at, on every page, missing ones included", async ({ page, request }) => {
  for (const path of ["/", "/about", "/fragments"]) {
    await page.goto(path);
    await expect(page.locator("body > footer").getByRole("link", { name: "About this site" })).toHaveAttribute("href", "/about");
  }
  // A path with no page still has the site around it.
  const missing = await request.get("/no-such-page");
  expect(missing.status()).toBe(404);
  expect(/<footer>[\s\S]*<a class="v-Button-primary" href="\/about">About this site<\/a>[\s\S]*<\/footer>/.test(await missing.text())).toBe(true);
});

// What a person folded is kept with their preferences: the Insert panel's tests start from the config's word. They sign
// in as the editor (the outline's spec uses the designer), so what they fold isn't what the other specs, as the admin, find folded.
const asEditor = (page: Page) => page.context().request.post("/admin/login", { form: { username: "editor", password: "editor" } });
const forget = (page: Page) =>
  page.request.post("/admin/api/savePreference", { headers: { "x-cms-editor": "1" }, data: { args: ["insertFolded", {}] } }).then((response) => expect(response.ok()).toBe(true));
const fold = (page: Page, group: string) => page.getByRole("region", { name: "Add block" }).getByRole("group", { name: group }).getByRole("button", { name: new RegExp(`^${group}`) });
const LAB = "page-fragment-lab";
/** The Insert panel's Fragments section, opened if it is folded (INSERT-5). */
const fragmentsGroup = async (page: Page) => {
  const group = (await showInsert(page)).getByRole("group", { name: "Fragments" });
  const fold = group.getByRole("button", { name: /^Fragments/ });
  if ((await fold.getAttribute("aria-expanded")) === "false") await fold.click();
  return group;
};
/** The fragments that can go where the insertion point is: the others are listed, dimmed. */
const fitting = (group: Locator) => group.locator("[data-fragment]:not([aria-disabled])");
const parameters = (page: Page) => page.getByRole("group", { name: "Parameters" });
const saved = (page: Page) => expect(page.getByRole("status")).toHaveText("Saved", { timeout: 10_000 });

test.describe("fragments in the editor", () => {
  // These change the fragment lab page and the lab's own fragments, which nothing else shows.
  test.describe.configure({ mode: "serial" });

  test("FRAG-3: fragments are in the Insert panel, with search; an instance is one row of the outline and has its own look on the canvas", async ({ page }) => {
    const frame = await openEditor(page, LAB, { fresh: true });
    // One row for the instance, named after its fragment. What is inside it is not the page's.
    await expect(outlineRow(page, "Lab note Fragment")).toBeVisible();
    await expect(outline(page).getByRole("treeitem")).toHaveCount(8);

    // A click anywhere inside it on the canvas selects the instance, which is outlined and labelled as a fragment.
    await frame.getByRole("heading", { name: "This page's note" }).click();
    await expect(outlineRow(page, "Lab note Fragment")).toHaveAttribute("aria-selected", "true");
    await expect(frame.locator('[data-cms-overlay] [data-cms-overlay-label="fragment"]')).toHaveText("Lab note");
    await frame.getByRole("heading", { name: "Fragment lab" }).click();
    await expect(frame.locator('[data-cms-overlay] [data-cms-overlay-label="block"]')).toHaveText("Hero");

    // The Insert panel lists fragments in a group of their own, and its search finds them by name.
    const fragments = await fragmentsGroup(page);
    await expect(fragments.locator("[data-fragment]")).toContainText(["Footer", "Lab card", "Lab note", "Product promo", "Shop badge"]);
    const insert = page.getByRole("region", { name: "Add block" });
    await insert.getByRole("searchbox", { name: "Search blocks" }).fill("lab c");
    await expect(insert.locator("[data-fragment]")).toHaveText([/^Lab card/]);
    await expect(insert.locator(".cms-insert-item")).toHaveCount(0);

    // Adding one places an instance after the selection, drawn with the fragment's blocks.
    await insert.getByRole("button", { name: "Add fragment Lab card" }).click();
    await showOutline(page);
    await expect(outline(page).getByRole("treeitem")).toHaveText([/Hero/, /Lab card\s*Fragment/, /Lab note\s*Fragment/, /Section/, /Rich text/, /Rich text/, /Grid/, /Cells/, /Product card/]);
    await expect(outlineRow(page, "Lab card Fragment")).toHaveAttribute("aria-selected", "true");
    await expect(frame.locator("main > article").getByRole("heading", { name: "Mug" })).toBeVisible();
    await saved(page);
  });

  test("INSERT-5: fragments are a folded section, one to a row with what is at their top; one that can't go here is dimmed and says why, and the search finds them folded or not", async ({ page }) => {
    await asEditor(page);
    await openEditor(page, "page-fragment-lab", { fresh: true });
    await forget(page);
    const frame = await openEditor(page, "page-fragment-lab");
    const palette = await showInsert(page);
    const section = palette.getByRole("group", { name: "Fragments" });
    await expect(fold(page, "Fragments")).toHaveAttribute("aria-expanded", "false");
    await expect(fold(page, "Fragments")).toHaveText(/^Fragments\s*\d+$/);
    await expect(section.locator("[data-fragment]")).toHaveCount(0);

    // Found by name while folded.
    await palette.getByRole("searchbox", { name: "Search blocks" }).fill("promo");
    await expect(section.locator("[data-fragment]")).toHaveText([/^Product promo/]);
    await palette.getByRole("searchbox", { name: "Search blocks" }).fill("");

    // Open: a row each, the whole name and the components at its top in smaller text.
    await fold(page, "Fragments").click();
    // The heading's count is the number of rows: other tests add fragments as they run, so it is read, not fixed.
    const count = Number((await fold(page, "Fragments").textContent())!.replace(/\D+/g, ""));
    await expect(section.locator("[data-fragment]")).toHaveCount(count);
    const card = section.getByRole("button", { name: "Add fragment Lab card" });
    await expect(card.locator(".cms-insert-fragment-name")).toHaveText("Lab card");
    await expect(card.locator(".cms-insert-fragment-roots")).toHaveText("Product card");
    expect(await section.locator(".cms-insert-fragment-name").evaluateAll((names) => names.filter((name) => name.scrollWidth > name.clientWidth).length)).toBe(0);

    // Into the grid's cells, which take product cards only, the others stay listed, dimmed, with the reason.
    await showOutline(page);
    await outlineRow(page, "Grid cells").click();
    await showInsert(page);
    const note = section.getByRole("button", { name: "Add fragment Lab note" });
    await expect(note).toHaveAttribute("aria-disabled", "true");
    await expect(note).toHaveAccessibleDescription("This fragment has Section at its top, which is not allowed here.");
    await expect(card).not.toHaveAttribute("aria-disabled");
    // A dimmed one adds nothing; the other is added on a click.
    const cells = frame.locator("article", { has: frame.getByRole("heading", { name: "Cap" }) }).locator("xpath=..");
    await note.click({ force: true });
    await expect(cells.locator("article")).toHaveCount(1);
    await card.click();
    await expect(cells.locator("article")).toHaveCount(2);
    await forget(page);
  });

  test("FRAG-8: a fragment is offered, and can be dropped, only where every block at its top is allowed", async ({ page }) => {
    const frame = await openEditor(page, LAB, { fresh: true });
    // The grid's cells take product cards only: of all the fragments, one has nothing but a product card at its top.
    await outlineRow(page, "Grid cells").click();
    const fragments = await fragmentsGroup(page);
    await expect(fitting(fragments)).toHaveText([/^Lab card/]);
    await fragments.getByRole("button", { name: "Add fragment Lab card" }).click();
    const cells = frame.locator("article", { has: frame.getByRole("heading", { name: "Cap" }) }).locator("xpath=..");
    await expect(cells.locator("article")).toHaveCount(2);

    // The same rule decides a drop: over the grid's cells, a fragment with a section at its top is refused, and says why.
    // In the preview's own coordinates, which is what a drag reports there.
    const cell = await cells.locator("article").first().evaluate((element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    });
    const target = (roots: string[]) =>
      frame.evaluate(
        ([x, y, given]) => {
          const bridge = (window as unknown as { __cmsPreview: { dropTargetAt(x: number, y: number, dragged: unknown): { ok: boolean; reason?: string; slot: string } | null; clearDrop(): void } }).__cmsPreview;
          const found = bridge.dropTargetAt(x as number, y as number, { type: "Fragment", roots: given });
          bridge.clearDrop();
          return found;
        },
        [cell.x + cell.width / 2, cell.y + 2, roots] as const,
      );
    expect(await target(["Section"])).toMatchObject({ slot: "cells", ok: false, reason: "This fragment has Section at its top, which is not allowed here." });
    expect(await target(["ProductCard"])).toMatchObject({ slot: "cells", ok: true });

    // A page type with a short list: a blog page takes rich text, images and buttons, so only fragments made of those.
    await openEditor(page, "page-blog-hello");
    const onBlog = await fragmentsGroup(page);
    await expect(fitting(onBlog)).toHaveText([/^Footer/, /^Shop badge/]);
  });

  test("FRAG-9: detach turns an instance into ordinary blocks with its values applied, and undo brings the instance back", async ({ page }) => {
    const frame = await openEditor(page, LAB, { fresh: true });
    const before = await frame.locator("main").innerHTML();
    await outlineRow(page, "Lab note Fragment").click();
    await page.getByRole("button", { name: "Detach" }).click();
    // The fragment's blocks are the page's own now: a section holding text and a button, selected.
    await expect(outlineRow(page, "Lab note Fragment")).toHaveCount(0);
    await expect(outline(page).getByRole("treeitem")).toHaveText([/Hero/, /Section/, /Rich text/, /Button/, /Section/, /Rich text/, /Rich text/, /Grid/, /Cells/, /Product card/]);
    await expect(outline(page).getByRole("treeitem", { selected: true })).toHaveText(/Section/);
    // The page looks the same, once the blocks' own references have been read: the instance's heading went with them, not the fragment's.
    await expect.poll(() => frame.locator("main").innerHTML()).toBe(before);
    await page.getByLabel("Heading", { exact: true }).fill("Now the page's own");
    await expect(frame.getByRole("heading", { name: "Now the page's own" })).toBeVisible();

    await page.getByRole("button", { name: "Undo" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(outlineRow(page, "Lab note Fragment")).toBeVisible();
    await expect(outline(page).getByRole("treeitem")).toHaveCount(8);
    await expect.poll(() => frame.locator("main").innerHTML()).toBe(before);
  });

  test("FRAG-2: sibling blocks become a fragment, with an instance where they were; the fragment is an entry with drafts, history and where-used", async ({ page }) => {
    const frame = await openEditor(page, LAB, { fresh: true });
    const before = await frame.locator("main").innerHTML();
    const name = `Two lines ${Date.now()}`;
    // Two siblings: the first by a click, the second with Shift.
    const texts = outline(page).getByRole("treeitem", { name: "Rich text", exact: true });
    await texts.nth(0).click();
    await texts.nth(1).click({ modifiers: ["Shift"] });
    await expect(outline(page).getByRole("treeitem", { selected: true })).toHaveCount(2);
    await texts.nth(1).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Create fragment from 2 blocks…" }).click();
    const dialog = page.getByRole("dialog", { name: "Create fragment" });
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByRole("button", { name: "Create fragment" }).click();

    // One instance where the two blocks were, and the page looks as it did.
    await expect(outlineRow(page, `${name} Fragment`)).toHaveAttribute("aria-selected", "true");
    await expect(outline(page).getByRole("treeitem", { name: "Rich text", exact: true })).toHaveCount(0);
    await expect.poll(() => frame.locator("main").innerHTML()).toBe(before);
    await saved(page);

    // It is not published yet, so the page can't be published with it (FETCH-5).
    await publish(page);
    await expect(page.getByRole("list", { name: "Problems" })).toContainText("points at something that isn't published yet");

    // Undo puts the blocks back. The fragment stays, as an entry of its own.
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(outline(page).getByRole("treeitem", { name: "Rich text", exact: true })).toHaveCount(2);
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(outlineRow(page, `${name} Fragment`)).toBeVisible();
    await saved(page);

    // In the content list, as a draft; its own screen has what every entry has.
    await page.goto("/admin/content/fragment");
    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toContainText("Draft");
    await row.getByRole("link").click();
    await expect(page).toHaveURL(/\/admin\/fragments\//);
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    await expect(page.getByRole("note").filter({ hasText: "Editing fragment, used on 1 page" }).getByRole("link", { name: "Fragment lab" })).toBeVisible();
    await publish(page);
    await expect(page.locator(".cms-publication")).toHaveText("Published");
    await page.getByRole("button", { name: "About this fragment" }).click();
    await expect(page.getByRole("heading", { name: "Referenced by" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Referenced by" })).toContainText("Fragment lab · Landing page › a block (draft)");
    await expect(page.getByRole("region", { name: "History" })).toContainText("Current version · version 1");
    // In use, so it can't be deleted from under the page.
    await page.getByRole("button", { name: "Delete fragment…" }).click();
    const deleting = page.getByRole("dialog", { name: /^Delete/ });
    await expect(deleting).toContainText("Other content references this fragment");
    await expect(deleting.getByRole("button", { name: "Delete fragment" })).toBeDisabled();
    await deleting.getByRole("button", { name: "Cancel" }).click();
  });

  test("FRAG-4: an instance sets the fragment's parameters with the inputs of the fields they stand for; one left empty falls back", async ({ page, request }) => {
    const frame = await openEditor(page, LAB, { fresh: true });
    await outlineRow(page, "Lab note Fragment").click();
    await expect(page.getByRole("heading", { name: "Lab note", level: 2 })).toBeVisible();
    // The fragment offers its section's heading and its button's link. This place sets the first.
    const heading = parameters(page).getByLabel("Heading", { exact: true });
    await expect(heading).toHaveValue("This page's note");
    await expect(parameters(page)).toContainText("Falls back to the fragment's default value.");
    await heading.fill("Changed here");
    await expect(frame.getByRole("heading", { name: "Changed here" })).toBeVisible();
    // Cleared, the fragment's own heading shows.
    await parameters(page).getByRole("button", { name: "Use the fragment's heading" }).click();
    await expect(frame.getByRole("heading", { name: "A note" })).toBeVisible();
    await expect(heading).toHaveValue("");
    await heading.fill("Kept");
    // The inputs stay while what the page shows is fetched again for the new values, so nothing typed is lost to it.
    await heading.evaluate((element) => element.setAttribute("data-kept", ""));
    const fetched = page.waitForResponse((response) => response.url().includes("resolveContent"));

    // A link parameter has the link input, and is resolved like any link: here to another page's address.
    await expect(frame.getByRole("link", { name: "Read on" })).toHaveAttribute("href", "/about");
    await parameters(page).getByLabel("Link type").selectOption("external");
    await fetched;
    await expect(frame.getByRole("heading", { name: "Kept" })).toBeVisible();
    await expect(parameters(page).locator("[data-kept]")).toHaveValue("Kept");
    await parameters(page).getByLabel("Link address").fill("https://example.com/elsewhere");
    await expect(frame.getByRole("link", { name: "Read on" })).toHaveAttribute("href", "https://example.com/elsewhere");
    await saved(page);

    await publish(page);
    await expect(page.locator(".cms-publication")).toHaveText("Published");
    const html = await (await request.get("/fragment-lab")).text();
    expect(html).toContain("<h2>Kept</h2>");
    expect(html).toContain('<a class="v-Button-primary" href="https://example.com/elsewhere">Read on</a>');
  });

  test("FRAG-3, FRAG-4, PARAM-1, PARAM-2, PARAM-3 and BARE-1: a fragment is edited in place, inside a boundary on the page; its parameters are chosen in the Fragment tab, which says what one is, and a parameter's field is marked; on its own it is drawn as itself; publishing it changes the pages that show it", async ({ page, request }) => {
    await openEditor(page, LAB, { fresh: true });
    expect((await request.get("/fragment-lab")).headers()["x-cms-cache"]).toBeDefined();
    await outlineRow(page, "Lab note Fragment").click();
    await page.getByRole("button", { name: "Edit fragment", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/pages\/page-fragment-lab\/fragments\/fraglabnote\/frag-lab-note/);
    await expect(page.getByRole("note").filter({ hasText: "Editing fragment, used on 1 page" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Lab note", level: 1 })).toBeVisible();

    // The outline is the fragment's now; the canvas is still the page, with the instance inside a frame of its own.
    await expect(outline(page).getByRole("treeitem")).toHaveText([/Section/, /Rich text/, /Button/]);
    const inPlace = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
    await expect(inPlace.getByRole("heading", { name: "Fragment lab" })).toBeVisible();
    // PROTO-4: with nothing selected and the pointer elsewhere, nothing of the editor's is drawn on the fragment; over it, its boundary shows.
    const boundary = inPlace.locator('[data-cms-overlay] [data-cms-overlay-label="fragment"]');
    await expect(boundary).toHaveCount(0);
    await inPlace.getByRole("link", { name: "Read on" }).hover();
    await expect(boundary).toHaveText("Fragment: Lab note");
    // What is inside is the fragment's blocks, selected and edited as blocks are.
    await inPlace.getByRole("link", { name: "Read on" }).click();
    await expect(outlineRow(page, "Button")).toHaveAttribute("aria-selected", "true");
    // The page around it is out of reach: a click there selects nothing, as Escape does, and the fragment stays in scope.
    await inPlace.getByRole("heading", { name: "Fragment lab" }).click();
    await expect(outline(page).getByRole("treeitem", { selected: true })).toHaveCount(0);
    await page.getByRole("tab", { name: "Outline" }).hover();
    await expect(inPlace.locator("[data-cms-overlay] [data-cms-overlay-label]")).toHaveCount(0);
    await expect(page).toHaveURL(/\/admin\/pages\/page-fragment-lab\/fragments\/fraglabnote\/frag-lab-note/);
    await expect(outline(page).getByRole("treeitem")).toHaveText([/Section/, /Rich text/, /Button/]);
    await inPlace.getByRole("link", { name: "Read on" }).click();
    await expect(outlineRow(page, "Button")).toHaveAttribute("aria-selected", "true");
    await page.getByLabel("Label", { exact: true }).fill("Read more");
    await expect(inPlace.getByRole("link", { name: "Read more" })).toBeVisible();

    // PARAM-3: a field that is a parameter says so by its label; there is no checkbox under any field.
    await expect(page.getByRole("button", { name: "To is a parameter. Show it in the Fragment tab" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Label is a parameter/ })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: /is a parameter$/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
    // PARAM-1 and PARAM-2: the Fragment tab says what a parameter is, and adds one from the fragment's blocks and their fields.
    await page.getByRole("tab", { name: "Fragment", exact: true }).click();
    const parametersTab = page.getByRole("region", { name: "Parameters" });
    await expect(parametersTab).toContainText("A parameter is a field that each page using this fragment can set for itself.");
    const listed = parametersTab.getByRole("listitem");
    await expect(listed).toHaveCount(2);
    const add = parametersTab.getByRole("group", { name: "Add a parameter" });
    await expect(add.getByLabel("Block", { exact: true }).locator("option")).toHaveText(["Section", "Rich text", "Button"]);
    await add.getByLabel("Block", { exact: true }).selectOption({ label: "Button" });
    // The link is a parameter already, so only the label is offered.
    await expect(add.getByLabel("Field", { exact: true }).locator("option")).toContainText(["Label"]);
    await expect(add.getByLabel("Field", { exact: true }).locator("option", { hasText: /^To$/ })).toHaveCount(0);
    await add.getByLabel("Field", { exact: true }).selectOption({ label: "Label" });
    await add.getByRole("button", { name: "Add parameter" }).click();
    await expect(listed).toHaveCount(3);
    // Typed a key at a time, the name keeps the focus.
    await listed.nth(2).getByRole("textbox").pressSequentially("Button words");
    await expect(listed.nth(2).getByRole("textbox")).toBeFocused();
    await expect(listed.nth(2).getByRole("textbox")).toHaveValue("Button words");
    // The mark by the field leads to its entry here.
    await outlineRow(page, "Button").click();
    await page.getByRole("tab", { name: "Content", exact: true }).click();
    await page.getByRole("button", { name: "Label is a parameter. Show it in the Fragment tab" }).click();
    await expect(page.getByRole("region", { name: "Parameters" }).getByRole("listitem").nth(2).getByRole("textbox")).toBeFocused();
    await saved(page);

    // Back on the page, the instance shows the fragment as published (OWN-1): its draft shows in its own editor only.
    await page.getByRole("button", { name: "Back to the page" }).click();
    await expect(page).toHaveURL(/\/admin\/pages\/page-fragment-lab(\?|$)/);
    await outlineRow(page, "Lab note Fragment").click();
    const back = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
    await expect(back().getByRole("link", { name: "Read on" })).toBeVisible();
    await expect(parameters(page).getByLabel("Button words", { exact: true })).toHaveCount(0);

    // Nothing is public until the fragment is published. Then every page that shows it is new (CACHE-3).
    expect(await (await request.get("/fragment-lab")).text()).toContain(">Read on</a>");
    expect((await request.get("/fragment-lab")).headers()["x-cms-cache"]).toBe("hit");
    await page.getByRole("button", { name: "Open fragment on its own" }).click();
    await expect(page).toHaveURL(/\/admin\/fragments\/frag-lab-note/);
    await expect(page.getByRole("heading", { name: "Lab note", level: 1 })).toBeVisible();
    // BARE-1: on a canvas of its own the fragment is drawn as itself: no layout's header or footer, no page heading.
    const alone = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
    await expect(alone.getByRole("link", { name: "Read more" })).toBeVisible();
    await expect(alone.locator("#cms-root header, #cms-root footer, #cms-root h1")).toHaveCount(0);
    await publish(page);
    await expect(page.locator(".cms-publication")).toHaveText("Published");
    const after = await request.get("/fragment-lab");
    expect(after.headers()["x-cms-cache"]).toBe("miss");
    expect(await after.text()).toContain(">Read more</a>");

    // Published, the page's instance has the new parameter, by the name it was given, and shows the new label.
    await openEditor(page, LAB);
    await outlineRow(page, "Lab note Fragment").click();
    await expect(parameters(page).getByLabel("Button words", { exact: true })).toHaveValue("");
    await expect(back().getByRole("link", { name: "Read more" })).toBeVisible();
    await parameters(page).getByLabel("Button words", { exact: true }).fill("Only here");
    await expect(back().getByRole("link", { name: "Only here" })).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
  });

  test("FRAG-3: a fragment opens by itself on a canvas of its own, with the viewport controls, and says where it is used, at any depth", async ({ page }) => {
    await page.goto("/admin/fragments/frag-lab-card");
    await expect(outline(page).getByRole("treeitem")).toHaveText([/Product card/]);
    const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
    // Only the fragment is on the canvas.
    await expect(frame.locator("main > *")).toHaveCount(1);
    await expect(frame.getByRole("heading", { name: "Mug" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Preview size" })).toBeVisible();
    await page.getByRole("radiogroup", { name: "Device" }).getByRole("radio", { name: /Mobile/ }).click();
    await expect(page.locator('iframe[title="Preview"]')).toHaveCSS("width", "390px");
    // It has no address, so there is no draft link; it is published like anything else.
    await expect(page.getByRole("button", { name: "View draft" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeVisible();

    // A fragment inside another is used wherever that one is: the badge is on the fragments page through the promo.
    await page.goto("/admin/fragments/frag-badge");
    await expect(page.getByRole("note").filter({ hasText: "Editing fragment, used on 1 page" }).getByRole("link", { name: "Fragments" })).toBeVisible();
    // A fragment can't be placed inside itself: it is listed to itself dimmed, and says why.
    const fragments = await fragmentsGroup(page);
    await expect(fitting(fragments).filter({ hasText: "Lab card" })).toBeVisible();
    await expect(fragments.getByRole("button", { name: "Add fragment Shop badge" })).toHaveAttribute("aria-disabled", "true");
    await expect(fragments.getByRole("button", { name: "Add fragment Shop badge" })).toHaveAccessibleDescription("A fragment can't be placed inside itself.");
  });
});
