import type { Frame, Page } from "@playwright/test";
import { expect, openEditor, outlineRow, test } from "@cms/e2e";

// The style editor's tests have a page of their own ("/style-lab") and run one after another on it.
test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 1440, height: 1000 } });

const styles = (page: Page) => page.getByRole("region", { name: "Styles" });
const css = (frame: Frame) => frame.locator("#cms-styles").textContent();
const row = (page: Page, property: string) => styles(page).locator(`[data-property="${property}"]`);
/** Opens a section of the style panel if it is closed, and returns its content. */
async function section(page: Page, name: string) {
  const trigger = styles(page).getByRole("button", { name: new RegExp(`^${name}`) });
  if ((await trigger.getAttribute("aria-expanded")) === "false") await trigger.click();
  return styles(page).getByRole("region", { name: new RegExp(`^${name}`) });
}
/** Opens the lab page as published, selects a block and shows its styles for a breakpoint ("" is the base). */
async function open(page: Page, block: string, breakpoint = ""): Promise<Frame> {
  const frame = await openEditor(page, "page-style-lab", { fresh: true });
  await outlineRow(page, block).first().click();
  await page.getByRole("tab", { name: "Style" }).click();
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption(breakpoint);
  return frame;
}
const number = async (page: Page, field: ReturnType<Page["getByRole"]>, value: string) => {
  await field.fill(value);
  await field.press("Enter");
};

test("STYLEUI-1: Layout and Size have a control for each property, and each one writes the page's CSS", async ({ page }) => {
  const frame = await open(page, "Section");
  const box = frame.locator("section.c-labbox");
  const layout = await section(page, "Layout");

  // Display is a segmented control. Flex's own controls appear only once the block is a flex container.
  await expect(layout.getByRole("radiogroup", { name: "Direction" })).toHaveCount(0);
  await layout.getByRole("radiogroup", { name: "Display" }).getByRole("radio", { name: "Flex" }).click();
  await expect(box).toHaveCSS("display", "flex");
  await layout.getByRole("radiogroup", { name: "Direction" }).getByRole("radio", { name: "Column" }).click();
  await layout.getByRole("radiogroup", { name: "Wrap" }).getByRole("radio", { name: "Wrap", exact: true }).click();
  await layout.getByRole("radiogroup", { name: "Justify" }).getByRole("radio", { name: "Center" }).click();
  await layout.getByRole("radiogroup", { name: "Align" }).getByRole("radio", { name: "End" }).click();
  await expect(box).toHaveCSS("flex-direction", "column");
  await expect(box).toHaveCSS("justify-content", "center");
  // The browser may report the computed keyword in its own spelling; the stored one is checked in the CSS below.
  await expect(box).toHaveCSS("align-items", /end$/);
  // Gap offers the spacing scale first.
  await layout.getByRole("combobox", { name: "Gap" }).click();
  await page.getByRole("listbox", { name: "Gap" }).getByRole("option", { name: /^4/ }).click();
  await expect(box).toHaveCSS("gap", "16px");
  expect(await css(frame)).toContain(".c-labbox{gap:var(--spacing-4);display:flex;flex-wrap:wrap;align-items:flex-end;flex-direction:column;justify-content:center}");

  // Grid swaps the flex controls for columns and rows.
  await layout.getByRole("radiogroup", { name: "Display" }).getByRole("radio", { name: "Grid" }).click();
  await expect(layout.getByRole("radiogroup", { name: "Direction" })).toHaveCount(0);
  await number(page, layout.getByRole("spinbutton", { name: "Columns" }), "3");
  await expect(box).toHaveCSS("grid-template-columns", /^(\d+(\.\d+)?px ){2}\d+(\.\d+)?px$/);
  await layout.getByRole("textbox", { name: "Rows" }).fill("auto 2rem");
  await layout.getByRole("textbox", { name: "Rows" }).press("Tab");
  expect(await css(frame)).toContain("grid-template-rows:auto 2rem");
  expect(await css(frame)).toContain("grid-template-columns:repeat(3, minmax(0, 1fr))");

  const size = await section(page, "Size");
  await number(page, size.getByRole("spinbutton", { name: "Width", exact: true }), "300");
  await expect(box).toHaveCSS("width", "300px");
  await size.getByLabel("Width unit", { exact: true }).selectOption("%");
  expect(await css(frame)).toContain("width:300%");
  await number(page, size.getByRole("spinbutton", { name: "Width", exact: true }), "50");
  // "auto" and "none" are in the unit picker, since they stand where a number with a unit would.
  await number(page, size.getByRole("spinbutton", { name: "Max width" }), "20");
  await size.getByLabel("Max width unit", { exact: true }).selectOption("rem");
  await size.getByLabel("Height unit", { exact: true }).selectOption("auto");
  await number(page, size.getByRole("spinbutton", { name: "Min height" }), "120");
  await size.getByLabel("Aspect ratio", { exact: true }).selectOption("16 / 9");
  const compiled = await css(frame);
  for (const declaration of ["width:50%", "height:auto", "max-width:20rem", "min-height:120px", "aspect-ratio:16 / 9"]) expect(compiled).toContain(declaration);
  await expect(box).toHaveCSS("max-width", "320px");
});

