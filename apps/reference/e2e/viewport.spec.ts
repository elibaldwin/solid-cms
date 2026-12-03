import type { Frame, Page } from "@playwright/test";
import { expect, openEditor, outlineRow, test } from "@cms/e2e";

// These tests store preferences (the preview's color scheme, saved sizes), which are kept per user.
// They use an account of their own and run one after another, so no other suite sees their choices.
test.describe.configure({ mode: "serial" });
// No color-scheme emulation: under it Chromium ignores `color-scheme` on the frame, which is what VIEW-6 relies on.
test.use({ colorScheme: null, viewport: { width: 1440, height: 900 } });
test.beforeEach(async ({ context }) => {
  await context.request.post("/admin/login", { form: { username: "designer", password: "designer" } });
});

const preview = (page: Page) => page.locator('iframe[title="Preview"]');
const widthBox = (page: Page) => page.getByRole("spinbutton", { name: "Preview width" });
const heightBox = (page: Page) => page.getByRole("spinbutton", { name: "Preview height" });
/** Which of the site's media queries match inside the preview. */
const media = (frame: Frame) =>
  frame.evaluate(() => ({ md: matchMedia("(min-width: 768px)").matches, lg: matchMedia("(min-width: 1024px)").matches, dark: matchMedia("(prefers-color-scheme: dark)").matches }));
const SURFACE = { light: "rgb(243, 240, 232)", dark: "rgb(28, 25, 23)" };

test("VIEW-1 and VIEW-3: device presets come from the site's breakpoints, and the host's own sizes are listed with them", async ({ page }) => {
  const frame = await openEditor(page, "page-home");
  const device = page.getByRole("radiogroup", { name: "Device" });
  await expect(device.getByRole("radio")).toHaveCount(3);
  // The editor opens on Desktop, drawn to fit.
  await expect(device.getByRole("radio", { name: /Desktop/ })).toBeChecked();
  await expect(preview(page)).toHaveCSS("width", "1440px");
  expect(await media(frame)).toMatchObject({ md: true, lg: true });

  await device.getByRole("radio", { name: /Tablet/ }).click();
  await expect(preview(page)).toHaveCSS("width", "768px");
  await expect(preview(page)).toHaveCSS("height", "1024px");
  expect(await media(frame)).toMatchObject({ md: true, lg: false });
  await device.getByRole("radio", { name: /Mobile/ }).click();
  await expect(preview(page)).toHaveCSS("width", "390px");
  await expect(preview(page)).toHaveCSS("height", "844px");
  expect(await media(frame)).toMatchObject({ md: false, lg: false });
  // The page's own rule for that width applies: the hero's padding is the base one, not the md override.
  await expect(frame.locator("main > header")).toHaveCSS("padding-top", "24px");

  // A size declared in cms.config.ts.
  await page.getByRole("button", { name: /^Preview size/ }).click();
  const sizes = page.getByRole("menu", { name: "Preview sizes" });
  await expect(sizes.getByRole("menuitemcheckbox")).toHaveText([/Desktop.*1440 × auto/, /Tablet.*768 × 1024/, /Mobile.*390 × 844/, /Small phone.*360 × 740/]);
  await sizes.getByRole("menuitemcheckbox", { name: /Small phone/ }).click();
  await expect(preview(page)).toHaveCSS("width", "360px");
  await expect(preview(page)).toHaveCSS("height", "740px");
  await expect(device.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Preview size: Small phone, 360 × 740/ })).toBeVisible();
});

