import type { Page } from "@playwright/test";
import { canonical, outline, outlineRow, showOutline } from "../../reference/e2e/editor";
import { expect, test } from "../../reference/e2e/fixtures";

// DEMO-FOOD-8: the restaurant's editor story. A dish is added to a menu and another marked sold out; a "Valentine's
// prix fixe" page is built from a template, rearranged, laid out for tablets, given a hover state, checked in the
// dark preview and published; and the published page matches what the editor previewed, in both schemes.
test.use({ colorScheme: null });
const styles = (page: Page) => page.getByRole("region", { name: "Styles" });
async function section(page: Page, name: string) {
  const trigger = styles(page).getByRole("button", { name: new RegExp(`^${name}`) });
  if ((await trigger.getAttribute("aria-expanded")) === "false") await trigger.click();
  return styles(page).getByRole("region", { name: new RegExp(`^${name}`) });
}

test("DEMO-FOOD-8: a dish and a sold-out mark on a menu, and a Valentine's page from a template, styled and published", async ({ page, browser }) => {
  test.setTimeout(150_000);

  // 1. A new dish with dietary tags and a photo, added to a section of a menu; another dish marked sold out.
  await page.goto("/admin/content/dish");
  await page.getByRole("link", { name: "New dish" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Beet tartare");
  await page.getByLabel("Description", { exact: true }).fill("Roasted beets, horseradish, rye crumbs, dill");
  await page.getByLabel("Price in dollars", { exact: true }).fill("16");
  await page.getByRole("button", { name: "Add to dietary" }).click();
  await page.getByLabel("Dietary 1", { exact: true }).selectOption("vegan");
  await page.getByRole("button", { name: "Add to dietary" }).click();
  await page.getByLabel("Dietary 2", { exact: true }).selectOption("dairy-free");
  await page.getByRole("group", { name: "Photo" }).getByRole("button", { name: "Choose…" }).click();
  const assets = page.getByRole("dialog", { name: "Choose an asset" });
  await assets.getByRole("searchbox").fill("salad");
  await assets.getByRole("button", { name: /^Choose salad\.jpg/ }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name: "Edit dish" })).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Published");

  await page.goto("/admin/content/menuSection/section-wharf-dinner-small-plates");
  const dishes = page.getByRole("group", { name: "Dishes" });
  await dishes.getByRole("button", { name: "Add…" }).click();
  await dishes.getByRole("searchbox").fill("Beet tartare");
  await dishes.getByRole("option", { name: /Beet tartare/ }).click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Published");

  await page.goto("/admin/content/dish");
  await page.getByRole("searchbox").fill("Charred carrots");
  await page.getByRole("link", { name: "Charred carrots" }).click();
  await page.getByRole("checkbox", { name: "Sold out" }).check();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Published");

  // The published menu has both, and the vegan filter finds the new dish.
  await page.goto("/menus/wharf-dinner?diet=vegan", { waitUntil: "networkidle" });
  const tartare = page.locator(".salt-dish", { hasText: "Beet tartare" });
  await expect(tartare).toContainText("Roasted beets, horseradish, rye crumbs, dill");
  await expect(tartare.locator("abbr")).toHaveText(["VG", "DF"]);
  await expect(tartare.locator("img")).toHaveAttribute("alt", /.+/);
  await expect(page.locator(".salt-dish", { hasText: "Charred carrots" })).toContainText("Sold out");

  // 2. A page from the "Prix fixe" template.
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landing");
  await dialog.getByRole("radio", { name: /Prix fixe/ }).check();
  await dialog.getByLabel("Title", { exact: true }).fill("Valentine's prix fixe");
  await dialog.getByLabel("Address", { exact: true }).fill("/valentines");
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  // The preview frame is attached a moment after the editor opens.
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  await expect(frame().getByRole("heading", { name: "The menu" })).toBeVisible();

  // 3. Rearranged: the menu goes above the introduction.
  await showOutline(page);
  const first = () => frame().locator("main > *").first().evaluate((element) => element.textContent ?? "");
  expect(await first()).toContain("A night's set menu");
  await outline(page).getByRole("treeitem", { name: "Box", exact: true }).click();
  const toolbar = page.getByRole("toolbar", { name: "Block actions" });
  await toolbar.getByRole("button", { name: "Move up" }).click();
  await expect.poll(() => frame().locator("main > *").first().evaluate((element) => element.textContent?.includes("The menu"))).toBe(true);

  // 4. At the tablet breakpoint and up, the courses sit in two columns; on a phone, one under another.
  await page.getByRole("tab", { name: "Style" }).click();
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("md");
  const layout = await section(page, "Layout");
  await layout.getByRole("radiogroup", { name: "Display" }).getByRole("radio", { name: "Grid" }).click();
  await layout.getByRole("spinbutton", { name: "Columns" }).fill("2");
  await layout.getByRole("spinbutton", { name: "Columns" }).press("Enter");
  await expect.poll(() => frame().locator("#cms-styles").textContent()).toMatch(/@media \(min-width: ?720px\)\{[^}]*\{display:grid;grid-template-columns:repeat\(2, minmax\(0, 1fr\)\)/);

  // 5. A hover state on the button: coral, from the tokens.
  await outlineRow(page, "Button").click();
  await styles(page).getByLabel("Breakpoint", { exact: true }).selectOption("");
  await styles(page).getByRole("radiogroup", { name: "State" }).getByRole("radio", { name: "Hover" }).click();
  const background = await section(page, "Background");
  await background.getByRole("combobox", { name: "Color" }).click();
  await page.getByRole("listbox", { name: "Color" }).getByRole("option", { name: /^coral/ }).click();
  await expect.poll(() => frame().locator("#cms-styles").textContent()).toMatch(/:hover\{background-color:var\(--color-coral\)\}/);

  // 6. The dark preview: the page takes the dark tokens.
  await page.getByRole("radiogroup", { name: "Preview color scheme" }).getByRole("radio", { name: "Preview in dark" }).click();
  await expect.poll(() => frame().evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(true);
  await expect.poll(() => frame().evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe("rgb(16, 22, 20)");

  // 7. Published.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const editorCss = await frame().locator("#cms-styles").textContent();

  // 8. RENDER-8: the published page is what the editor previewed, in both schemes.
  for (const scheme of ["light", "dark"] as const) {
    const visitor = await browser.newContext({ colorScheme: scheme });
    const live = await visitor.newPage();
    await live.goto("/valentines", { waitUntil: "networkidle" });
    const published = { dom: await live.locator("main").evaluate(canonical), css: await live.locator("#cms-styles").textContent(), background: await live.evaluate(() => getComputedStyle(document.documentElement).backgroundColor) };
    await visitor.close();
    expect(published.css).toBe(editorCss);
    await page.goto(`/admin/pages/${id}?scheme=${scheme}`);
    await expect.poll(() => frame()?.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(scheme === "dark");
    await expect.poll(() => frame().locator("main").evaluate(canonical)).toBe(published.dom);
    expect(await frame().evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe(published.background);
    expect(published.background).toBe(scheme === "dark" ? "rgb(16, 22, 20)" : "rgb(250, 247, 241)");
  }
});
