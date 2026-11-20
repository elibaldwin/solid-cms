import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// REVIEW-1: every page type of the restaurants at desktop, tablet and mobile widths, in light and dark, and the
// editor on its busiest pages. The root script turns the manifest into the gallery's index.html.
const dir = process.env.GALLERY_DIR ?? join(process.cwd(), ".gallery");
const APP = "demo-restaurant";
const WIDTHS = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } } as const;
const PAGES = [
  { type: "Home page", path: "/" },
  { type: "Location", path: "/locations/wharf" },
  { type: "Menu", path: "/menus/wharf-dinner" },
  { type: "Menu, filtered to vegan", path: "/menus/mill-dinner?diet=vegan" },
  { type: "Event", path: "/events/winter-oyster-night" },
  { type: "Events", path: "/events" },
  { type: "Our story", path: "/our-story" },
  { type: "Book a table", path: "/reserve" },
  { type: "Private dining", path: "/private-dining" },
  { type: "Press", path: "/press" },
  { type: "Not found", path: "/no-such-page" },
];
const shots: { file: string; group: string; title: string; note: string }[] = [];
const fileOf = (title: string, note: string) => `${APP}-${`${title}-${note}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;

test.beforeAll(() => mkdir(dir, { recursive: true }));
test.afterAll(() => writeFile(join(dir, `${APP}.json`), JSON.stringify({ app: "Demo C: Saltgrass Kitchen", shots }, null, 2)));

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

test("booking, a lightbox, and the editor", async ({ browser }) => {
  const context = await browser.newContext({ viewport: WIDTHS.desktop, colorScheme: null, deviceScaleFactor: 1 });
  const guest = await context.newPage();
  await guest.goto("/reserve", { waitUntil: "networkidle" });
  await guest.getByRole("radio", { name: /Saltgrass Wharf/ }).check();
  await guest.getByRole("link", { name: "Choose a time" }).click();
  await guest.getByRole("group", { name: "Day" }).getByRole("button").nth(1).click();
  await guest.getByRole("group", { name: /^Time on / }).locator("button:not([disabled])").first().click();
  await editorShot(guest, "Booking: choosing a time");
  await guest.getByRole("link", { name: "Your details" }).click();
  await editorShot(guest, "Booking: your details");
  await guest.goto("/locations/mill", { waitUntil: "networkidle" });
  await guest.getByRole("button", { name: /^Open photo 1/ }).click();
  await editorShot(guest, "The lightbox on a location page");
  await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const page = await context.newPage();
  const outline = () => page.getByRole("tree", { name: "Blocks" });
  for (const [id, title] of [["page-home", "The home page, laid out from Columns, Stacks and Boxes"], ["page-story", "Our story"], ["location-point", "A location"], ["menu-point-all-day", "A menu"], ["page-reserve-time", "A reservation step"]] as const) {
    await page.goto(`/admin/pages/${id}`);
    await expect(outline().getByRole("treeitem").first()).toBeVisible();
    await editorShot(page, title);
  }
  await page.goto("/admin/pages/page-home");
  await expect(outline().getByRole("treeitem").first()).toBeVisible();
  await outline().getByRole("treeitem", { name: "Seasonal promo Fragment", exact: true }).click();
  await editorShot(page, "The seasonal promo fragment's parameters");
  await page.goto("/admin/content/dish");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await editorShot(page, "Dishes");
  await page.goto("/admin/content/dish/dish-wharf-dinner-fried-squid");
  await expect(page.getByRole("heading", { name: "Edit dish" })).toBeVisible();
  await editorShot(page, "A dish");
  await page.goto("/admin/content/submission");
  await editorShot(page, "Form submissions");
  await context.close();
});