test("VIEW-2, VIEW-5, BP-1, BP-2 and BP-4: the canvas resizes by typing and by dragging, with a ruler that snaps; media queries follow, and the breakpoint edited is chosen and said in words", async ({ page }) => {
  const frame = await openEditor(page, "page-home");
  const hero = frame.locator("main > header");
  await outlineRow(page, "Hero").click();
  await page.getByRole("tab", { name: "Style" }).click();
  const panel = page.getByRole("region", { name: "Styles" });
  const breakpoint = panel.getByLabel("Breakpoint", { exact: true });
  // BP-1: editing starts at the base, whatever the canvas's width.
  await expect(preview(page)).toHaveCSS("width", "1440px");
  await expect(breakpoint).toHaveValue("");
  await expect(page.getByRole("group", { name: "Preview size" })).toContainText("lg · 1024px and up");

  // Typing a width.
  await widthBox(page).fill("900");
  await widthBox(page).press("Enter");
  await expect(preview(page)).toHaveCSS("width", "900px");
  expect(await media(frame)).toMatchObject({ md: true, lg: false });
  await expect(hero).toHaveCSS("padding-top", "32px");
  await expect(breakpoint).toHaveValue("");
  await expect(page.getByRole("group", { name: "Preview size" })).toContainText("md · 768px and up");
  await widthBox(page).fill("500");
  await widthBox(page).press("Enter");
  await expect(hero).toHaveCSS("padding-top", "24px");
  await expect(breakpoint).toHaveValue("");
  await expect(page.getByRole("group", { name: "Preview size" })).toContainText("Base · every width");

  // BP-2: a breakpoint wider than the canvas widens it to show it; the base and a narrower one resize nothing.
  await breakpoint.selectOption("lg");
  await expect(preview(page)).toHaveCSS("width", "1024px");
  await expect(widthBox(page)).toHaveValue("1024");
  await expect(page.getByRole("button", { name: "Resize to lg, 1024px" })).toHaveAttribute("data-edited", "");
  await breakpoint.selectOption("");
  await expect(preview(page)).toHaveCSS("width", "1024px");
  await breakpoint.selectOption("md");
  await expect(preview(page)).toHaveCSS("width", "1024px");
  await expect(panel).toContainText("Applies from 768px up.");
  // Narrowed under the chosen breakpoint, editing returns to the base and says so.
  await widthBox(page).fill("700");
  await widthBox(page).press("Enter");
  await expect(breakpoint).toHaveValue("");
  await expect(panel.getByRole("status")).toHaveText("Back to Base: the preview is narrower than md.");
  await expect(panel).toContainText("Applies at every width.");
  await breakpoint.selectOption("md");
  await expect(panel.getByRole("status")).toHaveCount(0);
  await breakpoint.selectOption("");
  await widthBox(page).fill("390");
  await widthBox(page).press("Enter");

  // Dragging the right edge. The frame is centered, so it grows by twice the pointer's travel.
  const handle = page.getByRole("separator", { name: "Resize preview width" });
  const drag = async (by: number) => {
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + by, box.y + 200, { steps: 6 });
    await page.mouse.up();
  };
  await drag(100);
  await expect(preview(page)).toHaveCSS("width", "590px");
  // Within a few pixels of a breakpoint it snaps onto it: 590 + 2 × 86 is 762, and md is at 768.
  await drag(86);
  await expect(preview(page)).toHaveCSS("width", "768px");
  await expect(page.getByRole("group", { name: "Preview size" })).toContainText("md · 768px and up");
  expect(await media(frame)).toMatchObject({ md: true, lg: false });
  await handle.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(preview(page)).toHaveCSS("width", "758px");
  await expect(page.getByRole("group", { name: "Preview size" })).toContainText("Base · every width");

  // The ruler marks each breakpoint that fits, and a mark sizes the preview to it.
  await widthBox(page).fill("1100");
  await widthBox(page).press("Enter");
  await expect(page.getByRole("button", { name: /^Resize to / })).toHaveText(["md", "lg"]);
  await page.getByRole("button", { name: "Resize to md, 768px" }).click();
  await expect(preview(page)).toHaveCSS("width", "768px");
  await expect(page.getByRole("button", { name: /^Resize to / })).toHaveText(["md"]);

  // Height: typed, dragged, and back to filling the canvas.
  await heightBox(page).fill("600");
  await heightBox(page).press("Enter");
  await expect(preview(page)).toHaveCSS("height", "600px");
  const bottom = page.getByRole("separator", { name: "Resize preview height" });
  const edge = (await bottom.boundingBox())!;
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2 + 40, { steps: 4 });
  await page.mouse.up();
  await expect(preview(page)).toHaveCSS("height", "640px");
  await bottom.dblclick();
  await expect(heightBox(page)).toHaveValue("");
});