test("STYLEUI-1: Spacing is a box model, with tokens first and a value applied to a side, an axis or all sides", async ({ page }) => {
  const frame = await open(page, "Section");
  const box = frame.locator("section.c-labbox");
  const spacing = await section(page, "Spacing");
  const editor = (name: string) => page.getByRole("dialog", { name });

  // One side, from the spacing scale.
  await spacing.getByRole("button", { name: /^Padding top/ }).click();
  await editor("Padding top").getByRole("button", { name: /^6/ }).click();
  await expect(box).toHaveCSS("padding-top", "24px");
  await expect(box).toHaveCSS("padding-bottom", "0px");
  expect(await css(frame)).toContain(".c-labbox{padding-top:var(--spacing-6)}");
  await expect(spacing.getByRole("button", { name: "Padding top: 6" })).toBeVisible();

  // A custom value on both sides of an axis.
  await editor("Padding top").getByRole("radiogroup", { name: "Apply to" }).getByRole("radio", { name: "Top and bottom" }).click();
  await number(page, editor("Padding top").getByRole("spinbutton", { name: "Padding top value" }), "12");
  await expect(box).toHaveCSS("padding-top", "12px");
  await expect(box).toHaveCSS("padding-bottom", "12px");
  await expect(box).toHaveCSS("padding-left", "0px");
  await page.keyboard.press("Escape");

  // All sides at once is stored as the shorthand; changing one side afterwards keeps the other three.
  await spacing.getByRole("button", { name: /^Margin left/ }).click();
  await editor("Margin left").getByRole("radiogroup", { name: "Apply to" }).getByRole("radio", { name: "All sides" }).click();
  await editor("Margin left").getByRole("button", { name: /^4/ }).click();
  expect(await css(frame)).toContain("margin:var(--spacing-4)");
  await editor("Margin left").getByRole("radiogroup", { name: "Apply to" }).getByRole("radio", { name: "This side" }).click();
  await editor("Margin left").getByLabel("Margin left value unit", { exact: true }).selectOption("auto");
  await page.keyboard.press("Escape");
  const compiled = await css(frame);
  expect(compiled).not.toContain("margin:var(--spacing-4)");
  for (const declaration of ["margin-top:var(--spacing-4)", "margin-right:var(--spacing-4)", "margin-bottom:var(--spacing-4)", "margin-left:auto"]) expect(compiled).toContain(declaration);
  await expect(box).toHaveCSS("margin-top", "16px");

  // Reset clears just that side.
  await spacing.getByRole("button", { name: /^Margin top/ }).click();
  await editor("Margin top").getByRole("button", { name: "Reset" }).click();
  await expect(box).toHaveCSS("margin-top", "0px");
  await expect(box).toHaveCSS("margin-bottom", "16px");
});

