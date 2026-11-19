import type { Locator } from "@playwright/test";
import { canonical, openEditor } from "./editor";
import { expect, test } from "./fixtures";
import { pages } from "./pages";

for (const { path, id, name } of pages) {
  test(`RENDER-8 ${name}: the preview DOM matches the production DOM`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const production = await page.locator("main").evaluate(canonical);
    const productionCss = await page.locator("#cms-styles").textContent();
    expect(production.length).toBeGreaterThan(50);

    const frame = await openEditor(page, id);
    expect(await frame.locator("main").evaluate(canonical)).toBe(production);
    expect(await frame.locator("#cms-styles").textContent()).toBe(productionCss);
  });
}

test("the page list links to the editor without a page load", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("row", { name: /About \/about landingPage Published/ })).toBeVisible();
  await page.getByRole("link", { name: "Sandbox" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/page-sandbox$/);
  await expect(page.getByRole("heading", { name: "Sandbox", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "← Pages" }).click();
  await expect(page.getByRole("heading", { name: "Pages" })).toBeVisible();
});

test.describe("editing the sandbox page", () => {
  test.describe.configure({ mode: "serial" });

  test("EDIT-2: selecting a block outlines it without touching the page's DOM or layout", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox");
    const before = await frame.locator("main").evaluate(canonical);
    const box = await frame.getByRole("heading", { name: "Cards" }).boundingBox();

    await frame.getByText("Editor tests change this page.").click();
    await expect(page.getByLabel("subtitle")).toHaveValue("Editor tests change this page.");
    const overlay = frame.locator("[data-cms-overlay]");
    await expect(overlay.getByText("Hero")).toBeVisible();

    expect(await frame.locator("main").evaluate(canonical)).toBe(before);
    expect(await frame.getByRole("heading", { name: "Cards" }).boundingBox()).toEqual(box);
    expect(await frame.locator("main [data-cms-overlay]").count()).toBe(0);

    await page.getByRole("navigation", { name: "Blocks" }).getByRole("button", { name: "Stat", exact: true }).click();
    await expect(overlay.getByText("Stat", { exact: true })).toBeVisible();
    await expect(page.getByLabel("label")).toHaveValue("Edits");
  });

  test("EDIT-4: a prop edit updates the preview in place, and a saved draft leaves the published page alone", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox");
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

    await expect(page.getByRole("status")).toHaveText("Unsaved changes");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByRole("status")).toHaveText("Draft saved");

    await page.goto("/sandbox");
    await expect(page.getByText("Editor tests change this page.")).toBeVisible();
    const reopened = await openEditor(page, "page-sandbox");
    await expect(reopened.getByText(subtitle)).toBeVisible();
  });

  test("EDIT-7: the style panel edits tokens, raw values and breakpoint overrides, live", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox");
    const hero = frame.locator("main > header");
    const original = await hero.elementHandle();
    await frame.getByRole("heading", { level: 1 }).click();
    const styles = page.getByRole("region", { name: "Styles" });

    await expect(styles.getByLabel("color token")).toHaveValue("color.brand");
    await expect(hero).toHaveCSS("color", "rgb(31, 78, 95)");
    await styles.getByLabel("color token").selectOption("color.muted");
    await expect(hero).toHaveCSS("color", "rgb(107, 114, 128)");

    await styles.getByLabel("color source").selectOption("raw");
    await styles.getByLabel("color value").fill("rgb(255, 0, 0)");
    await expect(hero).toHaveCSS("color", "rgb(255, 0, 0)");

    await styles.getByLabel("New style property").fill("padding");
    await styles.getByRole("button", { name: "Add" }).click();
    await expect(styles.getByLabel("padding token")).toHaveValue("spacing.2");
    await expect(hero).toHaveCSS("padding-top", "8px");

    // Switching breakpoint sizes the preview to it and edits that breakpoint's rules.
    await styles.getByLabel("Breakpoint").selectOption("md");
    await expect(page.locator('iframe[title="Preview"]')).toHaveCSS("width", "768px");
    await expect(styles.getByLabel("padding token")).toHaveCount(0);
    await styles.getByLabel("New style property").fill("padding");
    await styles.getByLabel("New style property").press("Enter");
    await styles.getByLabel("padding token").selectOption("spacing.8");
    await expect(hero).toHaveCSS("padding-top", "32px");
    expect(await frame.locator("#cms-styles").textContent()).toMatch(/@media \(min-width:768px\)\{\.c-\w+\{padding:var\(--spacing-8\)\}\}/);

    await styles.getByRole("button", { name: "Remove padding" }).click();
    await expect(hero).toHaveCSS("padding-top", "8px");
    expect(await hero.evaluate((node, kept) => node === kept, original)).toBe(true);

    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByRole("status")).toHaveText("Draft saved");
    const reopened = await openEditor(page, "page-sandbox");
    await expect(reopened.locator("main > header")).toHaveCSS("color", "rgb(255, 0, 0)");
    await page.goto("/sandbox");
    await expect(page.locator("main > header")).toHaveCSS("color", "rgb(31, 78, 95)");
  });

  test("EDIT-9: add, duplicate, delete, undo and redo, from the toolbar and the keyboard", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox");
    const heroes = frame.locator("main > header");
    const outline = page.getByRole("navigation", { name: "Blocks" });
    await expect(heroes).toHaveCount(1);
    const first = await heroes.first().elementHandle();

    await outline.getByRole("button", { name: "Hero", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Add after Hero" })).toBeVisible();
    await page.getByRole("button", { name: "Add Hero" }).click();
    await expect(heroes).toHaveCount(2);
    await page.getByLabel("title", { exact: true }).fill("Second");
    await expect(frame.getByRole("heading", { name: "Second" })).toBeVisible();
    expect(await heroes.first().evaluate((node, kept) => node === kept, first)).toBe(true);

    await page.getByRole("button", { name: "Duplicate" }).click();
    await expect(frame.getByRole("heading", { name: "Second" })).toHaveCount(2);
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(heroes).toHaveCount(2);

    const undo = page.getByRole("button", { name: "Undo" });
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
    await frame.getByText("Untouched.").click();
    await frame.locator("body").press("Delete");
    await expect(frame.getByText("Untouched.")).toHaveCount(0);
    await frame.locator("body").press("ControlOrMeta+z");
    await expect(frame.getByText("Untouched.")).toBeVisible();
    await frame.getByText("Untouched.").click();
    await frame.locator("body").press("ControlOrMeta+d");
    await expect(frame.getByText("Untouched.")).toHaveCount(2);
    await frame.locator("body").press("ControlOrMeta+c");
    await frame.locator("body").press("ControlOrMeta+v");
    await expect(frame.getByText("Untouched.")).toHaveCount(3);
  });

  test("EDIT-3: drag from the palette, within the canvas and within the outline; invalid drops are refused", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox");
    const palette = page.getByRole("region", { name: "Add block" });
    const outline = page.getByRole("navigation", { name: "Blocks" });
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

    // Within the outline: StatList moves above the first Hero.
    const firstHero = await box(outline.getByRole("button", { name: "Hero", exact: true }).first());
    await drag(await center(outline.getByRole("button", { name: "StatList", exact: true })), { x: firstHero.x + 20, y: firstHero.y + 2 }, () =>
      expect(outline.locator('[data-drop="before"]')).toHaveCount(1),
    );
    expect(await tags("main")).toEqual(["DL", "HEADER", "HEADER", "SECTION"]);

    // Each drop was one operation.
    await page.getByRole("button", { name: "Undo" }).click();
    expect(await tags("main")).toEqual(["HEADER", "HEADER", "SECTION", "DL"]);
    await page.getByRole("button", { name: "Undo" }).click();
    expect(await tags("section")).toEqual(["H2", "ARTICLE", "DIV"]);
  });

  test("MODEL-5: the palette offers only what the page type and the slot allow, and limits are enforced", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox");
    const palette = page.getByRole("region", { name: "Add block" });
    await expect(palette.getByRole("button")).toHaveCount(14);

    // StatList's slot allows only Stat, and needs at least one.
    await page.getByRole("button", { name: "Add into StatList stats" }).click();
    await expect(palette.getByRole("button")).toHaveText(["Stat"]);
    await palette.getByRole("button", { name: "Add Stat" }).click();
    await expect(frame.locator("dl dt")).toHaveCount(2);
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("navigation", { name: "Blocks" }).getByRole("button", { name: "Stat", exact: true }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("alert")).toHaveText("This slot needs at least 1.");
    await expect(frame.locator("dl dt")).toHaveCount(1);

    // A blog page allows three components at its top level.
    await openEditor(page, "page-blog-hello");
    await expect(page.getByRole("region", { name: "Add block" }).getByRole("button")).toHaveText(["RichText", "Image", "Button"]);
  });

  test("a draft that fails validation is not saved, and the problem is shown", async ({ page }) => {
    const frame = await openEditor(page, "page-sandbox");
    await frame.getByRole("heading", { level: 1 }).click();
    await page.getByLabel("title", { exact: true }).fill("");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByRole("status")).toHaveText("Not saved");
    await expect(page.getByText(/blocks\/\w+\/title: is required/)).toBeVisible();
  });
});
