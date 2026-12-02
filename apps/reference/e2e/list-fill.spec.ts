import { chromium, type Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// FILL-1: on every list page, in every way it can be shown, the heading, the tools and the pager stay, and only the
// rows or tiles scroll. BAR-3: a table's scrollbar starts under its header row, and nothing pale shows beside it.
// TILE-1: the gallery keeps the previews it has drawn, up to its limit.
const WIDTHS = [1024, 1280, 1440];
const run = Date.now().toString(36);

/** Fragments of the test's own, enough to fill the gallery: the seeded ones are changed by other specs (TEST-7). */
async function ownFragments(page: Page, count = 12): Promise<string> {
  const tag = `Fill tile ${run} ${Math.random().toString(36).slice(2, 7)}`;
  for (let index = 0; index < count; index++) {
    const response = await page.request.post("/admin/api/createEntry", { headers: { "x-cms-editor": "1" }, data: { args: ["fragment", { name: `${tag} ${index}`, blocks: [{ id: "t", type: "Hero", props: { title: `Tile ${index}` } }], params: [] }] } });
    expect(response.ok()).toBe(true);
  }
  return tag;
}
const HEIGHT = 600;

/** Shows the list the way asked for, without keeping the choice: other specs read the same person's preferences. */
async function show(page: Page, url: string, gallery?: string, count = 12) {
  await page.route("**/admin/api/savePreference", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ value: null }) }));
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (gallery) {
    // Only the test's own fragments.
    await page.getByRole("searchbox").fill(gallery);
    await expect(page.getByRole("status").filter({ hasText: new RegExp(`of ${count}$`) })).toBeVisible();
    await page.getByRole("radiogroup", { name: "Show as" }).getByRole("radio", { name: "Gallery" }).click();
  }
  await expect(page.locator(".cms-pager")).toBeVisible();
}

// A list marked few may hold too few rows to overflow here (the seeded fragments, the library's top), so only its
// staying put is checked; the others have more rows than fit.
const lists: { name: string; url: string; gallery?: boolean; few?: boolean }[] = [
  { name: "Pages", url: "/admin" },
  { name: "an entry list", url: "/admin/content/product" },
  { name: "Fragments as a table", url: "/admin/content/fragment", few: true },
  { name: "Fragments as a gallery", url: "/admin/content/fragment", gallery: true },
  { name: "Assets as a grid", url: "/admin/assets", few: true },
  { name: "Assets as a list", url: "/admin/assets?layout=list", few: true },
];

test("FILL-1: no list page scrolls as a whole; its heading, tools and pager stay in view and its rows scroll", async ({ page }) => {
  test.setTimeout(120_000);
  const tag = await ownFragments(page);
  const found: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    for (const list of lists) {
      await show(page, list.url, list.gallery ? tag : undefined);
      const where = `${list.name} at ${width}`;
      // Over tiles the pager counts what is shown, as the asset grid's (PER-1).
      const label = (await page.locator(".cms-pager").last().textContent()) ?? "";
      if (list.gallery && !label.includes("Per page")) found.push(`${where}: the pager doesn't read "Per page"`);
      if (!list.gallery && list.url.includes("fragment") && !label.includes("Rows per page")) found.push(`${where}: the pager doesn't read "Rows per page"`);
      const main = await page.locator("main.cms-main").evaluate((element) => ({ scroll: element.scrollHeight, client: element.clientHeight }));
      if (main.scroll > main.client + 1) found.push(`${where}: the page scrolls (${main.scroll} in ${main.client})`);
      for (const [label, locator] of [
        ["heading", page.getByRole("heading", { level: 1 })],
        ["pager", page.locator(".cms-pager").last()],
      ] as const) {
        const box = await locator.boundingBox();
        if (!box || box.y < 0 || box.y + box.height > HEIGHT + 1) found.push(`${where}: the ${label} is off screen`);
      }
      // What holds more rows than there is room for scrolls inside itself.
      const scroller = page.locator(".cms-table-scroll, .cms-gallery-wrap > .cms-gallery, .cms-asset-scroll").first();
      const inner = await scroller.evaluate((element) => ({ scroll: element.scrollHeight, client: element.clientHeight, overflow: getComputedStyle(element).overflowY }));
      if (inner.overflow !== "auto") found.push(`${where}: the rows don't scroll`);
      if (!list.few && inner.scroll <= inner.client) found.push(`${where}: too few rows to show it (${inner.scroll} in ${inner.client})`);
    }
  }
  expect(found).toEqual([]);
});

test("FILL-1: the assets grid with its folders open and its tools wrapped doesn't scroll the page, and Upload isn't alone on a row", async ({ page }) => {
  const found: string[] = [];
  for (const width of WIDTHS) {
    // Short enough that the grid holds more than fits, so what it holds can't reach past it either.
    await page.setViewportSize({ width, height: 420 });
    await show(page, "/admin/assets");
    const where = `Assets at ${width}`;
    await expect(page.locator(".cms-asset-browser")).toHaveAttribute("data-folders", "");
    const state = await page.evaluate(() => {
      const main = document.querySelector("main.cms-main")!;
      const scroller = document.querySelector(".cms-asset-scroll")!;
      const tools = [...document.querySelectorAll(".cms-asset-main .cms-list-tools :is(button, input:not([type=file]), select)")].filter((element) => (element as HTMLElement).offsetParent);
      const rows: { top: number; names: string[] }[] = [];
      for (const element of tools) {
        const top = element.getBoundingClientRect().top;
        const name = element.getAttribute("aria-label") ?? element.textContent?.trim() ?? "";
        const row = rows.find((each) => Math.abs(each.top - top) < 16);
        if (row) row.names.push(name);
        else rows.push({ top, names: [name] });
      }
      // Something positioned inside the grid but placed from outside it isn't clipped by it, and reaches past the page.
      const escaping = [...scroller.querySelectorAll("*")].filter((element) => getComputedStyle(element).position === "absolute" && !scroller.contains((element as HTMLElement).offsetParent)).length;
      return { page: main.scrollHeight - main.clientHeight, grid: scroller.scrollHeight > scroller.clientHeight, rows: rows.map((row) => row.names), escaping };
    });
    if (state.page > 0) found.push(`${where}: the page scrolls by ${state.page}`);
    if (state.escaping > 0) found.push(`${where}: ${state.escaping} positioned in the grid are placed from outside it`);
    if (!state.grid) found.push(`${where}: the grid holds too little to show it`);
    if (width === 1024 && state.rows.length < 2) found.push(`${where}: the tools don't wrap, so the case isn't shown`);
    if (state.rows.some((row) => row.length === 1 && row[0] === "Upload")) found.push(`${where}: Upload is alone on a row`);
  }
  expect(found).toEqual([]);
});