test("STYLEUI-1: Position and Typography", async ({ page }) => {
  const frame = await open(page, "Hero");
  const hero = frame.locator("header.c-labhero");
  const position = await section(page, "Position");
  // Offsets are offered only for a positioned box.
  await expect(position.getByRole("spinbutton", { name: "Top" })).toHaveCount(0);
  await position.getByLabel("Position", { exact: true }).selectOption("relative");
  // Offsets take the spacing scale first; a number is one click away.
  await expect(position.getByRole("combobox", { name: "Top" })).toBeVisible();
  await position.getByRole("button", { name: "Use a custom value for top" }).click();
  await number(page, position.getByRole("spinbutton", { name: "Top" }), "10");
  await position.getByRole("button", { name: "Use a custom value for left" }).click();
  await number(page, position.getByRole("spinbutton", { name: "Left" }), "-4");
  await number(page, position.getByRole("spinbutton", { name: "Z index" }), "5");
  await expect(hero).toHaveCSS("position", "relative");
  await expect(hero).toHaveCSS("top", "10px");
  await expect(hero).toHaveCSS("left", "-4px");
  await expect(hero).toHaveCSS("z-index", "5");

  const type = await section(page, "Typography");
  await type.getByRole("textbox", { name: "Font" }).fill("Georgia, serif");
  await type.getByRole("textbox", { name: "Font" }).press("Tab");
  await type.getByRole("combobox", { name: "Size" }).click();
  await page.getByRole("listbox", { name: "Size" }).getByRole("option", { name: /^lg/ }).click();
  await type.getByLabel("Weight", { exact: true }).selectOption("700");
  await number(page, type.getByRole("spinbutton", { name: "Line height" }), "1.5");
  await number(page, type.getByRole("spinbutton", { name: "Letter spacing" }), "0.05");
  await type.getByRole("combobox", { name: "Color" }).click();
  await page.getByRole("listbox", { name: "Color" }).getByRole("option", { name: /^muted/ }).click();
  await type.getByRole("radiogroup", { name: "Align" }).getByRole("radio", { name: "Center" }).click();
  await type.getByRole("radiogroup", { name: "Decoration" }).getByRole("radio", { name: "Underline" }).click();
  await type.getByRole("radiogroup", { name: "Case" }).getByRole("radio", { name: "Uppercase" }).click();
  await expect(hero).toHaveCSS("font-family", "Georgia, serif");
  await expect(hero).toHaveCSS("font-size", "20px");
  await expect(hero).toHaveCSS("font-weight", "700");
  await expect(hero).toHaveCSS("line-height", "30px");
  await expect(hero).toHaveCSS("letter-spacing", "1px");
  await expect(hero).toHaveCSS("color", "rgb(107, 114, 128)");
  await expect(hero).toHaveCSS("text-align", "center");
  await expect(hero).toHaveCSS("text-decoration-line", "underline");
  await expect(hero).toHaveCSS("text-transform", "uppercase");
  const compiled = await css(frame);
  for (const declaration of ["color:var(--color-muted)", "font-size:var(--text-lg)", "line-height:1.5", "letter-spacing:0.05em", "text-decoration-line:underline"]) expect(compiled).toContain(declaration);

  // A custom color, from the picker.
  await type.getByRole("button", { name: "Use a custom value for color" }).click();
  await type.getByRole("button", { name: /^Color:/ }).click();
  const picker = page.getByRole("dialog", { name: "Color" });
  await picker.getByRole("textbox", { name: "Hex color" }).fill("#ff0000");
  await picker.getByRole("textbox", { name: "Hex color" }).press("Enter");
  await expect(hero).toHaveCSS("color", "rgb(255, 0, 0)");
  await picker.getByRole("slider", { name: "Opacity" }).fill("50");
  expect(await css(frame)).toContain("color:#ff000080");
});

test("STYLEUI-1: Background, Border and Effects", async ({ page }) => {
  const frame = await open(page, "Section");
  const box = frame.locator("section.c-labbox");

  const background = await section(page, "Background");
  await background.getByRole("combobox", { name: "Color" }).click();
  await page.getByRole("listbox", { name: "Color" }).getByRole("option", { name: /^surface/ }).click();
  await expect(box).toHaveCSS("background-color", "rgb(243, 240, 232)");
  // How an image is fitted is asked only once there is an image.
  await expect(background.getByRole("radiogroup", { name: "Size" })).toHaveCount(0);
  await background.getByRole("textbox", { name: "Image" }).fill("url(/demo/mug.svg)");
  await background.getByRole("textbox", { name: "Image" }).press("Tab");
  await background.getByRole("radiogroup", { name: "Size" }).getByRole("radio", { name: "cover" }).click();
  await background.getByLabel("Position", { exact: true }).selectOption("top right");
  await background.getByLabel("Repeat", { exact: true }).selectOption("no-repeat");
  await expect(box).toHaveCSS("background-size", "cover");
  await expect(box).toHaveCSS("background-repeat", "no-repeat");
  await expect(box).toHaveCSS("background-position", "100% 0%");

  const border = await section(page, "Border");
  await border.getByLabel("Style", { exact: true }).selectOption("solid");
  await number(page, border.getByRole("spinbutton", { name: "Width", exact: true }), "2");
  await border.getByRole("combobox", { name: "Color" }).click();
  await page.getByRole("listbox", { name: "Color" }).getByRole("option", { name: /^brand/ }).click();
  await expect(box).toHaveCSS("border-top-width", "2px");
  await expect(box).toHaveCSS("border-left-color", "rgb(31, 78, 95)");
  await border.getByRole("combobox", { name: "Radius" }).click();
  await page.getByRole("listbox", { name: "Radius" }).getByRole("option", { name: /^md/ }).click();
  await expect(box).toHaveCSS("border-top-left-radius", "8px");
  // Per side and per corner, on request.
  await border.getByRole("switch", { name: "Each side separately" }).click();
  await number(page, border.getByRole("spinbutton", { name: "top width" }), "6");
  await expect(box).toHaveCSS("border-top-width", "6px");
  await expect(box).toHaveCSS("border-bottom-width", "2px");
  await border.getByRole("switch", { name: "Each corner separately" }).click();
  await border.getByRole("button", { name: "Use a custom value for top left" }).click();
  await number(page, border.getByRole("spinbutton", { name: "top left" }), "0");
  await expect(box).toHaveCSS("border-top-left-radius", "0px");
  await expect(box).toHaveCSS("border-bottom-right-radius", "8px");

  const effects = await section(page, "Effects");
  await effects.getByRole("slider", { name: "Opacity" }).fill("50");
  await expect(box).toHaveCSS("opacity", "0.5");
  // No shadow controls until there is a shadow.
  await expect(effects.getByRole("group", { name: "Shadow values" })).toHaveCount(0);
  await effects.getByRole("button", { name: "Add shadow" }).click();
  await expect(box).toHaveCSS("box-shadow", "rgba(0, 0, 0, 0.15) 0px 4px 12px 0px");
  await number(page, effects.getByRole("spinbutton", { name: "Shadow blur" }), "20");
  await expect(box).toHaveCSS("box-shadow", "rgba(0, 0, 0, 0.15) 0px 4px 20px 0px");
  await effects.getByRole("button", { name: "Add text shadow" }).click();
  await expect(box).toHaveCSS("text-shadow", "rgba(0, 0, 0, 0.25) 0px 1px 2px");
  await number(page, effects.getByRole("spinbutton", { name: "Blur", exact: true }), "2");
  await expect(box).toHaveCSS("filter", "blur(2px)");
  const compiled = await css(frame);
  for (const declaration of ["background-color:var(--color-surface)", "background-image:url(/demo/mug.svg)", "border-color:var(--color-brand)", "border-top-width:6px", "border-top-left-radius:0px", "opacity:0.5", "filter:blur(2px)"])
    expect(compiled).toContain(declaration);
});