test("VIEW-4: zoom scales how the preview is drawn, not its width", async ({ page }) => {
  const frame = await openEditor(page, "page-home");
  const zoom = page.getByRole("combobox", { name: "Zoom" });
  const drawn = async () => Math.round((await preview(page).boundingBox())!.width);
  // Fit: a 1440px desktop viewport on a 1440px screen with both panels open.
  await expect(zoom).toHaveValue("fit");
  expect(await drawn()).toBeLessThan(900);
  await expect(preview(page)).toHaveCSS("width", "1440px");
  expect(await media(frame)).toMatchObject({ lg: true });

  await zoom.selectOption("0.5");
  expect(await drawn()).toBe(720);
  await expect(preview(page)).toHaveCSS("width", "1440px");
  expect(await frame.evaluate(() => innerWidth)).toBe(1440);
  await zoom.selectOption("1.25");
  expect(await drawn()).toBe(1800);
  expect(await media(frame)).toMatchObject({ lg: true });

  // Controls drawn over the canvas follow the zoom: the block toolbar sits at the block's corner.
  await zoom.selectOption("0.75");
  await frame.locator("main > header").click();
  const toolbar = page.getByRole("toolbar", { name: "Block actions" });
  await expect(toolbar).toBeVisible();
  await expect
    .poll(async () => {
      const block = (await frame.locator("main > header").boundingBox())!;
      const bar = (await toolbar.boundingBox())!;
      return Math.abs(bar.x + bar.width - (block.x + block.width));
    })
    .toBeLessThan(8);

  // Fit never enlarges a small viewport.
  await page.getByRole("radiogroup", { name: "Device" }).getByRole("radio", { name: /Mobile/ }).click();
  await zoom.selectOption("fit");
  expect(await drawn()).toBeLessThanOrEqual(390);
});

