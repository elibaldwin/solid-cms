import type { Page } from "@playwright/test";
import { attempt, expect, outlineRow, publish, showInsert, showOutline, test } from "@cms/e2e";

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });
const surface = (page: Page) => panel(page).getByRole("textbox", { name: "Body" });
const toolbar = (page: Page) => panel(page).getByRole("toolbar", { name: "Body formatting" });
const tool = (page: Page, name: string) => toolbar(page).getByRole("button", { name, exact: true });

/** Waits until the caret is in the field, inside an element `selector` matches. */
const caretIn = (page: Page, selector: string) =>
  expect
    .poll(() =>
      surface(page).evaluate((element, inside) => {
        const node = getSelection()?.anchorNode;
        const at = node instanceof Element ? node : node?.parentElement;
        return Boolean(document.activeElement === element && at && element.contains(at) && at.closest(inside));
      }, selector),
    )
    .toBe(true);

/** Pastes HTML into the focused editor, as the browser would from the clipboard. */
const pasteHtml = (page: Page, html: string) =>
  page.evaluate((markup) => {
    const data = new DataTransfer();
    data.setData("text/html", markup);
    data.setData("text/plain", markup.replace(/<[^>]+>/g, ""));
    document.activeElement!.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, html);

/** Makes a landing page with one rich text block, and selects it. */
async function richPage(page: Page, title: string, path: string) {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  await (await showInsert(page)).getByRole("button", { name: "Add Rich text", exact: true }).click();
  await showOutline(page);
  await outlineRow(page, "Rich text").click();
  return () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
}

test("RT-1 to RT-3: marks and headings the field allows, colors from its tokens only, a pasted off-palette color flagged and snapped", async ({ page, request }, testInfo) => {
  const path = `/rich-style-${testInfo.project.name}${attempt(testInfo)}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill("Rich style");
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await (await showInsert(page)).getByRole("button", { name: "Add Rich text", exact: true }).click();
  await showOutline(page);
  await outlineRow(page, "Rich text").click();

  // Only what the field allows: its heading levels, and its token groups.
  await expect(toolbar(page).getByRole("combobox", { name: "Text style" }).locator("option")).toHaveText(["Paragraph", "Heading 1", "Heading 2", "Heading 3", "Heading 4", "Heading 5", "Heading 6", "Code"]);
  await tool(page, "Text color").click();
  await expect(page.getByRole("menu", { name: "Text color" }).getByRole("menuitemcheckbox")).toHaveText(["None", "brand", "text", "muted", "surface"]);
  await page.keyboard.press("Escape");
  await tool(page, "Highlight").click();
  await expect(page.getByRole("menu", { name: "Highlight" }).getByRole("menuitemcheckbox")).toHaveText(["None", "yellow", "mint", "Theme: Default", "Theme: Mint"]);
  await page.keyboard.press("Escape");

  // A heading 5, then underlined, superscript and colored text.
  await surface(page).click();
  await page.keyboard.type("Fine print");
  await toolbar(page).getByRole("combobox", { name: "Text style" }).selectOption("heading5");
  await expect(frame().locator("main h5")).toHaveText("Fine print");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await tool(page, "Underline").click();
  await page.keyboard.type("under");
  await tool(page, "Underline").click();
  await tool(page, "Superscript").click();
  await page.keyboard.type("2");
  await tool(page, "Superscript").click();
  await page.keyboard.type(" brand");
  for (let count = 0; count < "brand".length; count++) await page.keyboard.press("Shift+ArrowLeft");
  await tool(page, "Text color").click();
  await page.getByRole("menu", { name: "Text color" }).getByRole("menuitemcheckbox", { name: "brand" }).click();
  await expect(frame().locator("main u")).toHaveText("under");
  await expect(frame().locator("main sup")).toHaveText("2");
  await expect(frame().locator("main span", { hasText: "brand" })).toHaveCSS("color", "rgb(31, 78, 95)");

  // Pasted text: residue goes, the site's own color becomes its token, anything else is kept and flagged.
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await pasteHtml(page, '<p><span style="color:#000000">plain</span> <span style="color:#1f4e5f">teal</span> <span style="color:#e11d48">rose</span></p>');
  await expect(toolbar(page).locator("[data-legacy-count]")).toHaveText("1 value isn't in the design system");
  await expect(surface(page).locator(".cms-rich-legacy")).toHaveText("rose");
  await surface(page).locator(".cms-rich-legacy").click();
  const note = toolbar(page).getByRole("note");
  await expect(note).toContainText("Not in the design system: #e11d48");
  await note.getByRole("button", { name: "Snap to nearest token" }).click();
  await expect(toolbar(page).locator("[data-legacy-count]")).toHaveCount(0);
  await expect(surface(page).locator(".cms-rich-legacy")).toHaveCount(0);

  await publish(page);
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const html = await (await request.get(path)).text();
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
  expect(main).toContain("<h5>Fine print</h5>");
  expect(main).toContain("<u>under</u>");
  expect(main).toContain("<sup>2</sup>");
  expect(main).toContain('style="color:var(--color-brand)"');
  // RT-2 (TEST-4): the pasted site color is its token, and the snapped one is the nearest token: rose (#e11d48) is
  // nearest the gray of `color.muted` (#6b7280), of brand, text, muted and surface.
  expect(main).toMatch(/<span style="color:var\(--color-brand\)">teal<\/span>/);
  expect(main).toMatch(/<span style="color:var\(--color-muted\)">rose<\/span>/);
  // Tokens only: no literal color or size anywhere in the published text.
  expect(main).not.toMatch(/style="[^"]*(#[0-9a-f]{3,8}|rgb|\d+px)/i);
});

test("RT-1 and RT-3: the field draws colored text in the editor's own text color and every highlight in one tint, in both themes; the colors stay in the text and the menus tick them", async ({ page, request }, testInfo) => {
  const path = `/rich-colors-${testInfo.project.name}${attempt(testInfo)}`;
  const frame = await richPage(page, "Rich colors", path);
  await surface(page).click();
  // Arrow keys only: Home and End don't move the caret on every platform.
  const press = async (key: string, times: number) => {
    for (let count = 0; count < times; count++) await page.keyboard.press(key);
  };
  await page.keyboard.type("pale marked");
  await press("ArrowLeft", " marked".length);
  await press("Shift+ArrowLeft", "pale".length);
  await tool(page, "Text color").click();
  await page.getByRole("menu", { name: "Text color" }).getByRole("menuitemcheckbox", { name: "surface" }).click();
  await press("ArrowRight", 1 + " marked".length);
  await press("Shift+ArrowLeft", "marked".length);
  await tool(page, "Highlight").click();
  await page.getByRole("menu", { name: "Highlight" }).getByRole("menuitemcheckbox", { name: "yellow" }).click();

  // The canvas draws the site's colors; the field draws the editor's.
  const canvasPale = frame().locator("main span", { hasText: "pale" });
  await expect(canvasPale).not.toHaveCSS("color", await surface(page).evaluate((element) => getComputedStyle(element).color));
  const drawn = () =>
    surface(page).evaluate((element) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--cms-text)";
      probe.style.background = "var(--cms-pressed)";
      element.append(probe);
      const want = { color: getComputedStyle(probe).color, tint: getComputedStyle(probe).backgroundColor };
      probe.remove();
      const pale = element.querySelector('[data-mark="textColor"]')!;
      const marked = element.querySelector("mark")!;
      return { pale: getComputedStyle(pale).color === want.color, marked: getComputedStyle(marked).color === want.color && getComputedStyle(marked).backgroundColor === want.tint, theme: document.documentElement.getAttribute("data-cms-theme") };
    });
  for (const theme of ["light", "dark"]) {
    await page.evaluate((name) => document.documentElement.setAttribute("data-cms-theme", name), theme);
    expect(await drawn()).toEqual({ pale: true, marked: true, theme });
  }

  // The menus say which highlight and color the cursor is in. The caret is put in each word by a click, and the menu
  // waits for it to be there: where the field puts its caret back as it takes focus isn't the same every time.
  await surface(page).locator("mark").click();
  await caretIn(page, "mark");
  await tool(page, "Highlight").click();
  await expect(page.getByRole("menu", { name: "Highlight" }).getByRole("menuitemcheckbox", { checked: true })).toHaveText("yellow");
  await page.keyboard.press("Escape");
  await surface(page).locator('[data-mark="textColor"]').click();
  await caretIn(page, '[data-mark="textColor"]');
  await tool(page, "Text color").click();
  await expect(page.getByRole("menu", { name: "Text color" }).getByRole("menuitemcheckbox", { checked: true })).toHaveText("surface");
  await page.keyboard.press("Escape");

  // Saved, the color and the highlight are still the text's.
  await publish(page);
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const html = await (await request.get(path)).text();
  expect(html).toMatch(/<span style="color:var\(--color-surface\)">pale<\/span>/);
  expect(html).toMatch(/<mark style="background-color:var\(--[\w-]*yellow[\w-]*\)">marked<\/mark>/);
});