// KEPT_TILES in FragmentGallery.tsx.
const KEPT = 24;

test("TILE-1: a gallery tile that has drawn shows at once when it scrolls back; the gallery holds at most the limit's previews", async ({ page }) => {
  test.setTimeout(90_000);
  const tag = await ownFragments(page, 30);
  await page.setViewportSize({ width: 1024, height: HEIGHT });
  await show(page, "/admin/content/fragment?size=50", tag, 30);
  const area = page.locator(".cms-gallery-wrap > .cms-gallery");
  const framed = () => page.locator(".cms-gallery-thumb iframe").count();
  // How many thumbs at least partly in the scrolling area haven't drawn.
  const waiting = () =>
    area.evaluate((element) => {
      const room = element.getBoundingClientRect();
      return [...element.querySelectorAll(".cms-gallery-thumb")].filter((thumb) => {
        const box = thumb.getBoundingClientRect();
        return box.bottom > room.top && box.top < room.bottom && !thumb.hasAttribute("data-drawn");
      }).length;
    });
  await expect.poll(waiting, { timeout: 30_000 }).toBe(0);
  // Down the whole list, a half screen at a time: never more previews than the limit.
  for (let index = 0; index < 20; index++) {
    await area.evaluate((element) => element.scrollBy(0, element.clientHeight / 2));
    await expect.poll(waiting, { timeout: 30_000 }).toBe(0);
    expect(await framed()).toBeLessThanOrEqual(KEPT);
  }
  expect(await framed()).toBe(KEPT);
  // The first tiles, seen longest ago, have let theirs go.
  await expect(page.locator(".cms-gallery-thumb").first().locator("iframe")).toHaveCount(0);
  // A screen back, every tile shows its drawn preview at once, with nothing to load.
  const loads: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/admin/api/loadPage")) loads.push(request.url());
  });
  await area.evaluate((element) => element.scrollBy(0, -element.clientHeight));
  expect(await waiting()).toBe(0);
  await page.waitForTimeout(300);
  expect(loads).toEqual([]);
});

// Headless Chrome hides scrollbars unless told not to; here they are drawn, one that takes room and an overlay one, in a
// browser of the test's own, signed in as the test is, and closed after.
for (const [kind, args] of [
  ["a scrollbar that takes room", []],
  ["an overlay scrollbar", ["--enable-features=OverlayScrollbar"]],
] as const) {
  test(`BAR-3: a table's scrollbar starts under its header row, and the lane beside the header is the header's color, with ${kind}`, async ({ page, baseURL }) => {
    await page.goto("/admin");
    const browser = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"], args: [...args] });
    try {
      const context = await browser.newContext({ baseURL, storageState: await page.context().storageState() });
      await bar(await context.newPage());
    } finally {
      await browser.close();
    }
  });
}

async function bar(page: Page) {
  await page.setViewportSize({ width: 1280, height: HEIGHT });
  await show(page, "/admin");
  const scroller = page.locator(".cms-table-scroll").first();
  const lane = await scroller.evaluate((element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    const head = element.querySelector("th")!.getBoundingClientRect();
    return { width: element.offsetWidth - element.clientWidth, right: box.right, top: head.top, bottom: head.bottom, scroll: element.scrollHeight > element.clientHeight };
  });
  expect(lane.scroll).toBe(true);
  // The table styles its own scrollbar, so it has a lane in either case.
  expect(lane.width).toBeGreaterThan(0);
  const shot = await page.screenshot({ clip: { x: lane.right - lane.width, y: lane.top, width: lane.width, height: lane.bottom - lane.top + 24 } });
  const header = await page.locator(".cms-table th").first().evaluate((element) => getComputedStyle(element).backgroundColor);
  const sampled = await page.evaluate(
    async ({ data, rows }) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const scale = image.height / rows;
      const at = (y: number) => Array.from(context.getImageData(Math.floor(image.width / 2), Math.floor(y * scale), 1, 1).data.slice(0, 3)).join(",");
      return { head: [2, Math.floor(rows / 4), Math.floor(rows / 2)].map((y) => at(y)), below: at(rows + 12) };
    },
    { data: shot.toString("base64"), rows: Math.round(lane.bottom - lane.top) - 2 },
  );
  const rgb = header.replace(/rgba?\(|\)|\s/g, "").split(",").slice(0, 3).join(",");
  // Beside the header: the header's own color, neither the page's nor the thumb's. Under it: the thumb, at the top.
  expect(sampled.head).toEqual([rgb, rgb, rgb]);
  expect(sampled.below).not.toBe(rgb);
}