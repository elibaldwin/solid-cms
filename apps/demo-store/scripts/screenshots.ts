import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// REVIEW-1: every page type of the newspaper at desktop, tablet and mobile widths, in light and dark, and the
// editor on its busiest pages. The root script turns the manifest into the gallery's index.html.
const dir = process.env.GALLERY_DIR ?? join(process.cwd(), ".gallery");
const APP = "demo-store";
const WIDTHS = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } } as const;
const PAGES = [
  { type: "Home page", path: "/" },
  { type: "Collection", path: "/collections/outerwear" },
  { type: "Collection, filtered and sorted", path: "/collections/outerwear?activity=hiking&sort=lightest" },
  { type: "Product", path: "/products/larchfold-2-tent" },
  { type: "Journal story", path: "/journal/holloway-tinworks" },
  { type: "Campaign", path: "/campaigns/autumn-on-the-ridge" },
  { type: "Checkout, empty", path: "/checkout" },
  { type: "Not found", path: "/no-such-page" },
];
const shots: { file: string; group: string; title: string; note: string }[] = [];
const fileOf = (title: string, note: string) => `${APP}-${`${title}-${note}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;

test.beforeAll(() => mkdir(dir, { recursive: true }));
test.afterAll(() => writeFile(join(dir, `${APP}.json`), JSON.stringify({ app: "Demo B: Fernhill Supply", shots }, null, 2)));

for (const scheme of ["light", "dark"] as const) {
  test(`the site, ${scheme}`, async ({ browser }) => {
    for (const [size, viewport] of Object.entries(WIDTHS)) {
      const context = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: 1 });
      const page = await context.newPage();
      for (const { type, path } of PAGES) {
        await page.goto(path, { waitUntil: "networkidle" });
        const note = `${scheme}, ${size} (${viewport.width}px)`;
        const file = fileOf(type, note);
        // The top of the page, as far down as two screens: enough to judge the layout without a very long picture.
        const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), viewport.height * 2);
        await page.screenshot({ path: join(dir, file), clip: { x: 0, y: 0, width: viewport.width, height }, fullPage: true });
        shots.push({ file, group: "Pages", title: type, note });
      }
      await context.close();
    }
  });
}

async function editorShot(page: Page, title: string) {
  await page.mouse.move(0, 0);
  const file = fileOf(`editor ${title}`, "light 1440");
  await page.screenshot({ path: join(dir, file) });
  shots.push({ file, group: "In the editor", title, note: "light, 1440px" });
}

test("the basket and the editor", async ({ browser }) => {
  const context = await browser.newContext({ viewport: WIDTHS.desktop, colorScheme: null, deviceScaleFactor: 1 });
  const shopper = await context.newPage();
  await shopper.goto("/products/larchfold-2-tent", { waitUntil: "networkidle" });
  await shopper.getByRole("button", { name: /^Color Clay/ }).click();
  await shopper.getByRole("button", { name: /^Add to basket/ }).click();
  await editorShot(shopper, "The basket open over a product page");
  await shopper.goto("/checkout", { waitUntil: "networkidle" });
  await editorShot(shopper, "Checkout with a basket");
  await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const page = await context.newPage();
  const outline = () => page.getByRole("tree", { name: "Blocks" });
  await page.goto("/admin/pages/page-home");
  await expect(outline().getByRole("treeitem").first()).toBeVisible();
  await editorShot(page, "The home page");
  await page.goto("/admin/pages/page-autumn");
  await expect(outline().getByRole("treeitem").first()).toBeVisible();
  await outline().getByRole("treeitem", { name: "Feature band Fragment", exact: true }).click();
  await editorShot(page, "A campaign, with the feature band fragment selected");
  await page.goto("/admin/pages/story-holloway-tinworks");
  await expect(outline().getByRole("treeitem").first()).toBeVisible();
  await editorShot(page, "A journal story");
  await page.goto("/admin/pages/page-home");
  await expect(outline().getByRole("treeitem").first()).toBeVisible();
  await page.getByRole("tab", { name: "Insert" }).click();
  await page.getByRole("button", { name: "Add Product spotlight" }).click();
  const picker = page.getByRole("complementary", { name: "Properties" }).getByRole("group", { name: "Product" });
  await picker.getByRole("button", { name: "Choose from the catalog…" }).click();
  await picker.getByRole("searchbox", { name: "Search the catalog" }).fill("tent");
  await expect(picker.getByRole("option").first()).toContainText("$");
  await editorShot(page, "Picking a product from the commerce platform");
  await context.close();
});
