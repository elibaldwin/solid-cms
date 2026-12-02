import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import { expect, openEditor, outline, outlineRow, showInsert, test } from "@cms/e2e";
import { expectTidy } from "./tidy";

// These tests switch the signed-in user's theme, which is stored per user. They use the editor account and run one
// after another, so the admin account the other suites use always sees the default (light) theme.
test.describe.configure({ mode: "serial" });


const signInAsEditor = (context: BrowserContext) => context.request.post("/admin/login", { form: { username: "editor", password: "editor" } });

/**
 * A11Y-2: runs `check` with every element in the gallery in a forced state: all hovered at once, or every focusable
 * one focused as from the keyboard. Chrome's DevTools protocol forces the pseudo-class, so the page's own CSS draws it.
 */
/** Once the page's transitions and finite animations are over: colors and rings are measured as they end up. */
const settled = (page: Page) =>
  page.evaluate(async () => {
    await new Promise((frame) => requestAnimationFrame(frame));
    const finite = document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
    await Promise.all(finite.map((animation) => animation.finished.catch(() => undefined)));
  });

async function forcing<T>(page: Page, state: "hover" | "focus-visible", check: () => Promise<T>): Promise<T> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  const selector = state === "hover" ? ".cms-gallery *" : ".cms-gallery :is(a[href], button, input, select, textarea, [tabindex])";
  const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector });
  const force = (forcedPseudoClasses: string[]) => Promise.all(nodeIds.map((nodeId) => cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses })));
  await force([state]);
  try {
    await settled(page);
    return await check();
  } finally {
    await force([]);
    await cdp.detach();
  }
}

/** Text below WCAG AA against what is behind it: 4.5:1, or 3:1 for large text (axe's color-contrast rule). */
async function lowContrast(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).include(".cms-gallery").withRules(["color-contrast"]).analyze();
  return violations.flatMap((violation) => violation.nodes.map((node) => `${node.target.join(" ")}: ${node.any[0]?.message ?? violation.id}`));
}

/** Focus rings fainter than 3:1 against what they are drawn on (WCAG's non-text contrast). */
function faintRings(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = color;
      paint.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255] as const;
    };
    const luminance = ([r, g, b]: readonly number[]) => {
      const [lr, lg, lb] = [r!, g!, b!].map((value) => (value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * lr! + 0.7152 * lg! + 0.0722 * lb!;
    };
    // The color behind an element: its ancestors' backgrounds, laid over each other down to the first solid one.
    const behind = (element: Element) => {
      const layers: (readonly [number, number, number, number])[] = [];
      for (let at: Element | null = element.parentElement; at; at = at.parentElement) {
        const layer = rgba(getComputedStyle(at).backgroundColor);
        if (layer[3] > 0) layers.push(layer);
        if (layer[3] >= 1) break;
      }
      return layers.reverse().reduce<number[]>((under, [r, g, b, a]) => [r * a + under[0]! * (1 - a), g * a + under[1]! * (1 - a), b * a + under[2]! * (1 - a)], [255, 255, 255]);
    };
    const found: string[] = [];
    for (const element of document.querySelectorAll(".cms-gallery :is(a[href], button, input, select, textarea, [tabindex]), .cms-gallery .cms-checkbox-box")) {
      const style = getComputedStyle(element);
      if (style.outlineStyle === "none" || parseFloat(style.outlineWidth) === 0 || parseFloat(style.opacity) === 0 || element.getClientRects().length === 0) continue;
      const [ring, back] = [luminance(rgba(style.outlineColor)), luminance(behind(element))];
      const ratio = (Math.max(ring, back) + 0.05) / (Math.min(ring, back) + 0.05);
      if (ratio < 3) found.push(`${element.localName}.${[...element.classList].join(".")} "${(element.getAttribute("aria-label") ?? element.textContent ?? "").trim().slice(0, 30)}": ring ${ratio.toFixed(2)}:1`);
    }
    return found;
  });
}

async function chooseTheme(page: Page, theme: "Light" | "Dark" | "Match system"): Promise<void> {
  await page.goto("/admin");
  await page.getByRole("button", { name: /editor/ }).click();
  await page.getByRole("menuitemcheckbox", { name: theme }).click();
  await expect(page.locator("html")).toHaveAttribute("data-cms-theme", theme === "Dark" ? "dark" : "light");
}

/**
 * UI-3: no serious or critical accessibility violation. The site inside the preview frame is not the editor's to answer for.
 * Each screen checked is also checked for the layout fault ED-1 looks for.
 */
