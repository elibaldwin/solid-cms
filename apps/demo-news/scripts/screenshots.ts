import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// REVIEW-1: every page type of the newspaper at desktop, tablet and mobile widths, in light and dark, and the
// editor on its busiest pages. The root script turns the manifest into the gallery's index.html.
const dir = process.env.GALLERY_DIR ?? join(process.cwd(), ".gallery");
const APP = "demo-news";
const WIDTHS = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } } as const;
const PAGES = [
  { type: "Front page", path: "/" },
  { type: "Section front", path: "/coast" },
  { type: "Article", path: "/town-hall/dredging-deal-council-harbor-cooperative-split" },
  { type: "Author", path: "/authors/owen-salt" },
  { type: "Tag archive", path: "/tags/harbor" },
  { type: "Search", path: "/search?q=seawall" },
  { type: "Page", path: "/tips" },
  { type: "Not found", path: "/no-such-page" },
];
const shots: { file: string; group: string; title: string; note: string }[] = [];
const fileOf = (title: string, note: string) => `${APP}-${`${title}-${note}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;

test.beforeAll(() => mkdir(dir, { recursive: true }));
test.afterAll(() => writeFile(join(dir, `${APP}.json`), JSON.stringify({ app: "Demo A: The Harbor Ledger", shots }, null, 2)));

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

test("the editor", async ({ browser }) => {
  const context = await browser.newContext({ viewport: WIDTHS.desktop, colorScheme: null, deviceScaleFactor: 1 });
  await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const page = await context.newPage();
  const outline = () => page.getByRole("tree", { name: "Blocks" });
  await page.goto("/admin/pages/page-home");
  await expect(outline().getByRole("treeitem").first()).toBeVisible();
  await editorShot(page, "The front page");
  await outline().getByRole("treeitem", { name: "Section promo Fragment", exact: true }).nth(1).click();
  await editorShot(page, "A section promo, a fragment placed six times");
  await page.goto("/admin/pages/article-town-hall-dredging-deal-council-harbor-cooperative-split");
  await expect(outline().getByRole("treeitem").first()).toBeVisible();
  await editorShot(page, "An article, its fields on the Page tab");
  await page.goto("/admin/pages/page-home?region=header");
  await expect(page.getByRole("region", { name: "Site header, on every page" })).toBeVisible();
  await editorShot(page, "The site header, selected on the front page");
  // M37: a page's own text edited where it shows, what is scheduled, and a discard that asks first.
  await page.goto("/admin/pages/article-town-hall-dredging-deal-council-harbor-cooperative-split");
  await page.frameLocator("iframe.cms-canvas-frame").locator("main h1").click();
  await editorShot(page, "A story's headline, being edited on the canvas");
  await page.goto("/admin/scheduled");
  await expect(page.getByRole("heading", { name: "Scheduled" })).toBeVisible();
  await editorShot(page, "The Scheduled screen, with its actions");
  await page.goto("/admin/pages/article-news-sound-road-overnight-resurfacing");
  await expect(outline().getByRole("treeitem").first()).toBeVisible();
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: /^Discard draft/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await editorShot(page, "Discarding a scheduled story's draft: what goes, and when");
  await page.keyboard.press("Escape");
  await page.goto("/admin");
  await editorShot(page, "The page list");
  await context.close();
});