test("STYLEUI-1: Visibility hides a block for one breakpoint's range, whatever is being edited", async ({ page }) => {
  const frame = await open(page, "Button");
  // Found by what it is, not by its generated class: a block with no styles left has no class.
  const button = frame.getByRole("link", { name: "A button", includeHidden: true });
  const visibility = await section(page, "Visibility");
  await expect(visibility.getByRole("switch")).toHaveCount(3);
  await visibility.getByRole("switch", { name: /^Visible at md/ }).click();
  expect(await css(frame)).toContain("@media (min-width:768px) and (width<1024px){.c-labbutton{display:none!important}}");
  await expect(styles(page).getByRole("img", { name: "Hidden at some width" })).toBeVisible();

  // At the base width it is still there; at a tablet's it is gone; on a desktop it is back.
  await expect(button).toBeVisible();
  await page.getByRole("radiogroup", { name: "Device" }).getByRole("radio", { name: /Tablet/ }).click();
  await expect(button).toBeHidden();
  await page.getByRole("radiogroup", { name: "Device" }).getByRole("radio", { name: /Desktop/ }).click();
  await expect(button).toBeVisible();
  // The block is still in the outline, so it can be found and shown again.
  await page.getByRole("radiogroup", { name: "Device" }).getByRole("radio", { name: /Tablet/ }).click();
  await outlineRow(page, "Button").click();
  await (await section(page, "Visibility")).getByRole("switch", { name: /^Visible at md/ }).click();
  await expect(button).toBeVisible();
  expect(await css(frame)).not.toContain("display:none");
});

test("STYLEUI-2: tokens come first, by name with a preview, and a raw value is one click away", async ({ page }) => {
  const frame = await open(page, "Hero");
  const type = await section(page, "Typography");
  // A color opens on the site's tokens: a swatch and a name each, with both scheme values where a token has them.
  await type.getByRole("combobox", { name: "Color" }).click();
  const options = page.getByRole("listbox", { name: "Color" }).getByRole("option");
  await expect(options).toHaveText([/^brand/, /^text/, /^muted/, /^surface/]);
  const swatch = options.filter({ hasText: "surface" }).locator(".cms-swatch-fill");
  expect(await swatch.evaluate((element) => element.style.background)).toMatch(/linear-gradient\(135deg, rgb\(243, 240, 232\) 50%, rgb\(28, 25, 23\) 50%\)/);
  await options.filter({ hasText: "brand" }).click();
  await expect(type.getByRole("combobox", { name: "Color" })).toHaveValue("brand");
  await expect(type.locator('[data-property="color"] .cms-swatch')).toBeVisible();
  expect(await css(frame)).toContain(".c-labhero{color:var(--color-brand)}");

  // A scale shows each step's value beside its name.
  const layout = await section(page, "Spacing");
  await layout.getByRole("button", { name: /^Padding left/ }).click();
  await expect(page.getByRole("dialog", { name: "Padding left" }).getByRole("group", { name: "Padding left tokens" }).getByRole("button")).toHaveText(["20.5rem", "41rem", "61.5rem", "82rem"]);
  await page.keyboard.press("Escape");

  // One click to a raw value, which starts from what the token was and has a unit picker.
  const size = type.getByRole("combobox", { name: "Size" });
  await size.click();
  await page.getByRole("listbox", { name: "Size" }).getByRole("option", { name: /^xl/ }).click();
  await type.getByRole("button", { name: "Use a custom value for size" }).click();
  await expect(type.getByRole("spinbutton", { name: "Size" })).toHaveValue("1.75");
  await expect(type.getByLabel("Size unit", { exact: true })).toHaveValue("rem");
  expect(await css(frame)).toContain("font-size:1.75rem");
  // And one click back to the tokens.
  await type.getByRole("button", { name: "Use a token for size" }).click();
  await expect(type.getByRole("combobox", { name: "Size" })).toBeVisible();
});

