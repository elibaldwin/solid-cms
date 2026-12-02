import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// REVIEW-1: every editor screen, light at 1440 and 1280 wide, and dark for a representative subset.
// Each picture is listed in a manifest that the root script turns into the gallery's index.html.
const dir = process.env.GALLERY_DIR ?? join(process.cwd(), ".gallery");
const APP = "reference";
const SIZES = { 1440: { width: 1440, height: 900 }, 1280: { width: 1280, height: 800 } } as const;
interface Shot {
  file: string;
  group: string;
  title: string;
  note: string;
}
const shots: Shot[] = [];

async function shot(page: Page, group: string, title: string, options: { width?: 1440 | 1280; theme?: "light" | "dark"; fullPage?: boolean } = {}): Promise<void> {
  const width = options.width ?? 1440;
  const theme = options.theme ?? "light";
  await page.setViewportSize(SIZES[width]);
  await page.mouse.move(0, 0);
  // Two frames, so the canvas toolbar has caught up with the new layout.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const file = `${APP}-${`${group}-${title}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${theme}-${width}.png`;
  await page.screenshot({ path: join(dir, file), fullPage: options.fullPage ?? false });
  shots.push({ file, group, title, note: `${theme}, ${width}px` });
}

async function setTheme(page: Page, theme: "Light" | "Dark"): Promise<void> {
  await page.goto("/admin");
  await page.getByRole("button", { name: /admin/ }).click();
  await page.getByRole("menuitemcheckbox", { name: theme }).click();
  await expect(page.locator("html")).toHaveAttribute("data-cms-theme", theme.toLowerCase());
}

async function openEditor(page: Page, id: string) {
  await page.goto(`/admin/pages/${id}`);
  await expect(page.getByRole("tree", { name: "Blocks" }).getByRole("treeitem").first()).toBeVisible();
  return page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
}
const row = (page: Page, name: string) => page.getByRole("tree", { name: "Blocks" }).getByRole("treeitem", { name, exact: true });

