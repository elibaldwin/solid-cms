import { expect, openEditor, test } from "@cms/e2e";

// INLINE-1: a page's own text, outside any block, edited where it shows. No other spec reads this story.
const story = "article-business-mabrys-bakery-to-close-after-31-years";

test("INLINE-1 and INLINE-3: an article's headline is typed into on the canvas, with the panel in step, and saved", async ({ page }) => {
  const frame = await openEditor(page, story, { fresh: true });
  const headline = frame.locator("main h1");
  const before = (await headline.textContent())!.trim();
  // Hovering says it can be edited, as a block's text does.
  await headline.hover();
  await expect(frame.locator("[data-cms-overlay-label]").filter({ hasText: /^Headline$/ })).toBeVisible();
  await headline.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(`${before}, for now`);
  // A single-line field ends on Enter.
  await page.keyboard.press("Enter");
  await expect(headline).toHaveText(`${before}, for now`);
  await expect(headline).not.toHaveAttribute("contenteditable");
  await page.getByRole("tab", { name: "Page", exact: true }).click();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(`${before}, for now`);
  await expect(page.locator(".cms-save-state")).toHaveText("Saved");
  // One step of the page's history.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(headline).toHaveText(before);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(headline).toHaveText(`${before}, for now`);
  await expect(page.locator(".cms-save-state")).toHaveText("Saved");

  // The draft has it when the editor opens again; the published story doesn't.
  const again = await openEditor(page, story);
  await expect(again.locator("main h1")).toHaveText(`${before}, for now`);
  expect(await (await page.request.get("/business/mabrys-bakery-to-close-after-31-years")).text()).not.toContain(", for now");
});
