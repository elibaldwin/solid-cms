import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// FILL-2: on every form and details page the back link, the heading, the status and the actions are one head that stays
// while what is below scrolls under it. Each page is the test's own, named for its run.
const WIDTHS = [1024, 1280, 1440];
const HEIGHT = 420;
const run = Date.now().toString(36);
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: { ok?: boolean; id?: string } }).value;
};

// What the test made, deleted when it ends: another spec's list of products mustn't find them.
const made: string[] = [];

async function forms(request: APIRequestContext) {
  const product = await call(request, "createEntry", "product", { name: `Head lamp ${run}`, slug: `head-lamp-${run}`, price: 64 });
  // Published, then changed: every action shows, Review changes too, so the buttons wrap among themselves.
  const changed = { name: `Head torch ${run}`, slug: `head-torch-${run}`, price: 30 };
  const published = await call(request, "createEntry", "product", changed);
  expect((await call(request, "publishEntry", published.id, changed)).ok).toBe(true);
  expect((await call(request, "saveDraft", published.id, { ...changed, price: 31 })).ok).toBe(true);
  const asset = await call(request, "createEntry", "asset", { url: "/demo/mug.svg", filename: `head-${run}.svg`, mime: "image/svg+xml" });
  const landing = await call(request, "createPage", "landingPage", { title: `Head page ${run}`, path: `/head-${run}` });
  made.push(product.id!, published.id!, asset.id!, landing.id!);
  return [
    { name: "an entry's form", url: `/admin/content/product/${product.id}` },
    { name: "a published entry's form with changes", url: `/admin/content/product/${published.id}` },
    { name: "a new entry", url: "/admin/content/product/new" },
    { name: "an asset's details", url: `/admin/assets/${asset.id}` },
    { name: "About this page", url: `/admin/content/landingPage/${landing.id}` },
  ];
}

/** What is wrong with the head once the page is scrolled to its end. */
async function head(page: Page, where: string): Promise<string[]> {
  const main = page.locator("main.cms-main");
  const found: string[] = [];
  const room = await main.evaluate((element) => ({ scroll: element.scrollHeight, client: element.clientHeight }));
  if (room.scroll <= room.client) return [`${where}: too short to scroll (${room.scroll} in ${room.client})`];
  await main.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect.poll(() => main.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  const top = (await main.boundingBox())!.y;
  const headBox = (await page.locator(".cms-page-head").boundingBox())!;
  if (Math.abs(headBox.y - top) > 1) found.push(`${where}: the head moved (${headBox.y} against ${top})`);
  const parts = [
    ["back link", page.locator(".cms-page-head .cms-back")],
    ["heading", page.locator(".cms-page-head").getByRole("heading", { level: 1 })],
    ...((await page.locator(".cms-page-head .cms-form-status").count()) > 0 ? [["status", page.locator(".cms-page-head .cms-form-status")] as const] : []),
  ] as const;
  for (const [label, locator] of parts) {
    const box = await locator.boundingBox();
    if (!box || box.y < headBox.y - 1 || box.y + box.height > headBox.y + headBox.height + 1) found.push(`${where}: the ${label} isn't in the head`);
  }
  const actions = page.locator(".cms-page-head").locator("button:visible, a.cms-button:visible");
  const boxes = await actions.evaluateAll((elements) => elements.map((element) => ({ top: Math.round(element.getBoundingClientRect().top), main: element.getAttribute("data-variant") === "primary" })));
  if (boxes.length === 0) found.push(`${where}: no actions`);
  for (const box of boxes) if (box.top < headBox.y - 1 || box.top > headBox.y + headBox.height) found.push(`${where}: an action isn't in the head`);
  // As BAR-1: the main action never sits alone on a row of its own below the first.
  const rows = [...new Set(boxes.map((box) => box.top))].sort((a, b) => a - b);
  const mainRow = boxes.find((box) => box.main)?.top;
  if (rows.length > 1 && mainRow !== undefined && mainRow !== rows[0] && boxes.filter((box) => box.top === mainRow).length === 1) found.push(`${where}: the main action is alone on a second row`);
  // What is below has gone under the head.
  const below = await page.locator(".cms-page > :not(.cms-page-head)").first().boundingBox();
  if (!below || below.y >= headBox.y + headBox.height) found.push(`${where}: nothing scrolled under the head`);
  return found;
}

test("FILL-2: on a form and a details page the back link, heading, status and actions stay while the rest scrolls under them", async ({ page }) => {
  test.setTimeout(90_000);
  try {
    const list = await forms(page.request);
    const found: string[] = [];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: HEIGHT });
      for (const form of list) {
        await page.goto(form.url);
        await expect(page.locator(".cms-page-head").getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.locator(".cms-skeleton")).toHaveCount(0);
        found.push(...(await head(page, `${form.name} at ${width}`)));
      }
    }
    expect(found).toEqual([]);
  } finally {
    for (const id of made.splice(0)) await call(page.request, "deleteEntry", id);
  }
});