/** A picture of the properties panel alone, tall enough to show its sections. */
async function panelShot(page: Page, group: string, title: string, theme: "light" | "dark" = "light"): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 1400 });
  await page.mouse.move(0, 0);
  const file = `${APP}-${`${group}-${title}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${theme}.png`;
  await page.getByRole("complementary", { name: "Properties" }).screenshot({ path: join(dir, file) });
  shots.push({ file, group, title, note: `${theme}, the style panel` });
}

/** The style panel with every section open, then its states: inherited values, a state, the pickers. */
async function styleEditor(page: Page): Promise<void> {
  const styles = page.getByRole("region", { name: "Styles" });
  const sections = ["Layout", "Size", "Spacing", "Position", "Typography", "Background", "Border", "Effects", "Visibility", "Custom CSS"];
  const show = async (open: string[]) => {
    for (const name of sections) {
      const trigger = styles.getByRole("button", { name: new RegExp(`^${name}`) });
      if (((await trigger.getAttribute("aria-expanded")) === "true") !== open.includes(name)) await trigger.click();
    }
  };
  await styles.getByLabel("Breakpoint", { exact: true }).selectOption("");
  await show(["Layout", "Size", "Spacing"]);
  await styles.getByRole("radiogroup", { name: "Display" }).getByRole("radio", { name: "Flex" }).click();
  await panelShot(page, "Style editor", "Layout, Size and Spacing");
  await show(["Position", "Typography"]);
  await styles.getByRole("combobox", { name: "Position", exact: true }).selectOption("relative");
  await panelShot(page, "Style editor", "Position and Typography");
  await show(["Background", "Border", "Effects"]);
  await styles.getByRole("button", { name: "Add shadow" }).click();
  await panelShot(page, "Style editor", "Background, Border and Effects");
  await show(["Visibility", "Custom CSS"]);
  await styles.getByRole("combobox", { name: "Add a CSS property" }).fill("cursor");
  await page.keyboard.press("Enter");
  await panelShot(page, "Style editor", "Visibility and Custom CSS");

  // A wider breakpoint: what the base set is shown as inherited, with where it comes from.
  await show(["Layout", "Spacing", "Background"]);
  await styles.getByLabel("Breakpoint", { exact: true }).selectOption("lg");
  await panelShot(page, "Style editor", "Inherited values at a wider breakpoint");
  await styles.getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Hover" }).click();
  await panelShot(page, "Style editor", "The hover state");
  await styles.getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Default" }).click();

  await styles.getByRole("button", { name: /^Padding top/ }).click();
  await shot(page, "Style editor", "Editing one side of the box model");
  await page.keyboard.press("Escape");
  await styles.getByRole("region", { name: /^Background/ }).getByRole("combobox", { name: "Color" }).click();
  await shot(page, "Style editor", "Color tokens, with both scheme values");
  await page.keyboard.press("Escape");
  await styles.getByRole("region", { name: /^Background/ }).getByRole("button", { name: "Use a custom value for color" }).click();
  await styles.getByRole("region", { name: /^Background/ }).getByRole("button", { name: /^Color:/ }).click();
  await shot(page, "Style editor", "A custom color");
  await page.keyboard.press("Escape");
  await page.getByRole("radiogroup", { name: "Device" }).getByRole("radio", { name: /Desktop/ }).click();
}

test.beforeAll(() => mkdir(dir, { recursive: true }));
test.afterAll(() => writeFile(join(dir, `${APP}.json`), JSON.stringify({ app: "Reference app: the editor", shots }, null, 2)));

test("sign-in", async ({ page }) => {
  await page.goto("/admin/login");
  await shot(page, "Sign-in", "Sign-in");
  await page.goto("/admin/login?failed=1");
  await shot(page, "Sign-in", "Wrong password");
});

test.describe("signed in", () => {
  test.beforeEach(async ({ context }) => {
    await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  });

  for (const theme of ["Light", "Dark"] as const) {
    const key = theme.toLowerCase() as "light" | "dark";
    const widths = theme === "Light" ? ([1440, 1280] as const) : ([1440] as const);

    test(`lists and forms, ${key}`, async ({ page }) => {
      await setTheme(page, theme);
      await expect(page.getByRole("row", { name: /About/ })).toBeVisible();
      for (const width of widths) await shot(page, "Lists and forms", "Page list", { width, theme: key });
      if (theme === "Light") {
        await page.getByRole("button", { name: /admin/ }).click();
        await shot(page, "Lists and forms", "Account menu", { theme: key });
        await page.keyboard.press("Escape");
      }

      if (theme === "Light") {
        await page.getByRole("button", { name: "New page" }).click();
        await page.getByRole("dialog", { name: "New page" }).getByLabel("Title", { exact: true }).fill("Spring sale");
        await page.getByRole("dialog", { name: "New page" }).getByRole("radio", { name: /Campaign/ }).check();
        await shot(page, "Lists and forms", "New page, from a template", { theme: key });
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Actions for Shop" }).click();
        await shot(page, "Lists and forms", "Page actions", { theme: key });
        await page.getByRole("menuitem", { name: "Delete…" }).click();
        await expect(page.getByRole("dialog").getByRole("list", { name: "Referenced by" })).toBeVisible();
        await shot(page, "Lists and forms", "Deleting a page that is linked to", { theme: key });
        await page.keyboard.press("Escape");
      }

      await page.goto("/admin/content/product");
      await expect(page.locator("tbody tr")).toHaveCount(10);
      for (const width of widths) await shot(page, "Lists and forms", "Content list", { width, theme: key });
      await page.getByRole("searchbox").fill("nothing like this");
      await expect(page.locator("tbody")).toContainText("No entries.");
      await shot(page, "Lists and forms", "Content list, no results", { theme: key });

      await page.goto("/admin/content/menu/menu-main");
      await expect(page.getByLabel("Name", { exact: true })).toHaveValue("main");
      await shot(page, "Lists and forms", "A menu: a nested list with handles to reorder it", { theme: key, fullPage: true });

      await page.goto("/admin/content/product/prod-tote");
      await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Tote");
      for (const width of widths) await shot(page, "Lists and forms", "Entry form", { width, theme: key, fullPage: true });
      if (theme === "Light") {
        await page.getByLabel("Name", { exact: true }).fill("");
        await page.getByRole("group", { name: "Category" }).getByRole("button", { name: "Change…" }).click();
        await shot(page, "Lists and forms", "Entry form, validation and reference search", { theme: key, fullPage: true });
        await page.goto("/admin/content/product/new");
        await expect(page.getByRole("heading", { name: "New product" })).toBeVisible();
        await shot(page, "Lists and forms", "New entry", { theme: key, fullPage: true });
      }
    });

    test(`assets, ${key}`, async ({ page }) => {
      await setTheme(page, theme);
      await page.goto("/admin/assets");
      const library = page.getByRole("list", { name: "Assets" });
      await expect(library.getByRole("button", { name: "Open harbor.jpg" }).locator("img")).toHaveJSProperty("complete", true);
      for (const width of widths) await shot(page, "Assets", "Library", { width, theme: key });
      if (theme === "Light") {
        await page.getByRole("searchbox", { name: "Search assets" }).fill("nothing like this");
        await expect(library).toContainText("Nothing matches.");
        await shot(page, "Assets", "Library, no results", { theme: key });
      }

      await page.goto("/admin/assets/asset-harbor");
      await expect(page.locator(".cms-focal img")).toHaveJSProperty("complete", true);
      for (const width of widths) await shot(page, "Assets", "One asset, with its focal point", { width, theme: key, fullPage: true });

      await page.goto("/admin/content/product/prod-mug");
      await page.getByRole("group", { name: "Image" }).getByRole("button", { name: "Change…" }).click();
      const dialog = page.getByRole("dialog", { name: "Choose an asset" });
      await expect(dialog.getByRole("button", { name: "Choose harbor.jpg" }).locator("img")).toHaveJSProperty("complete", true);
      await shot(page, "Assets", "Choosing an asset for a field", { theme: key });
    });

    test(`page editor, ${key}`, async ({ page }) => {
      await setTheme(page, theme);
      const frame = await openEditor(page, "page-home");
      for (const width of widths) await shot(page, "Page editor", "Page selected", { width, theme: key });

      await frame.locator("main > header").first().click();
      await expect(page.getByRole("toolbar", { name: "Block actions" })).toBeVisible();
      for (const width of widths) await shot(page, "Page editor", "Block selected, Content tab", { width, theme: key });

      await page.getByRole("tab", { name: "Style" }).click();
      await shot(page, "Page editor", "Style tab", { theme: key });
      if (theme === "Light") await styleEditor(page);
      else await panelShot(page, "Style editor", "The panel in the dark theme", "dark");
      await page.getByRole("tab", { name: "Insert" }).click();
      await shot(page, "Page editor", "Insert tab", { theme: key });
      if (theme === "Dark") return;

      await page.getByRole("searchbox", { name: "Search blocks" }).fill("pro");
      await shot(page, "Page editor", "Insert tab, searching");
      await page.getByRole("tab", { name: "Outline" }).click();
      await frame.locator("main > header").first().click({ button: "right" });
      await expect(page.getByRole("menu", { name: "Block actions" })).toBeVisible();
      await shot(page, "Page editor", "Context menu on the canvas");
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "More actions" }).click();
      await shot(page, "Page editor", "Page actions menu");
      await page.keyboard.press("Escape");

      const device = page.getByRole("radiogroup", { name: "Device" });
      for (const name of ["Tablet", "Mobile", "Desktop"]) {
        await device.getByRole("radio", { name: new RegExp(name) }).click();
        await shot(page, "Viewport", `${name} preset`);
      }
      await page.getByRole("button", { name: /^Preview size/ }).click();
      await shot(page, "Viewport", "Preview sizes menu");
      await page.getByRole("menuitemcheckbox", { name: /Small phone/ }).click();
      await shot(page, "Viewport", "A size declared by the host");
      await page.getByRole("spinbutton", { name: "Preview width" }).fill("900");
      await page.getByRole("spinbutton", { name: "Preview width" }).press("Enter");
      await page.getByRole("spinbutton", { name: "Preview height" }).fill("");
      await page.getByRole("spinbutton", { name: "Preview height" }).press("Enter");
      await shot(page, "Viewport", "A custom width, with the ruler");
      await page.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio", { name: "Preview in dark" }).click();
      await shot(page, "Viewport", "Preview in dark, editor in light");
      await page.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio", { name: "Preview in the system's color scheme" }).click();
      await device.getByRole("radio", { name: /Desktop/ }).click();

      await page.getByRole("tab", { name: "Content" }).click();
      await page.getByLabel("Title", { exact: true }).fill("");
      await page.getByRole("button", { name: "Save draft" }).click();
      await expect(page.getByRole("status")).toHaveText("Not saved");
      await shot(page, "Page editor", "A draft that can't be saved");

      await page.getByRole("button", { name: "Hide structure" }).click();
      await page.getByRole("button", { name: "Hide properties" }).click();
      await shot(page, "Page editor", "Panels collapsed");
      await page.getByRole("button", { name: "Show structure" }).click();
      await page.getByRole("button", { name: "Show properties" }).click();

      await openEditor(page, "page-tabs");
      await row(page, "Tabs").click();
      await shot(page, "Page editor", "A block with slots");
    });

    test(`fragments, ${key}`, async ({ page }) => {
      await setTheme(page, theme);
      await openEditor(page, "page-fragment-lab");
      await row(page, "Lab note Fragment").click();
      for (const width of widths) await shot(page, "Fragments", "An instance selected, with its parameters", { width, theme: key });
      await page.getByRole("tab", { name: "Insert" }).click();
      await shot(page, "Fragments", "Insert tab, with the fragments that fit here", { theme: key });
      await page.getByRole("tab", { name: "Outline" }).click();
      if (theme === "Light") {
        const texts = page.getByRole("tree", { name: "Blocks" }).getByRole("treeitem", { name: "Rich text", exact: true });
        await texts.nth(0).click();
        await texts.nth(1).click({ modifiers: ["Shift"] });
        await texts.nth(1).click({ button: "right" });
        await shot(page, "Fragments", "Two sibling blocks selected, and their menu");
        await page.getByRole("menuitem", { name: /Create fragment/ }).click();
        await page.getByRole("dialog").getByLabel("Name").fill("Two lines");
        await shot(page, "Fragments", "Create fragment");
        await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
      }
      await row(page, "Lab note Fragment").click();
      await page.getByRole("button", { name: "Edit fragment", exact: true }).click();
      await expect(page.getByRole("note").filter({ hasText: "Editing fragment, used on" })).toBeVisible();
      await page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!.getByRole("link", { name: "Read on" }).click();
      for (const width of widths) await shot(page, "Fragments", "Editing a fragment in place", { width, theme: key });
      await page.getByRole("tab", { name: "Fragment", exact: true }).click();
      await shot(page, "Fragments", "The fragment's own tab, its name and parameters", { theme: key });
      await page.goto("/admin/fragments/frag-promo");
      await expect(page.getByRole("tree", { name: "Blocks" }).getByRole("treeitem").first()).toBeVisible();
      await expect(page.getByRole("note").filter({ hasText: "Editing fragment, used on" })).toBeVisible();
      await shot(page, "Fragments", "A fragment by itself", { theme: key });
      await page.getByRole("tab", { name: "Fragment", exact: true }).click();
      await expect(page.getByRole("group", { name: "Add a style parameter" })).toBeVisible();
      await panelShot(page, "Fragments", "Its parameters, and a style to offer", key);
      await page.goto("/admin/content/fragment");
      await expect(page.getByRole("row", { name: /Lab note/ })).toBeVisible();
      await shot(page, "Fragments", "The list of fragments", { theme: key });
    });

    test(`content kinds, ${key}`, async ({ page }) => {
      await setTheme(page, theme);
      await page.goto("/admin");
      await page.getByRole("button", { name: "New page" }).click();
      const dialog = page.getByRole("dialog", { name: "New page" });
      await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
      await dialog.getByLabel("Title", { exact: true }).fill(`Content kinds ${key}`);
      await dialog.getByLabel("Address", { exact: true }).fill(`/content-kinds-${key}`);
      await dialog.getByRole("button", { name: "Create page" }).click();
      await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
      await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
      const origin = new URL(page.url()).origin;
      const panel = page.getByRole("complementary", { name: "Properties" });
      const add = async (name: string) => {
        await page.getByRole("tab", { name: "Insert" }).click();
        await page.getByRole("region", { name: "Add block" }).getByRole("button", { name: `Add ${name}`, exact: true }).click();
      };
      // An image from an address, a color of its own, and several kinds (MEDIA-1, FIELD-1, FIELD-3).
      await add("Figure");
      await panel.getByRole("radiogroup", { name: "Image source" }).getByRole("radio", { name: "From a URL" }).click();
      await panel.getByLabel("Address", { exact: true }).fill(`${origin}/demo/mug.svg`);
      await panel.getByLabel("Width", { exact: true }).fill("120");
      await panel.getByLabel("Height", { exact: true }).fill("90");
      await panel.getByLabel("Caption", { exact: true }).fill("A mug, from another site");
      await panel.getByLabel("Rule color", { exact: true }).selectOption({ label: "Custom color…" });
      await panel.getByLabel("CSS color", { exact: true }).fill("#205060");
      await panel.getByRole("group", { name: "Kind" }).getByRole("checkbox", { name: "Photo" }).check();
      await panelShot(page, "Content kinds", "An image from an address, and a color of its own", key);
      // A file (MEDIA-4).
      await add("Download");
      await panel.getByRole("radiogroup", { name: "File source" }).getByRole("radio", { name: "From a URL" }).click();
      await panel.getByLabel("Address", { exact: true }).fill(`${origin}/data/rainfall.csv`);
      await panelShot(page, "Content kinds", "A file from an address", key);
      // Raw HTML, inert in the editor (FIELD-4).
      await add("Raw HTML");
      await panel.getByLabel("HTML", { exact: true }).fill('<iframe src="https://maps.example.org/embed?q=harbor"></iframe>');
      await shot(page, "Content kinds", "Raw HTML, shown as its source", { theme: key });
      // A table, and the highlight themes (RT-4, RT-5).
      await add("Rich text");
      const body = panel.getByRole("textbox", { name: "Body" });
      await body.click();
      await panel.getByRole("toolbar", { name: "Body formatting" }).getByRole("button", { name: "Insert table", exact: true }).click();
      for (const [index, value] of ["Month", "Rain", "Sun", "January", "81 mm", "52 h", "February", "60 mm", "77 h"].entries()) {
        if (index > 0) await page.keyboard.press("Tab");
        await page.keyboard.type(value);
      }
      await panel.getByRole("toolbar", { name: "Body formatting" }).getByRole("button", { name: "Highlight", exact: true }).click();
      await expect(page.getByRole("menu", { name: "Highlight" })).toBeVisible();
      await panelShot(page, "Content kinds", "A table, with highlight themes in the menu", key);
      await page.keyboard.press("Escape");
      await shot(page, "Content kinds", "A table in the preview", { theme: key });
    });

    test(`polish, ${key}`, async ({ page }) => {
      await setTheme(page, theme);
      await openEditor(page, "page-style-lab");
      // ⌘K, and ? for the shortcuts.
      await page.keyboard.press("ControlOrMeta+k");
      const palette = page.getByRole("dialog", { name: "Commands" });
      await palette.getByRole("combobox", { name: "Search commands" }).fill("pre");
      await shot(page, "Polish", "Command palette", { theme: key });
      await page.keyboard.press("Escape");
      await expect(palette).toBeHidden();
      await row(page, "Button").click();
      await page.keyboard.press("?");
      await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
      await shot(page, "Polish", "Keyboard shortcuts", { theme: key });
      await page.keyboard.press("Escape");
      // A component's variants come first on the Style tab; element and anchor are under HTML.
      await page.getByRole("tab", { name: "Style" }).click();
      await expect(page.getByRole("radiogroup", { name: "Variant" })).toBeVisible();
      await panelShot(page, "Polish", "A button's variants, above free styling", key);
      await row(page, "Section").click();
      await page.getByRole("tab", { name: "Content" }).click();
      const html = page.getByRole("complementary", { name: "Properties" }).getByRole("group", { name: "HTML" });
      await html.getByLabel("Anchor", { exact: true }).fill("boxes");
      await panelShot(page, "Polish", "Element and anchor, under HTML", key);
      await page.getByRole("tab", { name: "Page" }).click();
      await panelShot(page, "Polish", "Search-engine fields and the search preview", key);
      // A value for the dark scheme, set as a state (VIEW-7).
      await row(page, "Hero").click();
      await page.getByRole("tab", { name: "Style" }).click();
      await page.getByRole("region", { name: "Styles" }).getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Dark" }).click();
      await panelShot(page, "Polish", "Styles for the dark scheme", key);
      await page.getByRole("region", { name: "Styles" }).getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Default" }).click();
      // Scheduling from the page menu.
      await page.getByRole("button", { name: "More actions" }).click();
      await page.getByRole("menuitem", { name: "Schedule…" }).click();
      const scheduling = page.getByRole("dialog", { name: "Schedule" });
      await scheduling.getByLabel("When").fill(theme === "Light" ? "2030-03-20T09:00" : "2030-06-21T09:00");
      await scheduling.getByRole("button", { name: "Schedule", exact: true }).click();
      await expect(scheduling.getByRole("list", { name: "Scheduled" }).getByRole("listitem").first()).toBeVisible();
      await shot(page, "Polish", "Scheduling a change", { theme: key });
      await scheduling.getByRole("button", { name: "Done" }).click();
      await page.goto("/admin/scheduled");
      await expect(page.locator("tbody tr").first()).toBeVisible();
      for (const width of widths) await shot(page, "Polish", "Everything scheduled", { width, theme: key });
      // Lists: several entries at once, and the columns menu.
      await page.goto("/admin/content/product");
      await page.getByRole("checkbox", { name: "Select every entry shown" }).check();
      await expect(page.getByRole("toolbar", { name: "Selected entries" })).toBeVisible();
      for (const width of widths) await shot(page, "Polish", "Several entries selected", { width, theme: key });
      await page.getByRole("checkbox", { name: "Select every entry shown" }).uncheck();
      await page.getByRole("button", { name: "Columns" }).click();
      await shot(page, "Polish", "Choosing a list's columns", { theme: key });
      await page.keyboard.press("Escape");
      // A form in groups, and its history drawer.
      await page.goto("/admin/content/product/new");
      await expect(page.getByRole("group", { name: "Selling" })).toBeVisible();
      for (const width of widths) await shot(page, "Polish", "A form with its fields in groups", { width, theme: key, fullPage: true });
      await page.goto("/admin/content/category");
      await page.locator("tbody tr").first().getByRole("link").first().click();
      await page.getByRole("button", { name: "History" }).click();
      await expect(page.getByRole("dialog", { name: "Version history" })).toBeVisible();
      await shot(page, "Polish", "Version history, in a drawer", { theme: key });
      await page.keyboard.press("Escape");
      // LOCK-1, LOCK-2: an author's handle, set when they were made, and their count of posts, the site's, read as fixed.
      await page.goto("/admin/content/author/author-ada");
      await expect(page.locator(".cms-fixed").first()).toBeVisible();
      await shot(page, "Polish", "Fields set once and fields the site fills in", { theme: key });
      // ROUTE-5: /archive and /authors/<handle> are pages only in code. The site draws them; no editor screen lists them.
      await page.goto("/archive");
      await expect(page.getByRole("heading", { level: 1, name: "Archive" })).toBeVisible();
      await shot(page, "Polish", "A page that is only code", { theme: key });
      shots[shots.length - 1]!.note += ", /archive: drawn from its queries, with no entry and no place in the editor";
    });

    test(`design system, ${key}`, async ({ page }) => {
      await setTheme(page, theme);
      await page.goto("/admin/_ui");
      await expect(page.getByRole("heading", { name: "@cms/ui" })).toBeVisible();
      await page.setViewportSize(SIZES[1440]);
      for (const group of ["buttons", "inputs", "choices", "color", "overlays", "structure", "feedback", "tokens"]) {
        const file = `${APP}-design-system-${group}-${key}-1440.png`;
        await page.locator(`#gallery-${group}`).screenshot({ path: join(dir, file) });
        shots.push({ file, group: "Design system (@cms/ui)", title: group.charAt(0).toUpperCase() + group.slice(1), note: `${key}, component gallery` });
      }
      if (theme === "Dark") return;
      await page.getByRole("button", { name: "Open menu" }).click();
      await shot(page, "Design system (@cms/ui)", "Menu open");
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Open dialog" }).click();
      await shot(page, "Design system (@cms/ui)", "Dialog open");
      await page.keyboard.press("Escape");
      await page.getByRole("combobox", { name: "Color token" }).click();
      await shot(page, "Design system (@cms/ui)", "Combobox open");
    });
  }

  test("leave the theme light", async ({ page }) => {
    await setTheme(page, "Light");
  });
});
