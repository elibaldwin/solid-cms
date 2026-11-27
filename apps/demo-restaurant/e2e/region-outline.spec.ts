import type { Frame } from "@playwright/test";
import { expect, openEditor, test } from "@cms/e2e";

/** The box of the overlay frame whose label says it, in the preview's viewport. */
const boxOf = (frame: Frame, label: "fragment" | "block") =>
  frame.locator(`[data-cms-overlay] [data-cms-overlay-label="${label}"]`).first().evaluate((labelled) => {
    const box = (labelled.parentElement as HTMLElement).getBoundingClientRect();
    return `${Math.round(box.left)},${Math.round(box.top)},${Math.round(box.width)},${Math.round(box.height)}`;
  });

test("PREVIEW-2: a region being edited keeps its frame on it, as its selection's box does, when the preview scrolls or resizes", async ({ page }) => {
  test.setTimeout(120_000);
  const frame = await openEditor(page, "page-home", { fresh: true });
  for (const name of ["Site footer", "Site header"]) {
    await page.getByRole("button", { name: new RegExp(`^${name}, on every page`) }).click();
    await expect(frame.locator('[data-cms-overlay] [data-cms-overlay-label="fragment"]')).toContainText(`${name} · every page`);
    for (const step of [() => frame.evaluate(() => window.scrollTo(0, 0)), () => frame.evaluate(() => window.scrollTo(0, 300)), () => page.setViewportSize({ width: 1100, height: 800 })]) {
      await step();
      await expect.poll(async () => (await boxOf(frame, "fragment")) === (await boxOf(frame, "block"))).toBe(true);
    }
  }
});
