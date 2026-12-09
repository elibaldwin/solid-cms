import { execFileSync } from "node:child_process";
import type { Locator } from "@playwright/test";
import { e2eDatabase, expect, openEditor, test } from "@cms/e2e";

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