test("VIEW-6: the preview's color scheme switches the rendered site only, in the media query and on the host's attribute, and is kept per user", async ({ page, browser }) => {
  const frame = await openEditor(page, "page-home");
  const hero = frame.locator("main > header");
  const scheme = page.getByRole("radiogroup", { name: "Preview color scheme" });
  const editorColors = () =>
    page.evaluate(() => [getComputedStyle(document.querySelector(".cms-topbar")!).backgroundColor, document.documentElement.getAttribute("data-cms-theme"), getComputedStyle(document.body).color]);
  const before = await editorColors();

  await scheme.getByRole("radio", { name: "Preview in light" }).click();
  await expect(hero).toHaveCSS("background-color", SURFACE.light);
  expect(await media(frame)).toMatchObject({ dark: false });
  await expect(frame.locator("html")).toHaveAttribute("data-theme", "light");

  await scheme.getByRole("radio", { name: "Preview in dark" }).click();
  await expect(hero).toHaveCSS("background-color", SURFACE.dark);
  // The standard mechanism: color-scheme on the frame drives prefers-color-scheme inside it.
  await expect.poll(() => media(frame).then((matches) => matches.dark)).toBe(true);
  // And the fallback the host declared: its own attribute on the preview's root.
  await expect(frame.locator("html")).toHaveAttribute("data-theme", "dark");
  // The editor itself hasn't changed.
  expect(await editorColors()).toEqual(before);

  // The choice is stored for the user: another session opens in it.
  const context = await browser.newContext({ colorScheme: null });
  await context.request.post("/admin/login", { form: { username: "designer", password: "designer" } });
  const other = await context.newPage();
  const otherFrame = await openEditor(other, "page-home");
  await expect(other.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio", { name: "Preview in dark" })).toBeChecked();
  await expect(otherFrame.locator("main > header")).toHaveCSS("background-color", SURFACE.dark);

  // A draft link opens in the scheme being previewed (VIEW-9).
  const [tab] = await Promise.all([other.context().waitForEvent("page"), other.getByRole("button", { name: "View draft" }).click()]);
  await tab.waitForURL(/preview=.*&scheme=dark/);
  await expect(tab.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(tab.locator("main > header")).toHaveCSS("background-color", SURFACE.dark);
  await context.close();

  await scheme.getByRole("radio", { name: "Preview in the system's color scheme" }).click();
  await expect(scheme.getByRole("radio", { name: "Preview in the system's color scheme" })).toBeChecked();
});

test("VIEW-9 and VIEW-3: the view is kept in the URL, and a size can be saved as the user's own preset", async ({ page }) => {
  await openEditor(page, "page-home");
  await widthBox(page).fill("1100");
  await widthBox(page).press("Enter");
  await heightBox(page).fill("700");
  await heightBox(page).press("Enter");
  await page.getByRole("combobox", { name: "Zoom" }).selectOption("0.75");
  await page.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio", { name: "Preview in dark" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/page-home\?w=1100&h=700&zoom=75&scheme=dark$/);

  // Opening that link reproduces the view.
  const frame = await openEditor(page, "page-about?w=820&h=600&zoom=50&scheme=light");
  await expect(preview(page)).toHaveCSS("width", "820px");
  await expect(preview(page)).toHaveCSS("height", "600px");
  await expect(page.getByRole("combobox", { name: "Zoom" })).toHaveValue("0.5");
  await expect(page.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio", { name: "Preview in light" })).toBeChecked();
  expect(await media(frame)).toMatchObject({ md: true, lg: false, dark: false });

  // Saving the current size as a preset of one's own.
  await page.getByRole("button", { name: /^Preview size: custom/ }).click();
  await page.getByRole("menuitem", { name: "Save this size…" }).click();
  const dialog = page.getByRole("dialog", { name: "Save this size" });
  await dialog.getByLabel("Name").fill("Reading tablet");
  // The preset is kept on the server: the next session must not start before it has been written.
  const stored = page.waitForResponse((response) => response.url().includes("/admin/api/") && (response.request().postData() ?? "").includes("Reading tablet"));
  await dialog.getByRole("button", { name: "Save size" }).click();
  await expect(page.getByRole("button", { name: /^Preview size: Reading tablet, 820 × 600/ })).toBeVisible();
  expect((await stored).ok()).toBe(true);

  // It is still there in a new session of the same user, and can be removed.
  await openEditor(page, "page-about");
  await page.getByRole("button", { name: /^Preview size/ }).click();
  await page.getByRole("menuitemcheckbox", { name: /Reading tablet/ }).click();
  await expect(preview(page)).toHaveCSS("width", "820px");
  await page.getByRole("button", { name: /^Preview size/ }).click();
  await page.getByRole("menuitem", { name: "Remove “Reading tablet”" }).click();
  await page.getByRole("button", { name: /^Preview size/ }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: /Reading tablet/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio", { name: "Preview in the system's color scheme" }).click();
});

test("SMALL-15: in a window narrower than 900px both panels start closed, each opens over the preview and closes again; a wide window keeps its panels", async ({ page }) => {
  await openEditor(page, "page-home");
  // A closed panel is inert, out of the accessibility tree.
  const structure = page.locator('.cms-panel[data-side="left"]');
  const properties = page.locator('.cms-panel[data-side="right"]');
  await expect(structure).not.toHaveAttribute("data-collapsed");
  await page.setViewportSize({ width: 820, height: 800 });
  await page.reload();
  await expect(structure).toHaveAttribute("data-collapsed");
  await expect(properties).toHaveAttribute("data-collapsed");
  const canvas = page.locator(".cms-canvas");
  const wide = (await canvas.boundingBox())!.width;
  expect(wide).toBeGreaterThan(780);

  // Opened, it lies over the preview, which keeps its width.
  await page.getByRole("button", { name: "Show structure" }).click();
  await expect(structure).not.toHaveAttribute("data-collapsed");
  await expect(structure).toHaveClass(/cms-panel-over/);
  expect((await canvas.boundingBox())!.width).toBe(wide);
  // Escape in it closes it; so does its button.
  await outlineRow(page, "Hero").focus();
  await page.keyboard.press("Escape");
  await expect(structure).toHaveAttribute("data-collapsed");
  await page.getByRole("button", { name: "Show properties" }).click();
  await expect(properties).toHaveClass(/cms-panel-over/);
  await page.getByRole("button", { name: "Hide properties" }).click();
  await expect(properties).toHaveAttribute("data-collapsed");

  // Wide again, the panels are as they were.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(structure).not.toHaveAttribute("data-collapsed");
  await expect(properties).not.toHaveAttribute("data-collapsed");
  await expect(structure).not.toHaveClass(/cms-panel-over/);
});