test("STYLEUI-3, STYLEUI-4, STYLEUI-10 and BP-3: set, inherited and unset values are told apart, across two breakpoints and the hover state, and a value a wider breakpoint hides says so", async ({ page }) => {
  const frame = await open(page, "Hero");
  // By position, not by generated class: with nothing set yet the block has no class.
  const hero = frame.locator("main > header");
  const type = await section(page, "Typography");
  const size = await section(page, "Size");
  const dot = (name: string) => styles(page).getByRole("button", { name: new RegExp(`^${name}`) }).getByRole("img", { name: "Set for this breakpoint and state" });

  // Unset: the control is empty and shows what the preview computes, muted. There is nothing to reset.
  await expect(row(page, "width")).toHaveAttribute("data-status", "unset");
  const width = size.getByRole("spinbutton", { name: "Width", exact: true });
  await expect(width).toHaveValue("");
  const computedWidth = await hero.evaluate((element) => String(Math.round(Number.parseFloat(getComputedStyle(element).width) * 10) / 10));
  await expect(width).toHaveAttribute("placeholder", computedWidth);
  expect(Number(computedWidth)).toBeGreaterThan(300);
  await expect(size.getByRole("button", { name: "Reset width" })).toBeHidden();
  await expect(dot("Size")).toHaveCount(0);

  // Set to zero is not the same as unset: it is a value, in full contrast, with a reset.
  await number(page, width, "0");
  await expect(row(page, "width")).toHaveAttribute("data-status", "set");
  await expect(width).toHaveValue("0");
  await expect(size.getByRole("button", { name: "Reset width" })).toBeVisible();
  await expect(dot("Size")).toBeVisible();
  await size.getByRole("button", { name: "Reset width" }).click();
  await expect(row(page, "width")).toHaveAttribute("data-status", "unset");
  await expect(width).toHaveValue("");
  expect(await css(frame)).not.toContain("width");

  // Set at the base…
  await type.getByRole("button", { name: "Use a custom value for size" }).click();
  await number(page, type.getByRole("spinbutton", { name: "Size" }), "20");
  await expect(row(page, "font-size")).toHaveAttribute("data-status", "set");
  await expect(dot("Typography")).toBeVisible();

  // …it is inherited at md: shown, marked with where it comes from, and not counted as set there.
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("md");
  await expect(row(page, "font-size")).toHaveAttribute("data-status", "inherited");
  await expect(row(page, "font-size")).toContainText("from base");
  await expect(type.getByRole("spinbutton", { name: "Size" })).toHaveValue("20");
  await expect(type.getByRole("button", { name: "Reset size" })).toBeHidden();
  await expect(dot("Typography")).toHaveCount(0);

  // Overriding in place sets it for md and up only.
  await number(page, type.getByRole("spinbutton", { name: "Size" }), "30");
  await expect(row(page, "font-size")).toHaveAttribute("data-status", "set");
  await expect(row(page, "font-size")).not.toContainText("from base");
  await expect(hero).toHaveCSS("font-size", "30px");
  expect(await css(frame)).toMatch(/\.c-labhero\{font-size:20px\}@media \(min-width:768px\)\{\.c-labhero\{font-size:30px\}\}/);
  // BP-3: back at the base, on a canvas md applies to, the base's value is hidden by md's, and the row says so.
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("");
  await expect(hero).toHaveCSS("font-size", "30px");
  await expect(type.getByRole("spinbutton", { name: "Size" })).toHaveValue("20");
  await expect(row(page, "font-size").getByRole("button", { name: "Overridden at md" })).toBeVisible();
  // On a canvas narrower than md, nothing hides it.
  await number(page, page.getByRole("spinbutton", { name: "Preview width" }), "600");
  await expect(hero).toHaveCSS("font-size", "20px");
  await expect(row(page, "font-size").getByRole("button", { name: /^Overridden/ })).toHaveCount(0);
  await number(page, page.getByRole("spinbutton", { name: "Preview width" }), "1440");
  // The hint's step edits md, where the value that shows is set.
  await row(page, "font-size").getByRole("button", { name: "Overridden at md" }).click();
  await expect(styles(page).getByLabel("Breakpoint", { exact: true })).toHaveValue("md");
  await expect(row(page, "font-size")).toHaveAttribute("data-status", "set");
  // Resetting md's value brings the inherited one back.
  await type.getByRole("button", { name: "Reset size" }).click();
  await expect(row(page, "font-size")).toHaveAttribute("data-status", "inherited");
  await expect(hero).toHaveCSS("font-size", "20px");

  // States: an edit applies to the chosen state at this breakpoint only.
  const state = styles(page).getByRole("radiogroup", { name: "State" });
  await expect(state.getByRole("radio")).toHaveText(["Default", "Hover", "Focus", "Active", "Dark"]);
  await state.getByRole("radio", { name: "Hover" }).click();
  await expect(row(page, "font-size")).toHaveAttribute("data-status", "inherited");
  await expect(row(page, "font-size")).toContainText("from base, default state");
  await type.getByRole("radiogroup", { name: "Decoration" }).getByRole("radio", { name: "Underline" }).click();
  await expect(row(page, "text-decoration-line")).toHaveAttribute("data-status", "set");
  expect(await css(frame)).toContain("@media (min-width:768px){.c-labhero:hover{text-decoration-line:underline}}");
  await expect(hero).toHaveCSS("text-decoration-line", "none");
  await hero.hover({ position: { x: 5, y: 5 } });
  await expect(hero).toHaveCSS("text-decoration-line", "underline");
  // Back in the default state the hover value is not shown as set.
  await state.getByRole("radio", { name: "Default" }).click();
  await expect(row(page, "text-decoration-line")).toHaveAttribute("data-status", "unset");
  // At the base, which is narrower, md's hover rule doesn't exist.
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("");
  await state.getByRole("radio", { name: "Hover" }).click();
  await expect(row(page, "text-decoration-line")).toHaveAttribute("data-status", "unset");

  // Focus and active compile to their own rules, after hover.
  await state.getByRole("radio", { name: "Focus" }).click();
  await type.getByRole("radiogroup", { name: "Case" }).getByRole("radio", { name: "Uppercase" }).click();
  await state.getByRole("radio", { name: "Active" }).click();
  await type.getByRole("radiogroup", { name: "Case" }).getByRole("radio", { name: "Lowercase" }).click();
  expect(await css(frame)).toContain(".c-labhero:focus-visible{text-transform:uppercase}.c-labhero:active{text-transform:lowercase}");
});