async function expectAccessible(page: Page, what: string): Promise<void> {
  await settled(page);
  await expectTidy(page, what);
  const { violations } = await new AxeBuilder({ page }).exclude("iframe").analyze();
  const bad = violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
  // Soft, so one run reports every screen that has a problem.
  expect.soft(
    bad.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).slice(0, 3).join(" | ")}`),
    `${what} has accessibility violations`,
  ).toEqual([]);
}

test.describe("REVIEW-3 and REVIEW-4: @cms/ui components, in the gallery", () => {
  test.beforeEach(async ({ page, context }) => {
    await signInAsEditor(context);
    await chooseTheme(page, "Light");
    await page.goto("/admin/_ui");
    await expect(page.getByRole("heading", { name: "@cms/ui" })).toBeVisible();
  });

  test("UI-3: choice controls work from the keyboard", async ({ page }) => {
    const align = page.getByRole("radiogroup", { name: "Text align" });
    await align.getByRole("radio", { name: "Left" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(align.getByRole("radio", { name: "Center" })).toBeChecked();
    await expect(align.getByRole("radio", { name: "Center" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(align.getByRole("radio", { name: "Right" })).toBeChecked();
    // A disabled segment is skipped.
    const display = page.getByRole("radiogroup", { name: "Display" });
    await display.getByRole("radio", { name: "Grid" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(display.getByRole("radio", { name: "Block" })).toBeFocused();

    const checkbox = page.getByRole("checkbox", { name: "Show price" });
    await checkbox.focus();
    await page.keyboard.press("Space");
    await expect(checkbox).not.toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Some selected" })).toHaveJSProperty("indeterminate", true);

    const toggle = page.getByRole("switch", { name: "Visible on mobile" });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-checked", "false");

    const slider = page.getByRole("slider", { name: "Opacity", exact: true }).first();
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await expect(slider).toHaveValue("41");
  });

  test("UI-3: text, number and combobox inputs work from the keyboard, and say when they are invalid", async ({ page }) => {
    const width = page.getByRole("spinbutton", { name: "Width" });
    await expect(width).toHaveValue("320");
    await width.focus();
    await page.keyboard.press("ArrowUp");
    await expect(width).toHaveValue("321");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(width).toHaveValue("311");
    await width.fill("12");
    await page.keyboard.press("Enter");
    await expect(width).toHaveValue("12");
    await expect(width).toHaveAttribute("aria-valuetext", "12px");
    await page.getByLabel("Width unit").selectOption("rem");
    await expect(width).toHaveAttribute("aria-valuetext", "12rem");
    // Dragging the leading label scrubs the value.
    const handle = (await page.locator(".cms-number-scrub").first().boundingBox())!;
    await page.mouse.move(handle.x + 2, handle.y + 5);
    await page.mouse.down();
    await page.mouse.move(handle.x + 22, handle.y + 5, { steps: 4 });
    await page.mouse.up();
    await expect(width).toHaveValue("32");

    const token = page.getByRole("combobox", { name: "Color token" });
    await token.focus();
    await page.keyboard.press("ArrowDown");
    const options = page.getByRole("listbox", { name: "Color token" }).getByRole("option");
    await expect(options).toHaveCount(4);
    await token.pressSequentially("mut");
    await expect(options).toHaveText([/muted/]);
    await page.keyboard.press("Enter");
    await expect(token).toHaveValue("muted");
    await expect(token).toHaveAttribute("aria-expanded", "false");
    // Escape closes the list and keeps the value.
    await token.pressSequentially("zzz");
    await expect(page.getByText("No matches")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(token).toHaveValue("muted");
    // Free text, where the combobox allows it.
    const family = page.getByRole("combobox", { name: "Font family" });
    await family.fill("Recoleta");
    await page.keyboard.press("Enter");
    await expect(family).toHaveValue("Recoleta");

    const slug = page.getByRole("textbox", { name: "Slug" });
    await expect(slug).toHaveAttribute("aria-invalid", "true");
    await expect(slug).toHaveAccessibleDescription("A page with this path already exists.");
    await expect(page.getByRole("textbox", { name: "Title" })).toHaveAccessibleDescription("Shown in the browser tab.");
  });

  test("UI-3: popover, menu, context menu, dialog, tooltip and toast open, trap or return focus, and close", async ({ page }) => {
    const trigger = page.getByRole("button", { name: "Open popover" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const popover = page.getByRole("dialog", { name: "Page settings" });
    await expect(popover).toBeVisible();
    await expect(popover.getByLabel("Page title")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    const menuButton = page.getByRole("button", { name: "Open menu" });
    await menuButton.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu", { name: "Block actions" });
    await expect(menu.getByRole("menuitem", { name: "Duplicate" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem", { name: "Wrap in Section" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(menu.getByRole("menuitem", { name: "Delete" })).toBeFocused();
    // The disabled item is passed over, and a letter jumps to the item that starts with it.
    await page.keyboard.press("ArrowUp");
    await expect(menu.getByRole("menuitemcheckbox", { name: "Show outlines" })).toBeFocused();
    await page.keyboard.press("w");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("gallery-last")).toHaveText("Wrap");
    await expect(menu).toBeHidden();
    await menuButton.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();

    await page.getByText("Right-click here").click({ button: "right" });
    const context = page.getByRole("menu", { name: "Block actions" }).last();
    await context.getByRole("menuitem", { name: "Delete" }).click();
    await expect(page.getByTestId("gallery-last")).toHaveText("Delete");

    await page.getByRole("button", { name: "Open dialog" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete this page?" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription(/referenced by 3 other entries/);
    // Focus stays inside: tabbing from the last control comes back around.
    for (let presses = 0; presses < 6; presses++) await page.keyboard.press("Tab");
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Open dialog" })).toBeFocused();

    await page.getByRole("button", { name: "Hover or focus me" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("tooltip")).toHaveText(/A tooltip names what an icon does/);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toBeHidden();

    await page.getByRole("button", { name: "With action" }).click();
    const toast = page.getByRole("region", { name: "Notifications" }).locator(".cms-toast");
    await expect(toast).toContainText("Block deleted");
    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(toast).toHaveCount(0);
    await page.getByRole("button", { name: "Error" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Couldn't save" })).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(page.getByRole("region", { name: "Notifications" })).toBeHidden();
  });

  test("UI-3: tabs, sections, the tree and the resizable panel work from the keyboard", async ({ page }) => {
    const tabs = page.getByRole("tablist", { name: "Inspector" });
    await tabs.getByRole("tab", { name: "Content" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.getByRole("tab", { name: "Style" })).toHaveAttribute("aria-selected", "true");
    const panel = page.getByRole("tabpanel", { name: "Style" });
    const layout = panel.getByRole("button", { name: "Layout" });
    await expect(layout).toHaveAttribute("aria-expanded", "true");
    await expect(panel.getByRole("region", { name: "Layout" })).toBeVisible();
    await layout.focus();
    await page.keyboard.press("Enter");
    await expect(layout).toHaveAttribute("aria-expanded", "false");
    await expect(panel.getByRole("region", { name: "Layout" })).toBeHidden();
    await expect(panel.getByRole("img", { name: "Set at this breakpoint" })).toBeVisible();

    const tree = page.getByRole("tree", { name: "Outline" });
    const item = (name: string) => tree.getByRole("treeitem", { name, exact: true });
    await item("Heading").focus();
    await page.keyboard.press("ArrowDown");
    const grid = tree.getByRole("treeitem", { name: /^Grid/ });
    await expect(grid).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(grid).toHaveAttribute("aria-expanded", "false");
    await expect(tree.getByRole("treeitem", { name: "Product card" })).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(tree.getByRole("treeitem", { name: "Product card" }).first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(tree.getByRole("treeitem", { name: "Product card" }).first()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(grid).toBeFocused();
    await page.keyboard.press("Home");
    await expect(item("Hero")).toBeFocused();

    const handle = page.getByRole("separator", { name: "Resize Demo panel" });
    await expect(handle).toHaveAttribute("aria-valuenow", "260");
    await handle.focus();
    await page.keyboard.press("ArrowRight");
    await expect(handle).toHaveAttribute("aria-valuenow", "276");
    await page.keyboard.press("Home");
    await expect(handle).toHaveAttribute("aria-valuenow", "160");
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + 20, { steps: 3 });
    await page.mouse.up();
    await expect(handle).toHaveAttribute("aria-valuenow", "220");
  });

  test("UI-3: the color picker sets a color from its area, sliders, swatches and hex box", async ({ page }) => {
    const picker = page.getByRole("group", { name: "Color" }).first();
    const hex = picker.getByRole("textbox", { name: "Hex color" });
    await expect(hex).toHaveValue("#2f5fe0");
    await picker.getByRole("button", { name: "brand" }).click();
    await expect(hex).toHaveValue("#1f4e5f");
    await hex.fill("#ff0000");
    await hex.press("Enter");
    const area = picker.getByRole("slider", { name: "Saturation and brightness" });
    await expect(area).toHaveAttribute("aria-valuetext", "Saturation 100%, brightness 100%");
    await area.focus();
    await page.keyboard.press("Shift+ArrowLeft");
    await expect(area).toHaveAttribute("aria-valuetext", "Saturation 90%, brightness 100%");
    await expect(hex).toHaveValue("#ff1919");
    await picker.getByRole("slider", { name: "Hue" }).fill("120");
    await expect(hex).toHaveValue("#19ff19");
    await picker.getByRole("slider", { name: "Opacity" }).fill("50");
    await expect(hex).toHaveValue("#19ff1980");
    // Something that isn't a color is not accepted.
    await hex.fill("nonsense");
    await hex.press("Enter");
    await expect(hex).toHaveValue("#19ff1980");
  });

  for (const theme of ["Light", "Dark"] as const) {
    test(`A11Y-2: hovered and focused, every component's text keeps AA contrast and its focus ring shows, in the ${theme.toLowerCase()} theme`, async ({ page }) => {
      await page.getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: theme }).click();
      await expect(page.locator("html")).toHaveAttribute("data-cms-theme", theme.toLowerCase());
      await page.mouse.move(0, 0);
      expect.soft(await forcing(page, "hover", () => lowContrast(page)), "hovered").toEqual([]);
      expect.soft(await forcing(page, "focus-visible", () => lowContrast(page)), "focused").toEqual([]);
      expect.soft(await forcing(page, "focus-visible", () => faintRings(page)), "focus rings").toEqual([]);
    });

    test(`UI-3 and REVIEW-2: the gallery is accessible, in the ${theme.toLowerCase()} theme`, async ({ page }) => {
      await page.getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: theme }).click();
      await expect(page.locator("html")).toHaveAttribute("data-cms-theme", theme.toLowerCase());
      await expectAccessible(page, `The ${theme} gallery`);
    });
  }
});

