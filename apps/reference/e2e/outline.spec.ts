import type { Locator, Page } from "@playwright/test";
import { expect, openEditor, outline, outlineRow, showInsert, showOutline, test } from "@cms/e2e";

const rows = (page: Page) => outline(page).getByRole("treeitem");
const level = (row: Locator) => row.getAttribute("aria-level");
const box = async (locator: Locator) => (await locator.boundingBox())!;
async function drag(page: Page, from: Locator, to: { x: number; y: number }, whileHeld?: () => Promise<void>) {
  const start = await box(from);
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y - 20, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await whileHeld?.();
  await page.mouse.up();
}

// What a person folded is kept with their preferences: the Insert panel's tests start from the config's word. They sign
// in as the designer, so what they fold isn't what the other specs, as the admin, find folded.
const asDesigner = (page: Page) => page.context().request.post("/admin/login", { form: { username: "designer", password: "designer" } });
const forget = (page: Page) =>
  page.request.post("/admin/api/savePreference", { headers: { "x-cms-editor": "1" }, data: { args: ["insertFolded", {}] } }).then((response) => expect(response.ok()).toBe(true));
const fold = (page: Page, group: string) => page.getByRole("region", { name: "Add block" }).getByRole("group", { name: group }).getByRole("button", { name: new RegExp(`^${group}`) });

