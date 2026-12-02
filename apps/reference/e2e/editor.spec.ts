import type { Locator } from "@playwright/test";
import { canonical, expect, openEditor, outline, outlineRow, pageAction, showInsert, showOutline, test } from "@cms/e2e";
import { components } from "./pages";

test("the page list links to the editor without a page load", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("row", { name: /About \/about .*Landing page Published/ })).toBeVisible();
  await page.getByRole("link", { name: "Sandbox" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/page-sandbox(\?|$)/);
  await expect(page.getByRole("heading", { name: "Sandbox", level: 1 })).toBeVisible();
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: /Pages/ }).click();
  await expect(page.getByRole("heading", { name: "Pages", level: 1 })).toBeVisible();
});

test.describe("editing the sandbox page", () => {
  test.describe.configure({ mode: "serial" });

  test("EDIT-2: selecting a block outlines it without touching the page's DOM or layout", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const before = await frame.locator("main").evaluate(canonical);
    const box = await frame.getByRole("heading", { name: "Cards" }).boundingBox();

    // Hovering outlines and labels the block under the pointer, before anything is selected.
    const overlay = frame.locator("[data-cms-overlay]");
    await expect(overlay.locator("div")).toHaveCount(0);
    await frame.locator("dl dt").hover();
    await expect(overlay.getByText("Stat", { exact: true })).toBeVisible();
    expect(await frame.locator("main").evaluate(canonical)).toBe(before);

    await frame.getByText("Editor tests change this page.").click();
    await expect(page.getByLabel("subtitle")).toHaveValue("Editor tests change this page.");
    await expect(overlay.getByText("Hero")).toBeVisible();

    expect(await frame.locator("main").evaluate(canonical)).toBe(before);
    expect(await frame.getByRole("heading", { name: "Cards" }).boundingBox()).toEqual(box);
    expect(await frame.locator("main [data-cms-overlay]").count()).toBe(0);

    await outlineRow(page, "Stat").click();
    await expect(overlay.getByText("Stat", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Label", { exact: true })).toHaveValue("Edits");
  });

  test("EDIT-4: a prop edit updates the preview in place, and a saved draft leaves the published page alone", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const subtitle = `Edited ${Date.now()}`;
    await frame.locator("main").evaluate((main) => {
      (window as unknown as { kept: Element[] }).kept = [...main.querySelectorAll("*")];
    });

    await frame.getByRole("heading", { level: 1 }).click();
    await page.getByLabel("subtitle").fill(subtitle);
    await expect(frame.getByText(subtitle)).toBeVisible();

    const same = await frame.locator("main").evaluate((main) => {
      const kept = (window as unknown as { kept: Element[] }).kept;
      const now = [...main.querySelectorAll("*")];
      return now.length === kept.length && now.every((node, index) => node === kept[index]);
    });
    expect(same).toBe(true);

    await expect(page.getByRole("status")).toHaveText("Not saved");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved");

    await page.goto("/sandbox");
    await expect(page.getByText("Editor tests change this page.")).toBeVisible();
    const reopened = await openEditor(page, "page-sandbox");
    await expect(reopened.getByText(subtitle)).toBeVisible();
  });

  test("EDIT-7: the style panel edits tokens, raw values and breakpoint overrides, live", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const hero = frame.locator("main > header");
    const original = await hero.elementHandle();
    await frame.getByRole("heading", { level: 1 }).click();
    await page.getByRole("tab", { name: "Style" }).click();
    const styles = page.getByRole("region", { name: "Styles" });
    // The editor opens on the desktop size, where the widest breakpoint is the one being edited. Start from the base.
    await styles.getByLabel("Breakpoint", { exact: true }).selectOption("");
    const type = styles.getByRole("region", { name: /^Typography/ });
    const color = type.getByRole("combobox", { name: "Color" });
    const pick = async (field: string, token: RegExp) => {
      await page.getByRole("listbox", { name: field }).getByRole("option", { name: token }).click();
    };

    // A token, picked by name. The preview takes its value.
    await expect(color).toHaveValue("brand");
    await expect(hero).toHaveCSS("color", "rgb(31, 78, 95)");
    await color.click();
    await pick("Color", /^muted/);
    await expect(hero).toHaveCSS("color", "rgb(107, 114, 128)");

    // A raw value instead.
    await type.getByRole("button", { name: "Use a custom value for color" }).click();
    await type.getByRole("button", { name: /^Color:/ }).click();
    await page.getByRole("dialog", { name: "Color" }).getByRole("textbox", { name: "Hex color" }).fill("#ff0000");
    await page.getByRole("dialog", { name: "Color" }).getByRole("textbox", { name: "Hex color" }).press("Enter");
    await page.keyboard.press("Escape");
    await expect(hero).toHaveCSS("color", "rgb(255, 0, 0)");

    // Adding a property: padding on every side, from the spacing scale.
    const spacing = styles.getByRole("region", { name: /^Spacing/ });
    const allSides = async (token: RegExp) => {
      await spacing.getByRole("button", { name: /^Padding top/ }).click();
      const editor = page.getByRole("dialog", { name: "Padding top" });
      await editor.getByRole("radiogroup", { name: "Apply to" }).getByRole("radio", { name: "All sides" }).click();
      await editor.getByRole("button", { name: token }).click();
      await page.keyboard.press("Escape");
    };
    await allSides(/^2/);
    await expect(hero).toHaveCSS("padding-top", "8px");

    // Switching breakpoint sizes the preview to it and edits that breakpoint's rules.
    await styles.getByLabel("Breakpoint", { exact: true }).selectOption("md");
    await expect(page.locator('iframe[title="Preview"]')).toHaveCSS("width", "768px");
    await expect(spacing.getByRole("button", { name: /^Padding top/ })).toHaveAttribute("data-status", "inherited");
    await allSides(/^8/);
    await expect(hero).toHaveCSS("padding-top", "32px");
    expect(await frame.locator("#cms-styles").textContent()).toMatch(/@media \(min-width:768px\)\{\.c-\w+\{padding:var\(--spacing-8\)\}\}/);

    // Removing the override brings the base value back, without rebuilding the block.
    await spacing.getByRole("button", { name: /^Padding top/ }).click();
    await page.getByRole("dialog", { name: "Padding top" }).getByRole("radiogroup", { name: "Apply to" }).getByRole("radio", { name: "All sides" }).click();
    await page.getByRole("dialog", { name: "Padding top" }).getByRole("button", { name: "Reset" }).click();
    await page.keyboard.press("Escape");
    await expect(hero).toHaveCSS("padding-top", "8px");
    expect(await hero.evaluate((node, kept) => node === kept, original)).toBe(true);

    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved");
    const reopened = await openEditor(page, "page-sandbox");
    await expect(reopened.locator("main > header")).toHaveCSS("color", "rgb(255, 0, 0)");
    await page.goto("/sandbox");
    await expect(page.locator("main > header")).toHaveCSS("color", "rgb(31, 78, 95)");
  });

  test("EDIT-9: add, duplicate, delete, undo and redo, from the toolbar and the keyboard", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const heroes = frame.locator("main > header");
    await expect(heroes).toHaveCount(1);
    const first = await heroes.first().elementHandle();

    await outlineRow(page, "Hero").click();
    const palette = await showInsert(page);
    await expect(palette).toContainText("Adds after Hero");
    await palette.getByRole("button", { name: "Add Hero" }).click();
    await expect(heroes).toHaveCount(2);
    await page.getByLabel("Title", { exact: true }).fill("Second");
    await expect(frame.getByRole("heading", { name: "Second" })).toBeVisible();
    expect(await heroes.first().evaluate((node, kept) => node === kept, first)).toBe(true);

    await page.getByRole("button", { name: "Duplicate" }).click();
    await expect(frame.getByRole("heading", { name: "Second" })).toHaveCount(2);
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(heroes).toHaveCount(2);

    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await undo.click();
    await expect(heroes).toHaveCount(3);
    await undo.click();
    await expect(heroes).toHaveCount(2);
    await undo.click();
    await expect(frame.getByRole("heading", { name: "Second" })).toHaveCount(0);
    await undo.click();
    await expect(heroes).toHaveCount(1);
    await expect(undo).toBeDisabled();
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(heroes).toHaveCount(2);

    // The same from the keyboard, with focus inside the preview.
    const cards = frame.locator("section article");
    await cards.first().click();
    await page.keyboard.press("Delete");
    await expect(cards).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(cards).toHaveCount(1);
    await cards.first().click();
    await page.keyboard.press("ControlOrMeta+d");
    await expect(cards).toHaveCount(2);
    await page.keyboard.press("ControlOrMeta+c");
    await page.keyboard.press("ControlOrMeta+v");
    await expect(cards).toHaveCount(3);

    // In text that is being edited in place, the same keys edit the text. Escape hands them back to the block.
    await frame.getByText("Untouched.").click();
    await page.keyboard.press("Delete");
    await expect(frame.getByText("Untouched.")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Delete");
    await expect(frame.getByText("Untouched.")).toHaveCount(0);
  });

  test("EDIT-3: drag from the palette, within the canvas and within the outline; invalid drops are refused", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const palette = await showInsert(page);
    const box = async (locator: Locator) => (await locator.boundingBox())!;
    const center = async (locator: Locator) => {
      const { x, y, width, height } = await box(locator);
      return { x: x + width / 2, y: y + height / 2 };
    };
    const drag = async (from: { x: number; y: number }, to: { x: number; y: number }, whileHeld?: () => Promise<void>) => {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
      await page.mouse.move(to.x, to.y, { steps: 4 });
      await whileHeld?.();
      await page.mouse.up();
    };
    const tags = (selector: string) => frame.locator(selector).evaluate((node) => [...node.children].map((child) => child.tagName));

    // Palette to canvas: released on the lower edge of the hero, the new block lands right after it.
    const hero = await box(frame.locator("main > header"));
    await drag(await center(palette.getByRole("button", { name: "Add Hero" })), { x: hero.x + hero.width / 2, y: hero.y + hero.height - 2 }, () =>
      expect(frame.locator('[data-cms-drop="ok"]')).toBeVisible(),
    );
    expect(await tags("main")).toEqual(["HEADER", "HEADER", "SECTION", "DL"]);
    await expect(frame.locator("[data-cms-drop]")).toHaveCount(0);

    // A slot that only takes Stat refuses a Hero: the indicator says so and nothing is inserted.
    const term = await box(frame.locator("dl dt"));
    await drag(await center(palette.getByRole("button", { name: "Add Hero" })), { x: term.x + 5, y: term.y + term.height / 2 }, () =>
      expect(frame.locator('[data-cms-drop="refused"]')).toBeVisible(),
    );
    await expect(frame.locator("header")).toHaveCount(2);

    // Within the canvas: the text block moves above the product card.
    const card = await box(frame.locator("section article"));
    await drag(await center(frame.getByText("Untouched.")), { x: card.x + card.width / 2, y: card.y + 3 });
    expect(await tags("section")).toEqual(["H2", "DIV", "ARTICLE"]);

    // Within the outline: the stat list moves above the first Hero.
    await showOutline(page);
    const firstHero = await box(outlineRow(page, "Hero").first());
    await drag(await center(outlineRow(page, "Stat list")), { x: firstHero.x + 20, y: firstHero.y + 2 }, () =>
      expect(outline(page).locator('[data-drop="before"]')).toHaveCount(1),
    );
    expect(await tags("main")).toEqual(["DL", "HEADER", "HEADER", "SECTION"]);

    // Each drop was one operation.
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    expect(await tags("main")).toEqual(["HEADER", "HEADER", "SECTION", "DL"]);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    expect(await tags("section")).toEqual(["H2", "ARTICLE", "DIV"]);
  });

  test("EDIT-5 and EDIT-8: every kind of prop has an input, and references are picked from a searchable list", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const panel = page.getByRole("complementary", { name: "Properties" });

    // A reference: the picker shows the current entry, searches, previews each result, and the preview resolves the new one.
    await outlineRow(page, "Product card").click();
    const product = panel.getByRole("group", { name: "Product" });
    await expect(product).toContainText("Tote");
    await product.getByRole("button", { name: "Change…" }).click();
    // A product card's picker starts with its candidates drawn as cards (INPUT-5); the list is the other view.
    await product.getByRole("radio", { name: "As a list" }).click();
    await product.getByRole("searchbox").fill("mu");
    const results = product.getByRole("listbox", { name: "Results" });
    await expect(results.getByRole("option")).toHaveCount(1);
    await expect(results.getByRole("option")).toContainText("Mug");
    await expect(results.getByRole("option")).toContainText("product · mug");
    await results.getByRole("option").click();
    await expect(frame.locator("section article h3")).toHaveText("Mug");
    await expect(frame.locator("section article img")).toHaveAttribute("alt", "A blue mug");

    // A boolean.
    await expect(frame.locator("section article")).toContainText("$12.00");
    await panel.getByLabel("Show price").uncheck();
    await expect(frame.locator("section article")).not.toContainText("$12.00");

    // A list of objects: rows are added and typed into without losing focus.
    const palette = await showInsert(page);
    await palette.getByRole("button", { name: "Add Accordion" }).click();
    await panel.getByRole("button", { name: "Add to items" }).click();
    await panel.locator(".cms-list-item").getByLabel("title").pressSequentially("First question");
    await panel.locator(".cms-list-item").getByLabel("body").pressSequentially("First answer");
    await expect(frame.getByRole("button", { name: "First question" })).toBeVisible();
    await expect(frame.getByText("First answer")).toHaveCount(1);

    // Rich text, with formatting from the keyboard.
    await showOutline(page);
    await outlineRow(page, "Rich text").click();
    const body = panel.getByRole("textbox", { name: "Body" });
    await body.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Plain and ");
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type("bold");
    await expect(frame.getByText("Plain and bold")).toBeVisible();
    await expect(frame.locator("section p strong")).toHaveText("bold");

    // A link to a page, chosen with the same picker and resolved to that page's path.
    await showInsert(page);
    await palette.getByRole("button", { name: "Add Button" }).click();
    await panel.getByLabel("Label", { exact: true }).fill("Read more");
    await panel.getByLabel("To type").selectOption("internal");
    await panel.getByRole("button", { name: "Choose…" }).click();
    await panel.getByRole("searchbox").fill("about");
    await panel.getByRole("option", { name: /About/ }).click();
    await expect(frame.getByRole("link", { name: "Read more" })).toHaveAttribute("href", "/about");

    // With nothing selected, the page's own fields are edited the same way.
    await page.keyboard.press("Escape");
    await expect(panel.getByRole("tab", { name: "Page" })).toHaveAttribute("aria-selected", "true");
    await panel.getByLabel("Title", { exact: true }).fill("Sandbox renamed");
    await expect(page.getByRole("heading", { name: "Sandbox renamed", level: 1 })).toBeVisible();

    // A page field that the page body renders updates the preview too.
    const blog = await openEditor(page, "page-blog-hello");
    await page.getByRole("group", { name: "Post" }).getByRole("button", { name: "Remove Hello, structured content" }).click();
    await expect(blog.locator("main article")).toHaveCount(0);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(blog.locator("main article h1")).toHaveText("Hello, structured content");
  });

  test("EDIT-6: text and rich text are edited in place on the canvas", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const panel = page.getByRole("complementary", { name: "Properties" });
    const title = frame.getByRole("heading", { level: 1 });
    const original = (await title.textContent()) ?? "";

    // Plain text: click into the heading and type. The props panel follows every keystroke.
    await title.click();
    await expect(title).toHaveAttribute("contenteditable", "plaintext-only");
    await page.keyboard.press("End");
    await page.keyboard.type(" edited");
    await expect(panel.getByLabel("Title", { exact: true })).toHaveValue(`${original} edited`);
    await expect(page.getByRole("status")).toHaveText("Not saved");

    // Leaving the element ends editing; the text stays and the annotation goes.
    await page.keyboard.press("Escape");
    await expect(frame.getByRole("heading", { level: 1 })).toHaveText(`${original} edited`);
    await expect(frame.locator("[contenteditable]")).toHaveCount(0);

    // Emptying the element and typing again still ends up in the document.
    await frame.getByRole("heading", { level: 1 }).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("Rewritten");
    await page.keyboard.press("Escape");
    await expect(frame.getByRole("heading", { level: 1 })).toHaveText("Rewritten");
    await expect(panel.getByLabel("Title", { exact: true })).toHaveValue("Rewritten");

    // The whole inline edit undoes as one step, and the preview follows.
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(frame.getByRole("heading", { level: 1 })).toHaveText(`${original} edited`);

    // Rich text: formatting typed on the canvas is stored as structure.
    await frame.getByText("Untouched.").click();
    await page.keyboard.press("End");
    await page.keyboard.type(" Now ");
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type("bold");
    await page.keyboard.press("Escape");
    await expect(frame.locator("section p strong")).toHaveText("bold");
    await expect(panel.getByRole("textbox", { name: "Body" }).locator("strong")).toHaveText("bold");
    await expect(frame.getByText("Untouched. Now bold")).toBeVisible();
  });

  test("MODEL-4: the editor shows validation problems as they are made, with the server's own rules", async ({ page }) => {
    await openEditor(page, "page-sandbox", { fresh: true });
    const panel = page.getByRole("complementary", { name: "Properties" });
    await outlineRow(page, "Hero").click();
    await expect(panel.getByRole("note")).toHaveCount(0);
    await panel.getByLabel("Title", { exact: true }).fill("");
    await expect(panel.getByRole("note")).toHaveText("is required");
    await panel.getByLabel("Title", { exact: true }).fill("Back");
    await expect(panel.getByRole("note")).toHaveCount(0);

    await page.keyboard.press("Escape");
    await panel.getByLabel("Path", { exact: true }).fill("");
    await expect(panel.getByRole("note")).toHaveText("is required");
  });

  test("MODEL-5: the palette offers only what the page type and the slot allow, and limits are enforced", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const palette = await showInsert(page);
    // Components, as opposed to the fragments listed after them, which FRAG-8 covers.
    const offered = palette.locator(".cms-insert-item");
    // The landing page allows every registered component, so the palette offers each of them, folded groups included.
    const folded = palette.locator('.cms-insert-fold[aria-expanded="false"]');
    while ((await folded.count()) > 0) await folded.first().click();
    await expect(offered).toHaveCount(components.length);

    // The stat list's slot allows only Stat, and needs at least one.
    await showOutline(page);
    await outlineRow(page, "Stat list stats").click();
    await showInsert(page);
    await expect(palette).toContainText("Adds into Stat list stats");
    await expect(offered).toHaveText(["Stat"]);
    await palette.getByRole("button", { name: "Add Stat" }).click();
    await expect(frame.locator("dl dt")).toHaveCount(2);
    await page.getByRole("button", { name: "Delete" }).click();
    await showOutline(page);
    await outlineRow(page, "Stat").click();
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("alert")).toHaveText("This slot needs at least 1.");
    await expect(frame.locator("dl dt")).toHaveCount(1);

    // A blog page allows three components at its top level.
    await openEditor(page, "page-blog-hello");
    await expect((await showInsert(page)).locator(".cms-insert-item")).toHaveText(["Rich text", "Image", "Button"]);
  });

  test("a draft that fails validation is not saved, and the problem is shown", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    await frame.getByRole("heading", { level: 1 }).click();
    await page.getByLabel("Title", { exact: true }).fill("");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByRole("status")).toHaveText("Not saved");
    // The problem is named in the editor's own words, and leads to the block.
    await expect(page.getByRole("list", { name: "Problems" })).toHaveText("Hero › Title: is required");
  });

  test("EXT-1: a plugin's input replaces the default one for the fields it claims", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const panel = page.getByRole("complementary", { name: "Properties" });
    await outlineRow(page, "Hero").click();

    // The color token prop gets the swatch input; it receives the value and sets it.
    const swatches = panel.getByRole("radiogroup", { name: "Accent" });
    await expect(swatches.getByRole("radio")).toHaveCount(5);
    await expect(swatches.getByRole("radio", { name: "None" })).toBeChecked();
    await swatches.getByRole("radio", { name: "color.muted" }).click();
    await expect(swatches.getByRole("radio", { name: "color.muted" })).toBeChecked();

    // The component got the token as a CSS variable reference, so the preview shows the token's color.
    const hero = frame.locator("main > header");
    await expect(hero).toHaveCSS("border-left-color", "rgb(107, 114, 128)");
    expect(await hero.getAttribute("style")).toContain("var(--color-muted)");
  });

  test("EXT-2, EXT-5 and ABOUT-5: the SEO plugin adds fields to every page type, a panel and an action beside the field it fills", async ({ page, request }) => {
    await openEditor(page, "page-sandbox", { fresh: true });
    const panel = page.getByRole("complementary", { name: "Properties" });
    const preview = panel.getByRole("region", { name: "Search preview" });

    // Fields the plugin added, with their help text, and a panel that follows them.
    await expect(panel.getByLabel("SEO title")).toHaveValue("");
    await expect(panel).toContainText("Shown as the page title in search results.");
    await expect(preview.getByTestId("seo-title")).toHaveText("Sandbox");
    await expect(preview.getByTestId("seo-description")).toHaveText("No description yet.");

    // The plugin's action is beside its field, not in the top bar, and says what it does.
    await expect(page.getByRole("button", { name: "Use title for SEO" })).toHaveCount(1);
    await expect(panel).toContainText("Copies the page's title into the SEO title.");
    // It edits the document like any other edit: it can be undone.
    await panel.getByRole("button", { name: "Use title for SEO" }).click();
    await expect(panel.getByLabel("SEO title")).toHaveValue("Sandbox");
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(panel.getByLabel("SEO title")).toHaveValue("");
    // A value already there is replaced only once the person agrees.
    await panel.getByLabel("SEO title").fill("Kept for search");
    await panel.getByRole("button", { name: "Use title for SEO" }).click();
    await expect(panel.getByRole("alert")).toHaveText("Replace “Kept for search” with “Sandbox”?");
    await panel.getByRole("button", { name: "Keep it" }).click();
    await expect(panel.getByLabel("SEO title")).toHaveValue("Kept for search");

    const description = `Described ${Date.now()}`;
    await panel.getByLabel("SEO title").fill("Sandbox for search");
    await panel.getByLabel("SEO description").fill(description);
    await expect(preview.getByTestId("seo-title")).toHaveText("Sandbox for search");
    await expect(preview).toContainText("18 / 60 characters");

    // Published, the fields reach the page's head. The page was published before too, so wait for this publish to finish.
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Saved");
    await expect(page.locator(".cms-publication")).toHaveText("Published");
    const html = await (await request.get("/sandbox")).text();
    expect(html).toContain("<title>Sandbox for search</title>");
    expect(html).toContain(`<meta name="description" content="${description}">`);

    // Another page type has the same fields.
    await openEditor(page, "page-blog-hello");
    await expect(page.getByRole("complementary", { name: "Properties" }).getByLabel("SEO description")).toBeVisible();
  });

  test("EDIT-9: a block copied on one page can be pasted on another", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    await frame.getByText("Untouched.").click();
    await page.keyboard.press("Escape");
    await expect(outlineRow(page, "Rich text")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ControlOrMeta+c");

    const blog = await openEditor(page, "page-blog-hello", { fresh: true });
    await expect(blog.getByText("Untouched.")).toHaveCount(0);
    await blog.locator("main").click({ button: "right", position: { x: 5, y: 5 } });
    await page.getByRole("menu", { name: "Block actions" }).getByRole("menuitem", { name: /^Paste/ }).click();
    await expect(blog.getByText("Untouched.")).toBeVisible();
    // The pasted block is a copy with an id of its own: undo removes it and leaves the page as it was.
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(blog.getByText("Untouched.")).toHaveCount(0);
  });

  test("UI-5: the shell has a breadcrumb and state in its top bar, and tabbed side panels that resize and collapse", async ({ page }) => {
    await openEditor(page, "page-sandbox", { fresh: true });
    await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("heading", { level: 1 })).toHaveText("Sandbox");
    await expect(page.getByRole("status")).toHaveText("Saved");
    await expect(page.locator(".cms-publication")).toHaveText("Published");
    await expect(page.getByRole("radiogroup", { name: "Device" }).getByRole("radio")).toHaveCount(3);
    await expect(page.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio")).toHaveCount(3);

    // Left: the outline, or the palette with search and groups (fragments get theirs in M15).
    const structure = page.getByRole("complementary", { name: "Structure" });
    await expect(structure.getByRole("tab")).toHaveText(["Outline", "Insert"]);
    const palette = await showInsert(page);
    await expect(palette.getByRole("heading")).toHaveText([/^Content/, /^Layout/, /^Interactive/, /^Commerce/, /^Fragments/]);
    await palette.getByRole("searchbox", { name: "Search blocks" }).fill("card");
    // The search covers fragments too: one is called "Lab card".
    await expect(palette.getByRole("button", { name: /^Add / })).toHaveText(["Product card", /^Lab card/]);
    await palette.getByRole("searchbox", { name: "Search blocks" }).fill("zzz");
    await expect(palette).toContainText("No blocks match");
    await showOutline(page);

    // Right: content, style and page, following the selection.
    const properties = page.getByRole("complementary", { name: "Properties" });
    await expect(properties.getByRole("tab")).toHaveText(["Content", "Style", "Page"]);
    await expect(properties.getByRole("tab", { name: "Page" })).toHaveAttribute("aria-selected", "true");
    await properties.getByRole("tab", { name: "Content" }).click();
    await expect(properties).toContainText("Nothing selected");
    await outlineRow(page, "Hero").click();
    await expect(properties.getByRole("heading", { name: "Hero" })).toBeVisible();

    // Panels resize by dragging their inner edge or with the arrow keys, and the size is remembered.
    const handle = structure.getByRole("separator", { name: "Resize Structure" });
    const before = (await structure.boundingBox())!.width;
    const edge = (await handle.boundingBox())!;
    await page.mouse.move(edge.x + edge.width / 2, edge.y + 200);
    await page.mouse.down();
    await page.mouse.move(edge.x + edge.width / 2 + 80, edge.y + 200, { steps: 4 });
    await page.mouse.up();
    await expect.poll(async () => (await structure.boundingBox())!.width).toBe(before + 80);
    await handle.focus();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(async () => (await structure.boundingBox())!.width).toBe(before + 64);
    await page.reload();
    await expect(outline(page).getByRole("treeitem").first()).toBeVisible();
    expect((await structure.boundingBox())!.width).toBe(before + 64);

    // And they collapse, giving the canvas their room.
    const canvas = page.locator('iframe[title="Preview"]');
    const narrow = (await canvas.boundingBox())!.width;
    await page.getByRole("button", { name: "Hide structure" }).click();
    await expect(structure).toBeHidden();
    await page.getByRole("button", { name: "Hide properties" }).click();
    await expect(properties).toBeHidden();
    // The preview is drawn to fit, so it grows into the room once the layout has settled.
    await expect.poll(async () => (await canvas.boundingBox())!.width).toBeGreaterThan(narrow + 400);
    await page.getByRole("button", { name: "Show structure" }).click();
    await expect(outline(page)).toBeVisible();
  });

  test("UI-6: the selected block has a toolbar, a context menu and a path of its ancestors, drawn in the editor's theme", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const tags = () => frame.locator("main").evaluate((main) => [...main.children].map((child) => child.tagName));
    const toolbar = page.getByRole("toolbar", { name: "Block actions" });
    const path = page.getByRole("navigation", { name: "Selection" });
    await expect(toolbar).toBeHidden();
    await expect(path.getByRole("button")).toHaveText(["Page"]);

    // Selecting on the canvas: the outline is in the host's accent, and the toolbar sits at the block's top right.
    await frame.locator("section article").click();
    await expect(toolbar).toBeVisible();
    await expect(frame.locator("[data-cms-overlay] > div").first()).toHaveCSS("outline-color", "rgb(31, 111, 120)");
    const block = (await frame.locator("section article").boundingBox())!;
    const bar = (await toolbar.boundingBox())!;
    expect(Math.abs(bar.x + bar.width - (block.x + block.width))).toBeLessThan(8);
    expect(Math.abs(bar.y + bar.height - block.y)).toBeLessThan(12);
    await expect(path.getByRole("button")).toHaveText(["Page", "Section", "Product card"]);

    // Parent, then moving among siblings.
    await toolbar.getByRole("button", { name: "Select parent" }).click();
    await expect(path.getByRole("button")).toHaveText(["Page", "Section"]);
    await expect(outlineRow(page, "Section")).toHaveAttribute("aria-selected", "true");
    await expect(toolbar.getByRole("button", { name: "Select parent" })).toBeDisabled();
    expect(await tags()).toEqual(["HEADER", "SECTION", "DL"]);
    await toolbar.getByRole("button", { name: "Move down" }).click();
    expect(await tags()).toEqual(["HEADER", "DL", "SECTION"]);
    await expect(toolbar.getByRole("button", { name: "Move down" })).toBeDisabled();
    await toolbar.getByRole("button", { name: "Move up" }).click();
    await toolbar.getByRole("button", { name: "Move up" }).click();
    expect(await tags()).toEqual(["SECTION", "HEADER", "DL"]);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    expect(await tags()).toEqual(["HEADER", "SECTION", "DL"]);

    // The path selects an ancestor, or nothing.
    await frame.locator("section article").click();
    await path.getByRole("button", { name: "Section" }).click();
    await expect(outlineRow(page, "Section")).toHaveAttribute("aria-selected", "true");
    await path.getByRole("button", { name: "Page" }).click();
    await expect(toolbar).toBeHidden();

    // A right-click on the canvas selects the block and opens the editor's menu there.
    await frame.locator("dl dt").click({ button: "right" });
    const menu = page.getByRole("menu", { name: "Block actions" });
    await expect(outlineRow(page, "Stat")).toHaveAttribute("aria-selected", "true");
    await expect(menu.getByRole("menuitem")).toHaveText([/Select parent/, /Move up/, /Move down/, /Duplicate/, /^Copy/, /Copy styles/, /Paste styles/, /Create fragment/, /Paste after/, /Delete/]);
    await menu.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect(frame.locator("dl dt")).toHaveCount(2);
    await expect(menu).toBeHidden();

    // The same menu from a row of the outline, and from the toolbar's overflow.
    await outlineRow(page, "Hero").click({ button: "right" });
    await menu.getByRole("menuitem", { name: "Delete" }).click();
    await expect(frame.locator("main > header")).toHaveCount(0);
    await outlineRow(page, "Section").click();
    await toolbar.getByRole("button", { name: "More" }).click();
    await page.getByRole("menu", { name: "More block actions" }).getByRole("menuitem", { name: "Copy", exact: true }).click();
    await page.getByRole("menu", { name: "More block actions" }).waitFor({ state: "hidden" });
    await toolbar.getByRole("button", { name: "More" }).click();
    await page.getByRole("menu", { name: "More block actions" }).getByRole("menuitem", { name: "Paste after" }).click();
    await expect(frame.locator("main > section")).toHaveCount(2);
  });

  test("EDIT-10: drafts save themselves; publish, unpublish, discard and a signed draft link all work", { tag: "@smoke" }, async ({ page, request, context }) => {
    const frame = await openEditor(page, "page-sandbox", { fresh: true });
    const panel = page.getByRole("complementary", { name: "Properties" });
    const status = page.getByRole("status");
    const publication = page.locator(".cms-publication");
    const selectHero = () => outlineRow(page, "Hero").click();
    const live = async (path: string) => (await request.get(path)).text();
    const subtitle = `Autosaved ${Date.now()}`;

    // Autosave: no button is pressed.
    await selectHero();
    await panel.getByLabel("subtitle").fill(subtitle);
    await expect(status).toHaveText("Not saved");
    await expect(status).toHaveText("Saved", { timeout: 10_000 });
    await expect(publication).toHaveText("Published · unpublished changes");
    expect(await live("/sandbox")).not.toContain(subtitle);

    // The draft at its real URL, through a signed link. The token works for this path only, and not if altered.
    const [tab] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "View draft" }).click()]);
    await tab.waitForURL(/\/sandbox\?preview=/);
    await expect(tab.getByText(subtitle)).toBeVisible();
    const token = new URL(tab.url()).searchParams.get("preview")!;
    await tab.close();
    expect(await live(`/sandbox?preview=${token}`)).toContain(subtitle);
    expect(await live(`/sandbox?preview=${token.slice(0, -2)}xx`)).not.toContain(subtitle);
    expect(await live(`/about?preview=${token}`)).not.toContain(subtitle);

    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(publication).toHaveText("Published");
    expect(await live("/sandbox")).toContain(subtitle);

    // A saved draft can be thrown away.
    await panel.getByLabel("subtitle").fill("Thrown away");
    await expect(status).toHaveText("Saved", { timeout: 10_000 });
    await pageAction(page, "Discard draft");
    await expect(frame.getByText(subtitle)).toBeVisible();
    await expect(publication).toHaveText("Published");

    await pageAction(page, "Unpublish");
    await expect(publication).toHaveText("Draft");
    expect(await live("/sandbox")).toContain("Page not found.");

    // Leave the page as the other tests expect it.
    await selectHero();
    await panel.getByLabel("subtitle").fill("Editor tests change this page.");
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(publication).toHaveText("Published");
    expect(await live("/sandbox")).toContain("Editor tests change this page.");
  });
});