test.describe("the editor's screens", () => {
  test.beforeEach(async ({ context }) => {
    await signInAsEditor(context);
  });

  for (const theme of ["Light", "Dark"] as const) {
    test(`UI-3, EDIT-13 and ED-1: every editor screen is accessible, its tables' rows on one line, with a clean console, in the ${theme.toLowerCase()} theme`, async ({ page }) => {
      // A dozen screens, each with a full accessibility scan: more than one ordinary test's worth of work.
      test.setTimeout(90_000);
      await chooseTheme(page, theme);
      await expect(page.getByRole("row", { name: /About/ })).toBeVisible();
      await expectAccessible(page, "The page list");

      await page.goto("/admin/content/product");
      await expect(page.locator("tbody tr").first()).toBeVisible();
      await expectAccessible(page, "A content list");

      await page.goto("/admin/content/product/prod-mug");
      await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Mug");
      await expectAccessible(page, "An entry form");
      await page.getByRole("group", { name: "Image" }).getByRole("button", { name: "Change…" }).click();
      await expect(page.getByRole("dialog", { name: "Choose an asset" }).getByRole("button", { name: "Choose A blue mug" })).toBeVisible();
      await expectAccessible(page, "The asset picker");
      await page.keyboard.press("Escape");

      await page.goto("/admin/content/blogPost/post-hello");
      // The rich text editor's code loads the first time a form needs it, which takes a while on a busy dev server.
      await expect(page.getByRole("textbox", { name: "Body" }).locator(".cms-rich-embed").first()).toBeVisible({ timeout: 15_000 });
      await expectAccessible(page, "A form with rich text");
      await page.getByRole("toolbar", { name: "Body formatting" }).getByRole("button", { name: "Link", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Link" })).toBeVisible();
      await expectAccessible(page, "The link dialog");
      await page.keyboard.press("Escape");

      await page.goto("/admin/scheduled");
      await expect(page.getByRole("heading", { name: "Scheduled", level: 1 })).toBeVisible();
      await expectAccessible(page, "The scheduled list");

      await page.goto("/admin/assets");
      await expect(page.getByRole("list", { name: "Assets" }).getByRole("button", { name: "Open harbor.jpg" })).toBeVisible();
      await expectAccessible(page, "The asset library");
      await page.goto("/admin/assets/asset-harbor");
      await expect(page.getByLabel("Alt text", { exact: true })).toHaveValue("A harbor at sunrise");
      await expectAccessible(page, "An asset");

      await openEditor(page, "page-about");
      await expectAccessible(page, "The page editor, with the page selected");
      await outlineRow(page, "Hero").click();
      await expect(page.getByRole("toolbar", { name: "Block actions" })).toBeVisible();
      await expectAccessible(page, "The page editor, with a block selected");
      await page.getByRole("tab", { name: "Style" }).click();
      await expectAccessible(page, "The style tab");
      await showInsert(page);
      await expectAccessible(page, "The insert tab");
      await page.getByRole("button", { name: "More actions" }).click();
      await expectAccessible(page, "The page actions menu");

      // Fragments: an instance with its parameters, and a fragment on a canvas of its own.
      await openEditor(page, "page-fragments");
      await outline(page).getByRole("treeitem", { name: "Product promo Fragment", exact: true }).first().click();
      await expect(page.getByRole("group", { name: "Parameters" })).toBeVisible();
      await expectAccessible(page, "A fragment instance, with its parameters");
      await page.goto("/admin/fragments/frag-badge");
      await outlineRow(page, "Button").click();
      await expect(page.getByRole("button", { name: "Label is a parameter. Show it in the Fragment tab" })).toBeVisible();
      await expectAccessible(page, "A fragment being edited, with a block selected");
      await page.getByRole("tab", { name: "Fragment", exact: true }).click();
      await expect(page.getByRole("region", { name: "Parameters" })).toBeVisible();
      await expectAccessible(page, "A fragment's own tab");
    });
  }

  test("UI-3: the sign-in screen is accessible", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/admin/login?failed=1");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expectAccessible(page, "The sign-in screen");
    await context.close();
  });

  test("UI-2: the host's accent, logo and name brand the editor and its plugins, in both themes; the theme is kept per user", async ({ page, browser }) => {
    const color = (selector: string, property: string) => page.locator(selector).first().evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);
    await chooseTheme(page, "Light");
    await expect(page.getByRole("navigation", { name: "Content" })).toBeVisible();
    await expect(page.locator(".cms-brand-name").first()).toHaveText("Solid Goods");
    await expect(page.locator(".cms-brand-logo").first()).toHaveAttribute("src", "/demo/logo.svg");

    const pluginTitle: string[] = [];
    for (const [theme, accent, text] of [
      ["Light", "rgb(31, 111, 120)", "rgb(255, 255, 255)"],
      ["Dark", "rgb(79, 179, 189)", "rgb(17, 19, 23)"],
    ] as const) {
      await chooseTheme(page, theme);
      const frame = await openEditor(page, "page-about");
      await settled(page);
      // A plugin's panel, built from @cms/ui, follows the same tokens.
      const preview = page.getByRole("region", { name: "Search preview" });
      await expect(preview).toBeVisible();
      expect(await color("html", "--cms-accent")).toBe(theme === "Light" ? "#1f6f78" : "#4fb3bd");
      // Its surface is the theme's raised surface, and its title the theme's accent text.
      expect(await color(".seo-preview", "background-color")).toBe(theme === "Light" ? "rgb(255, 255, 255)" : "rgb(34, 36, 43)");
      pluginTitle.push(await color(".seo-preview-title", "color"));
      // So does a plugin's field input, and the outline drawn over the preview.
      await outlineRow(page, "Hero").click();
      await expect(page.getByRole("radiogroup", { name: "Accent" }).getByRole("radio", { name: "None" })).toBeChecked();
      await expect.poll(() => frame.locator("[data-cms-overlay] > div").first().evaluate((box) => getComputedStyle(box).outlineColor)).toBe(accent);
      // The site in the preview is not themed by the editor.
      expect(await frame.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
      // The editor's own primary button takes the host's accent, with a readable color on it. Publish is disabled
      // with nothing to publish, so it's About's Edit page.
      await page.getByRole("button", { name: "About this page" }).click();
      await expect(page.getByRole("link", { name: "Edit page" })).toBeVisible();
      expect(await color('.cms-button[data-variant="primary"]', "background-color")).toBe(accent);
      expect(await color('.cms-button[data-variant="primary"]', "color")).toBe(text);
    }

    expect(pluginTitle[0]).not.toBe(pluginTitle[1]);

    // The preference belongs to the user, not to this browser: a new session starts in the theme they chose.
    const context = await browser.newContext();
    await signInAsEditor(context);
    const other = await context.newPage();
    await other.goto("/admin");
    await expect(other.locator("html")).toHaveAttribute("data-cms-theme", "dark");
    await context.close();
    await chooseTheme(page, "Light");
  });
});
