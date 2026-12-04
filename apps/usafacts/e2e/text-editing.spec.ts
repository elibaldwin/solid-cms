import { execFileSync } from "node:child_process";
import type { Locator } from "@playwright/test";
import { e2eDatabase, expect, openEditor, outline, test } from "@cms/e2e";

// Editing a text in the preview: nothing moves, and the outline sits on the text (M85). Each test opens the page fresh.
test.describe.configure({ mode: "serial" });
const PAGE = `t${"1".padStart(31, "0")}`;
// Playwright reads a hook's fixtures from its first parameter, so one that needs none takes `{}`.
// oxlint-disable-next-line no-empty-pattern
test.beforeAll(({}, testInfo) => {
  execFileSync("bun", ["e2e/text-editing-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
});

/** Every element of a text but the line breaks, which ProseMirror marks as its own, with its box. */
const boxes = (text: Locator) =>
  text.evaluate((root) =>
    [root, ...root.querySelectorAll("*")]
      .filter((element) => element.tagName !== "BR" && !element.classList.contains("ProseMirror-separator"))
      .map((element) => {
        const box = element.getBoundingClientRect();
        return `${element.tagName} ${box.left},${box.top} ${box.width}x${box.height}`;
      }),
  );

test("SAME-5: a Rich text with an empty heading above its words, and a dropdown list's answer, don't move when clicked to edit", async ({ page }) => {
  const frame = await openEditor(page, PAGE, { fresh: true });
  const texts = [
    { text: frame.locator(".cms-rich-text").filter({ hasText: "Take the boat" }), words: "Then swim to the buoy." },
    { text: frame.locator(".uf-dropdown-body").filter({ hasText: "About ten metres." }), words: "About ten metres." },
  ];
  for (const { text, words } of texts) {
    const drawn = await boxes(text);
    await text.getByText(words).click();
    await expect(text).toHaveClass(/ProseMirror/);
    expect(await boxes(text)).toEqual(drawn);
    await page.keyboard.press("Escape");
    await expect(text).not.toHaveClass(/ProseMirror/);
  }
});

test("RING-1: the outline around a text being edited is on the text, inside its element's padding, in a dropdown list's answer as in a Rich text", async ({ page }) => {
  const frame = await openEditor(page, PAGE, { fresh: true });
  const ring = frame.locator("[data-cms-editing-outline]");
  const texts = [
    { text: frame.locator(".cms-rich-text").filter({ hasText: "Take the boat" }), words: "Take the boat from the harbor." },
    { text: frame.locator(".uf-dropdown-body").filter({ hasText: "About ten metres." }), words: "About ten metres." },
  ];
  for (const { text, words } of texts) {
    await text.getByText(words).click();
    await expect(ring).toHaveCount(1);
    const measured = await text.evaluate((element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const px = (value: string) => Number.parseFloat(value) || 0;
      const words = element.querySelector("p")!.getBoundingClientRect();
      const drawn = document.querySelector("[data-cms-editing-outline]")!.getBoundingClientRect();
      return {
        own: style.outlineStyle,
        padded: px(style.paddingLeft) + px(style.paddingRight) + px(style.paddingBottom) > 0,
        inner: { left: box.left + px(style.paddingLeft), top: box.top + px(style.paddingTop), right: box.right - px(style.paddingRight), bottom: box.bottom - px(style.paddingBottom) },
        words: { left: words.left, right: words.right },
        drawn: { left: drawn.left, top: drawn.top, right: drawn.right, bottom: drawn.bottom },
      };
    });
    // The site's own focus ring is off; the preview's is around the text's box, as wide as its words' lines.
    expect(measured.own).toBe("none");
    expect(measured.drawn).toEqual(measured.inner);
    expect(measured.drawn.left).toBe(measured.words.left);
    expect(measured.drawn.right).toBe(measured.words.right);
    await page.keyboard.press("Escape");
    await expect(ring).toHaveCount(0);
  }
});

test("RING-2: a selected dropdown list's outline encloses its items, which reach past the list's box, and nothing on the page moves", async ({ page }) => {
  const frame = await openEditor(page, PAGE, { fresh: true });
  const list = frame.locator(".uf-dropdowns").filter({ hasText: "How deep is it?" });
  const layout = () => list.evaluate((element) => [element, ...element.querySelectorAll(".uf-dropdown")].map((each) => JSON.stringify(each.getBoundingClientRect())));
  const drawn = await layout();
  await outline(page).getByRole("treeitem", { name: "Dropdown List" }).click();
  const box = frame.locator('[data-cms-overlay-label="block"]').locator("..");
  await expect(box).toBeVisible();
  const measured = await list.evaluate((element) => {
    const own = element.getBoundingClientRect();
    const items = [...element.querySelectorAll(".uf-dropdown")].map((item) => item.getBoundingClientRect());
    const outlined = document.querySelector('[data-cms-overlay-label="block"]')!.parentElement!.getBoundingClientRect();
    return { reach: own.left - items[0]!.left, outside: items.filter((item) => item.left < outlined.left || item.right > outlined.right || item.top < outlined.top || item.bottom > outlined.bottom).length };
  });
  expect(measured.reach).toBeGreaterThan(0);
  expect(measured.outside).toBe(0);
  expect(await layout()).toEqual(drawn);
});
