import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// OPEN-3: icons that sit together are one size and one weight, and share a centre line, in every row of icon buttons.
/** Each row of two or more icon buttons whose icons differ in size or stroke, or don't share a centre line. */
function uneven(page: Page) {
  return page.evaluate(() => {
    // Icon buttons sit together when they share a line and stand at most a 24 px gap apart, whatever holds them.
    const buttons = [...document.querySelectorAll(".cms-icon-button")]
      .filter((button) => button.getClientRects().length > 0 && button.querySelector("svg.cms-icon") && !button.closest("[inert], [aria-hidden='true']"))
      .map((button) => ({ icon: button.querySelector<SVGElement>("svg.cms-icon")!, box: button.getBoundingClientRect() }))
      .sort((a, b) => a.box.top - b.box.top || a.box.left - b.box.left);
    const rows: (typeof buttons)[] = [];
    for (const button of buttons) {
      const row = rows.find((each) => {
        const last = each.at(-1)!;
        const shared = Math.min(last.box.bottom, button.box.bottom) - Math.max(last.box.top, button.box.top);
        return shared > Math.min(last.box.height, button.box.height) / 2 && button.box.left - last.box.right <= 24 && button.box.left >= last.box.left;
      });
      if (row) row.push(button);
      else rows.push([button]);
    }
    const found: string[] = [];
    let checked = 0;
    for (const row of rows) {
      if (row.length < 2) continue;
      checked += 1;
      const boxes = row.map(({ icon }) => icon.getBoundingClientRect());
      const sizes = new Set(boxes.map((box) => `${box.width}x${box.height}`));
      const strokes = new Set(row.map(({ icon }) => getComputedStyle(icon).strokeWidth));
      const middles = boxes.map((box) => box.top + box.height / 2);
      if (sizes.size > 1 || strokes.size > 1 || Math.max(...middles) - Math.min(...middles) > 1)
        found.push(`${row.map(({ icon }) => icon.parentElement?.getAttribute("aria-label")).join(" | ")}: ${[...sizes].join(", ")} / ${[...strokes].join(", ")} / ${Math.round(Math.max(...middles) - Math.min(...middles))}px`);
    }
    return { checked, found };
  });
}

test("OPEN-3: on every screen with rows of icon buttons, the icons in a row are one size and weight on one line", async ({ page }) => {
  // A page whose carousel has two products: a reference with several, each with Open, Move up, Move down and Remove.
  const run = Date.now().toString(36);
  const call = async (name: string, ...args: unknown[]) => ((await (await page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } })).json()) as { value: { id: string } }).value;
  const data = { title: `Icons ${run}`, path: `/icons-${run}` };
  const made = await call("createPage", "landingPage", data);
  await call("saveDraft", made.id, { ...data, blocks: [{ id: `carousel-${run}`, type: "ProductCarousel", props: { products: ["prod-tote", "prod-mug"] } }] });
  const screens: [string, (page: Page) => Promise<void>][] = [
    [`/admin/pages/${made.id}`, async (here) => {
      await here.getByRole("treeitem", { name: /Product carousel/ }).click();
      await expect(here.getByRole("group", { name: "Products", exact: true }).locator(".cms-ref-item")).toHaveCount(2);
    }],
    ["/admin/pages/page-about", async (here) => {
      await here.getByRole("treeitem").first().click();
      await expect(here.locator(".cms-block-toolbar, .cms-toolbar").first()).toBeVisible();
    }],
    ["/admin/fragments/frag-lab-card", async (here) => {
      await here.getByRole("tab", { name: "Fragment" }).click();
    }],
    ["/admin/content/product/prod-mug", async () => {}],
    ["/admin/content/product", async () => {}],
    ["/admin", async () => {}],
    ["/admin/assets", async () => {}],
    ["/admin/content/page/page-about", async () => {}],
    ["/admin/scheduled", async () => {}],
    ["/admin/redirects", async () => {}],
  ];
  let rows = 0;
  for (const [address, ready] of screens) {
    await page.goto(address);
    await page.waitForLoadState("networkidle");
    await ready(page);
    const { checked, found } = await uneven(page);
    expect(found, address).toEqual([]);
    rows += checked;
  }
  // Undo and redo on each editor, and each chosen product's actions, at the least.
  expect(rows).toBeGreaterThanOrEqual(5);
  console.log(`OPEN-3 rows checked: ${rows}`);
});