test.describe("the outline", () => {
  test.describe.configure({ mode: "serial" });

  test("OUTLINE-1: a component whose only slot is children shows its blocks one level in, with no row for the slot; named slots keep theirs", async ({ page }) => {
    await openEditor(page, "page-outline-lab", { fresh: true });
    await expect(rows(page)).toHaveText([/^Section/, /^Rich text/, /^Section/, /^Empty/, /^Stat list/, /^Stats/, /^Stat$/, /^Button/]);
    expect(await level(outlineRow(page, "Rich text"))).toBe("2");
    expect(await level(outlineRow(page, "Stat list stats"))).toBe("2");
    expect(await level(outlineRow(page, "Stat"))).toBe("3");
  });

  test("OUTLINE-2: a drop on a component's row goes inside it, at the end, and with it selected the Insert panel adds inside or after", async ({ page }) => {
    const frame = await openEditor(page, "page-outline-lab", { fresh: true });
    const full = outlineRow(page, "Section").first();

    // The middle of the row takes the block inside, after what is there; its edges still mean before and after.
    const target = await box(full);
    await drag(page, outlineRow(page, "Button"), { x: target.x + 40, y: target.y + target.height / 2 }, () =>
      expect(outline(page).locator('[data-drop="inside"]')).toHaveCount(1),
    );
    await expect(rows(page)).toHaveText([/^Section/, /^Rich text/, /^Button/, /^Section/, /^Empty/, /^Stat list/, /^Stats/, /^Stat$/]);
    expect(await level(outlineRow(page, "Button"))).toBe("2");
    await expect(frame.locator("section").first()).toContainText("Loose");

    // Selected, it adds after itself by default; the panel says so, and can be switched to inside.
    await full.click();
    const palette = await showInsert(page);
    await expect(palette).toContainText("Adds after Section");
    const where = palette.getByRole("radiogroup", { name: "Where to add" });
    await expect(where.getByRole("radio", { name: "After" })).toHaveAttribute("aria-checked", "true");
    await where.getByRole("radio", { name: "Inside" }).click();
    await expect(palette).toContainText("Adds inside Section");
    await palette.getByRole("button", { name: "Add Stat list" }).click();
    await showOutline(page);
    await expect(rows(page)).toHaveText([/^Section/, /^Rich text/, /^Button/, /^Stat list/, /^Stats/, /^Section/, /^Empty/, /^Stat list/, /^Stats/, /^Stat$/]);
    expect(await level(outlineRow(page, "Stat list").first())).toBe("2");

    // A block with named slots, or none, offers no choice.
    await outlineRow(page, "Button").click();
    await showInsert(page);
    await expect(palette).toContainText("Adds after Button");
    await expect(where).toHaveCount(0);
  });

  test("SMALL-20: Escape cancels a drag from the outline or the Insert panel: nothing moves or is added, and the drop marks clear", async ({ page }) => {
    await openEditor(page, "page-outline-lab", { fresh: true });
    const before = await rows(page).allTextContents();
    const into = await box(outlineRow(page, "Section").first());
    const from = await box(outlineRow(page, "Button"));
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(into.x + 40, into.y + into.height / 2, { steps: 6 });
    await expect(outline(page).locator("[data-drop]")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(outline(page).locator("[data-drop]")).toHaveCount(0);
    await page.mouse.up();
    await expect(rows(page)).toHaveText(before);

    const palette = await showInsert(page);
    const add = await box(palette.getByRole("button", { name: "Add Stat list" }));
    const preview = await box(page.locator("iframe").first());
    await page.mouse.move(add.x + add.width / 2, add.y + add.height / 2);
    await page.mouse.down();
    await page.mouse.move(preview.x + preview.width / 2, preview.y + 80, { steps: 6 });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    // The panel is still open: Escape went to the drag alone.
    await expect(palette).toBeVisible();
    await showOutline(page);
    await expect(rows(page)).toHaveText(before);
  });

  test("OUTLINE-3: an empty one shows an Empty row that takes a drop or an insert, and goes when the first block arrives", async ({ page }) => {
    await openEditor(page, "page-outline-lab", { fresh: true });
    const empty = outlineRow(page, "Section, empty");
    await expect(empty).toHaveText("Empty");
    expect(await level(empty)).toBe("2");

    // Selected, the Empty row is where the next block goes.
    await empty.click();
    const palette = await showInsert(page);
    await expect(palette).toContainText("Adds inside Section");
    await palette.getByRole("button", { name: "Add Rich text" }).click();
    await showOutline(page);
    await expect(outlineRow(page, "Section, empty")).toHaveCount(0);
    await expect(rows(page)).toHaveText([/^Section/, /^Rich text/, /^Section/, /^Rich text/, /^Stat list/, /^Stats/, /^Stat$/, /^Button/]);

    // A drop on it: the button moves into the other section once that is empty again.
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    const spot = await box(outlineRow(page, "Section, empty"));
    await drag(page, outlineRow(page, "Button"), { x: spot.x + 40, y: spot.y + spot.height / 2 }, () =>
      expect(outline(page).locator('[data-drop="inside"]')).toHaveCount(1),
    );
    await expect(outlineRow(page, "Section, empty")).toHaveCount(0);
    await expect(rows(page)).toHaveText([/^Section/, /^Rich text/, /^Section/, /^Button/, /^Stat list/, /^Stats/, /^Stat$/]);
  });

  test("OUTLINE-4: six levels of nesting fit the panel without cutting names short", async ({ page }) => {
    await openEditor(page, "page-outline-lab", { fresh: true });
    const palette = await showInsert(page);
    // Five more sections, each inside the last, then a stat list inside the deepest: six levels of blocks.
    for (let depth = 0; depth < 5; depth++) {
      await showOutline(page);
      await outlineRow(page, "Section, empty").click();
      await showInsert(page);
      await palette.getByRole("button", { name: "Add Section" }).click();
    }
    await showOutline(page);
    await outlineRow(page, "Section, empty").click();
    await showInsert(page);
    await palette.getByRole("button", { name: "Add Stat list" }).click();
    await showOutline(page);
    await expect(outline(page).locator('[aria-level="7"]')).toHaveText("Stat list");
    await expect(outline(page).locator('[aria-level="8"]')).toHaveText("Stats");
    const cut = await outline(page).locator(".cms-tree-label").evaluateAll((labels) => labels.filter((label) => label.scrollWidth > label.clientWidth).map((label) => label.textContent));
    expect(cut).toEqual([]);
  });

  test("INSERT-4: each group folds and says how many it holds; the config's folded ones start folded, a person's folding is kept, and a search finds what is folded", async ({ page }) => {
    await asDesigner(page);
    await openEditor(page, "page-outline-lab", { fresh: true });
    await forget(page);
    await page.reload();
    const palette = await showInsert(page);
    // In the config's order, the writing blocks first, with the shop's components folded.
    await expect(palette.locator(".cms-insert-fold")).toHaveText([/^Content\s*\d+$/, /^Layout\s*\d+$/, /^Interactive\s*3$/, /^Commerce\s*3$/, /^Fragments\s*\d+$/]);
    await expect(palette.getByRole("group", { name: "Content" }).locator(".cms-insert-item").first()).toHaveText("Heading");
    await expect(palette.getByRole("group", { name: "Content" }).locator(".cms-insert-item").nth(1)).toHaveText("Text");
    await expect(fold(page, "Commerce")).toHaveAttribute("aria-expanded", "false");
    await expect(palette.getByRole("button", { name: "Add Product card" })).toHaveCount(0);

    // A search shows matches from a folded group.
    await palette.getByRole("searchbox", { name: "Search blocks" }).fill("product");
    await expect(palette.getByRole("button", { name: "Add Product card" })).toBeVisible();
    await palette.getByRole("searchbox", { name: "Search blocks" }).fill("");

    // Opening one and folding another is kept, over a reload.
    const saved = () => page.waitForResponse((response) => response.url().includes("/admin/api/savePreference"));
    let kept = saved();
    await fold(page, "Commerce").click();
    await kept;
    await expect(palette.getByRole("button", { name: "Add Product card" })).toBeVisible();
    kept = saved();
    await fold(page, "Layout").click();
    await kept;
    await expect(palette.getByRole("button", { name: "Add Section" })).toHaveCount(0);
    await page.reload();
    await showInsert(page);
    await expect(fold(page, "Commerce")).toHaveAttribute("aria-expanded", "true");
    await expect(fold(page, "Layout")).toHaveAttribute("aria-expanded", "false");
    await forget(page);
  });
});