test("STYLEUI-6: custom CSS takes any other property, checks its value, and never repeats a property that has its own control", async ({ page }) => {
  const frame = await open(page, "Hero");
  const hero = frame.locator("main > header");
  const custom = await section(page, "Custom CSS");
  const add = custom.getByRole("combobox", { name: "Add a CSS property" });

  // Property names are completed from what the browser knows.
  await add.fill("curs");
  await expect(page.getByRole("listbox", { name: "Add a CSS property" }).getByRole("option")).toHaveText(["cursor"]);
  await page.keyboard.press("Enter");
  const cursor = custom.getByRole("textbox", { name: "cursor value" });
  await expect(cursor).toHaveValue("initial");
  await cursor.fill("pointer");
  await cursor.press("Tab");
  await expect(hero).toHaveCSS("cursor", "pointer");
  expect(await css(frame)).toContain(".c-labhero{cursor:pointer}");

  // A value the browser wouldn't accept is refused, and the old one stays.
  await cursor.fill("bananas");
  await cursor.press("Tab");
  await expect(custom.getByRole("alert")).toHaveText("“bananas” is not a valid value for cursor, so it was not applied.");
  await expect(hero).toHaveCSS("cursor", "pointer");
  // A custom property is anyone's to define.
  await add.fill("--lab-accent");
  await page.keyboard.press("Enter");
  const accent = custom.getByRole("textbox", { name: "--lab-accent value" });
  await expect(accent).toBeVisible();
  // SMALL-19: a value a save would refuse is refused where it is typed, with the reason beside it, and never reaches
  // the preview's stylesheet.
  await accent.fill("red } body { display:none");
  await accent.press("Tab");
  await expect(custom.locator('[data-property="--lab-accent"]').getByRole("alert")).toHaveText("A value can't contain ; { } < or >.");
  await expect(accent).toHaveAttribute("aria-invalid", "true");
  expect(await css(frame)).not.toContain("display:none");
  await expect(frame.locator("body")).toBeVisible();
  await accent.fill("tomato");
  await accent.press("Tab");
  await expect(custom.getByRole("alert")).toHaveCount(0);
  expect(await css(frame)).toContain("--lab-accent:tomato");

  // A property with a control of its own is not added here: its section opens and its control takes focus.
  await add.fill("text-align");
  await expect(page.getByRole("listbox", { name: "Add a CSS property" }).getByRole("option", { name: "text-align in Typography" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(custom.getByRole("textbox", { name: "text-align value" })).toHaveCount(0);
  await expect(styles(page).getByRole("radiogroup", { name: "Align" }).getByRole("radio").first()).toBeFocused();
  // And a property set through a section never appears in this list.
  await (await section(page, "Typography")).getByRole("radiogroup", { name: "Align" }).getByRole("radio", { name: "Center" }).click();
  await expect(hero).toHaveCSS("text-align", "center");
  await expect(custom.getByRole("textbox")).toHaveCount(2);
  await expect(custom.locator("[data-property]")).toHaveCount(2);

  await custom.getByRole("button", { name: "Remove cursor" }).click();
  await expect(hero).toHaveCSS("cursor", "auto");
  expect(await css(frame)).not.toContain("cursor");
});

test("STYLEUI-7: styles are copied from one block to another, and cleared for one breakpoint, each as one step", async ({ page }) => {
  const frame = await open(page, "Hero");
  const type = await section(page, "Typography");
  await type.getByRole("radiogroup", { name: "Align" }).getByRole("radio", { name: "Center" }).click();
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("md");
  await type.getByRole("radiogroup", { name: "Case" }).getByRole("radio", { name: "Uppercase" }).click();
  await styles(page).getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Hover" }).click();
  await type.getByRole("radiogroup", { name: "Decoration" }).getByRole("radio", { name: "Underline" }).click();
  const action = async (name: string | RegExp) => {
    await styles(page).getByRole("button", { name: "Style actions" }).click();
    await page.getByRole("menu", { name: "Style actions" }).getByRole("menuitem", { name }).click();
  };
  await action("Copy styles");

  // Pasted onto another block, every breakpoint and state comes along.
  await outlineRow(page, "Button").click();
  await action("Paste styles");
  const copied = [".c-labbutton{text-align:center}", "@media (min-width:768px){.c-labbutton{text-transform:uppercase}}", "@media (min-width:768px){.c-labbutton:hover{text-decoration-line:underline}}"];
  for (const rule of copied) expect(await css(frame)).toContain(rule);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await css(frame)).not.toContain("c-labbutton");
  await page.getByRole("button", { name: "Redo" }).click();

  // Clearing a breakpoint removes what is set there, in every state, and nothing else.
  await action("Clear styles at md");
  expect(await css(frame)).toContain(".c-labbutton{text-align:center}");
  expect(await css(frame)).not.toMatch(/\.c-labbutton[^}]*\{text-(transform|decoration)/);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  for (const rule of copied) expect(await css(frame)).toContain(rule);
});

test("STYLEUI-5 and STYLE-5: a component offers only the sections that suit it, and an editor limited to tokens gets no raw values", async ({ page, browser }) => {
  // Running text declares no layout or background sections.
  await open(page, "Rich text");
  const names = async (within: Page) => (await styles(within).locator(".cms-section-trigger > span:not([role])").allTextContents()).map((name) => name.trim());
  expect(await names(page)).toEqual(["Size", "Spacing", "Typography", "Border", "Effects", "Visibility", "Custom CSS"]);
  await outlineRow(page, "Section").click();
  expect(await names(page)).toEqual(["Layout", "Size", "Spacing", "Position", "Typography", "Background", "Border", "Effects", "Visibility", "Custom CSS"]);

  // The config keeps editors to design tokens: no switch to raw values, and no custom CSS.
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.request.post("/admin/login", { form: { username: "editor", password: "editor" } });
  const other = await context.newPage();
  const frame = await openEditor(other, "page-style-lab");
  await outlineRow(other, "Hero").click();
  await other.getByRole("tab", { name: "Style" }).click();
  await styles(other).getByLabel("Breakpoint", { exact: true }).selectOption("");
  const type = styles(other).getByRole("region", { name: /^Typography/ });
  await expect(type.getByRole("combobox", { name: "Color" })).toBeVisible();
  await expect(styles(other).getByRole("button", { name: /^Use a custom value/ })).toHaveCount(0);
  await styles(other).getByRole("button", { name: /^Custom CSS/ }).click();
  await expect(styles(other).getByRole("region", { name: /^Custom CSS/ })).toContainText("Custom CSS isn't available for your account.");
  // Tokens still work for them, and what they save passes the server's own check of the same rule.
  await type.getByRole("combobox", { name: "Color" }).click();
  await other.getByRole("listbox", { name: "Color" }).getByRole("option", { name: /^muted/ }).click();
  await expect(frame.locator("header.c-labhero")).toHaveCSS("color", "rgb(107, 114, 128)");
  await other.getByRole("button", { name: "Save draft" }).click();
  await expect(other.getByRole("status")).toHaveText("Saved");
  await other.getByRole("button", { name: "More actions" }).click();
  await other.getByRole("menuitem", { name: "Discard draft" }).click();
  await other.getByRole("dialog").getByRole("button", { name: "Discard draft", exact: true }).click();
  await expect(other.getByRole("status")).toHaveText("Saved");
  await context.close();
});

test("STYLEUI-8: a component's variants come first, above free styling, and a block's own styles apply over its variant", async ({ page }) => {
  const frame = await open(page, "Button");
  const button = frame.getByRole("link", { name: "A button" });
  const variant = styles(page).getByRole("radiogroup", { name: "Variant" });
  // The first choice in the panel, above the breakpoint and every section.
  const [variantBox, breakpointBox] = await Promise.all([variant.boundingBox(), styles(page).getByLabel("Breakpoint", { exact: true }).boundingBox()]);
  expect(variantBox!.y).toBeLessThan(breakpointBox!.y);
  await expect(variant.getByRole("radio")).toHaveText(["Primary", "Secondary", "Ghost"]);
  await expect(variant.getByRole("radio", { name: "Primary" })).toBeChecked();
  await expect(button).toHaveCSS("background-color", "rgb(31, 78, 95)");
  await expect(button).toHaveCSS("color", "rgb(243, 240, 232)");

  await variant.getByRole("radio", { name: "Secondary" }).click();
  await expect(button).toHaveCSS("border-top-style", "solid");
  await expect(button).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(button).toHaveCSS("color", "rgb(31, 78, 95)");
  // The panel shows what the variant gives as the computed value, and the block has no styles of its own yet.
  expect(await css(frame)).toContain(".v-Button-secondary{");
  expect(await css(frame)).not.toContain(".c-labbutton{");

  // A color set here is the block's own, and wins over the variant's.
  const type = await section(page, "Typography");
  await type.getByRole("combobox", { name: "Color" }).click();
  await page.getByRole("listbox", { name: "Color" }).getByRole("option", { name: /^muted/ }).click();
  await expect(button).toHaveCSS("color", "rgb(107, 114, 128)");
  const compiled = (await css(frame)) ?? "";
  expect(compiled.indexOf(".c-labbutton{color:var(--color-muted)}")).toBeGreaterThan(compiled.indexOf(".v-Button-secondary{"));

  // Choosing a variant is one undo step, like any other change.
  await page.getByRole("button", { name: /^Undo/ }).click();
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect(variant.getByRole("radio", { name: "Primary" })).toBeChecked();
  await expect(button).toHaveCSS("background-color", "rgb(31, 78, 95)");
});

test("VIEW-7: a raw color for the dark scheme only, set like a state, shows in the preview in dark and not in light", async ({ page }) => {
  const frame = await open(page, "Hero");
  const hero = frame.locator("main > header");
  await styles(page).getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Dark" }).click();
  await expect(styles(page)).toContainText("when the visitor's color scheme is dark");
  const type = await section(page, "Typography");
  await type.getByRole("button", { name: "Use a custom value for color" }).click();
  await type.getByRole("button", { name: /^Color:/ }).click();
  const picker = page.getByRole("dialog", { name: "Color" });
  await picker.getByRole("textbox", { name: "Hex color" }).fill("#ffcc00");
  await picker.getByRole("textbox", { name: "Hex color" }).press("Enter");
  await page.keyboard.press("Escape");
  // The site has a theme switch of its own, which decides either way, as it does for the tokens.
  await expect.poll(() => css(frame)).toContain('@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .c-labhero{color:#ffcc00}}[data-theme="dark"] .c-labhero{color:#ffcc00}');
  await expect(page.locator(".cms-save-state")).toHaveText("Saved");

  // The preview in each scheme, chosen by the link so the user's own preference is left alone.
  await page.goto("/admin/pages/page-style-lab?scheme=dark");
  const dark = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(dark.locator("main > header")).toHaveCSS("color", "rgb(255, 204, 0)");
  await page.goto("/admin/pages/page-style-lab?scheme=light");
  const light = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(light.locator("main > header")).not.toHaveCSS("color", "rgb(255, 204, 0)");
  void hero;
});

test("CSS-1: View all styles, in the Style actions menu, shows the block's styles for every breakpoint and state as CSS to copy, and edits nothing", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "Hero");
  const type = await section(page, "Typography");
  await type.getByRole("button", { name: "Use a custom value for size" }).click();
  await number(page, type.getByRole("spinbutton", { name: "Size" }), "20");
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("md");
  await number(page, type.getByRole("spinbutton", { name: "Size" }), "30");
  await styles(page).getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Hover" }).click();
  await type.getByRole("radiogroup", { name: "Decoration" }).getByRole("radio", { name: "Underline" }).click();

  await styles(page).getByRole("button", { name: "Style actions" }).click();
  await page.getByRole("menuitem", { name: "View all styles" }).click();
  const dialog = page.getByRole("dialog", { name: "All styles for Hero" });
  const code = dialog.getByLabel("CSS", { exact: true });
  const shown = (await code.textContent())!;
  expect(shown).toMatch(/^\.c-\w+ \{\n {2}font-size: 20px;\n\}\n\n@media \(min-width:768px\) \{\n {2}\.c-\w+ \{\n {4}font-size: 30px;\n {2}\}\n\}\n\n@media \(min-width:768px\) \{\n {2}\.c-\w+:hover \{\n {4}text-decoration-line: underline;\n {2}\}\n\}$/);
  // This site doesn't rewrite its styles, so there is nothing else to show, and nothing here edits.
  await expect(dialog.getByRole("radiogroup", { name: "Show" })).toHaveCount(0);
  await expect(dialog.locator("input, select, textarea, [contenteditable]")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Copy CSS" }).click();
  await expect(page.getByText("Copied the CSS")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(shown);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
});
