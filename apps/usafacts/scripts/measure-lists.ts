import { test } from "@playwright/test";

// TABLE-9: All pages at 200 rows, sorted by each column it can be, against its own order (the tree) and FILTER-7's
// calls. The server's answer through the editor's call, the median of five after a warm-up. Printed, not stored.
const ROWS = 200;
const median = (times: number[]) => times.sort((a, b) => a - b)[Math.floor(times.length / 2)]!;

test("the lists on the full import", async ({ page }) => {
  await page.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const call = async (args: unknown[]) => {
    const response = await page.request.post("/admin/api/listView", { headers: { "x-cms-editor": "1" }, data: { args } });
    if (!response.ok()) throw new Error(`listView: ${response.status()} ${await response.text()}`);
    return ((await response.json()) as { value: { total: number; dropped: string[] } }).value;
  };
  const time = async (query: Record<string, unknown>) => {
    const times: number[] = [];
    let answer: { total: number; dropped: string[] } | undefined;
    for (let run = 0; run < 6; run++) {
      const at = performance.now();
      answer = await call([query]);
      if (run > 0) times.push(Math.round(performance.now() - at));
    }
    return { ms: median(times), total: answer!.total, ...(answer!.dropped.length ? { dropped: answer!.dropped } : {}) };
  };
  const result: Record<string, unknown> = {};
  result.treeOrder = await time({ page: 1, pageSize: ROWS });
  for (const column of ["title", "path", "$type", "$status", "$updatedAt", "$publishedAt"])
    for (const direction of ["asc", "desc"]) result[`${column} ${direction}`] = await time({ page: 1, pageSize: ROWS, sort: { field: column, direction } });
  result.lastPageByTitle = await time({ page: 186, pageSize: ROWS, sort: { field: "title", direction: "asc" } });
  // A page type's list at 200 rows: its tree order, and the names of what its references point at (TABLE-6).
  result.answersTree = await time({ type: "answer-page", page: 1, pageSize: ROWS });
  // FILTER-7's two, as it measured them.
  result.answersUnfiltered = await time({ type: "answer-page", page: 1, pageSize: 10 });
  // CHOOSE-5: every list's search, several words in any order.
  result.allPagesWords = await time({ page: 1, pageSize: 100, search: "alabama schools" });
  result.answersWords = await time({ type: "answer-page", page: 1, pageSize: 100, search: "income state texas" });
  result.answersFiltered = await time({ type: "answer-page", page: 1, pageSize: 10, filter: { match: "all", items: [{ column: "$status", op: "anyOf", value: ["published"] }, { column: "title", op: "contains", value: "income" }] } });
  console.log(JSON.stringify(result, null, 2));
});

// CHOOSE-2: the entry picker on the answer pages, as a field asks: 25 rows of the one type, then searched by a word,
// by an address, a later page, and every type of a field that allows several. The median of five after a warm-up.
test("the entry picker on the answer pages", async ({ page }) => {
  await page.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const time = async (query: Record<string, unknown>) => {
    const times: number[] = [];
    let total = 0;
    for (let run = 0; run < 6; run++) {
      const at = performance.now();
      const response = await page.request.post("/admin/api/chooseEntries", { headers: { "x-cms-editor": "1" }, data: { args: [query] } });
      if (!response.ok()) throw new Error(`chooseEntries: ${response.status()} ${await response.text()}`);
      total = ((await response.json()) as { value: { total: number } }).value.total;
      if (run > 0) times.push(Math.round(performance.now() - at));
    }
    return { ms: median(times), total };
  };
  const answers = { types: ["answer-page"], pageSize: 25 };
  const result: Record<string, unknown> = {
    opened: await time({ ...answers, page: 1 }),
    word: await time({ ...answers, page: 1, search: "income" }),
    address: await time({ ...answers, page: 1, search: "/answers/how-many" }),
    page10: await time({ ...answers, page: 10 }),
    allPageTypes: await time({ types: ["answer-page", "article-page", "basic-page", "explanser-page", "guide-page"], pageSize: 25, page: 1, search: "income" }),
    // CHOOSE-5: several words, each found on its own, in any order.
    severalWords: await time({ ...answers, page: 1, search: "public schools in alabama" }),
    otherOrder: await time({ ...answers, page: 1, search: "alabama schools" }),
    nameAndAddress: await time({ ...answers, page: 1, search: "income state texas" }),
  };
  console.log(JSON.stringify(result, null, 2));
});

// PROTO-3: the Fragments list as a gallery, at 100 to a page so every fragment is on it. The time from opening the list
// until each tile of the first screen has its fragment drawn, the median of three; then a scroll down the whole list,
// counting at each step the frames loaded and the tiles at least partly on screen.
test("the Fragments gallery", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  await page.goto("/admin/content/fragment");
  await page.getByRole("radio", { name: "Gallery" }).click();
  await page.locator(".cms-pager-size select").selectOption("100");
  const tiles = page.locator(".cms-gallery-tile");
  const onScreen = () => tiles.evaluateAll((all) => all.filter((tile) => tile.getBoundingClientRect().bottom > 0 && tile.getBoundingClientRect().top < innerHeight).length);
  const times: number[] = [];
  let first = 0;
  for (let run = 0; run < 3; run++) {
    const at = performance.now();
    await page.reload();
    await tiles.first().waitFor({ timeout: 60_000 });
    first = await onScreen();
    await page.locator(".cms-gallery-thumb[data-drawn]").nth(first - 1).waitFor({ timeout: 60_000 });
    times.push(Math.round(performance.now() - at));
  }
  const steps: { frames: number; onScreen: number }[] = [];
  for (let step = 0; step < 60; step++) {
    await page.waitForTimeout(250);
    steps.push({ frames: await page.locator(".cms-gallery-frame").count(), onScreen: await onScreen() });
    const before = await page.evaluate(() => document.querySelector(".cms-main, main")?.scrollTop ?? scrollY);
    await page.mouse.move(800, 600);
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(50);
    if ((await page.evaluate(() => document.querySelector(".cms-main, main")?.scrollTop ?? scrollY)) === before) break;
  }
  const result = {
    tiles: await tiles.count(),
    firstScreen: { tiles: first, ms: median(times) },
    scrolled: { steps: steps.length, mostFrames: Math.max(...steps.map((each) => each.frames)), mostOnScreen: Math.max(...steps.map((each) => each.onScreen)), framesOffScreen: steps.filter((each) => each.frames > each.onScreen).length },
  };
  console.log(JSON.stringify(result, null, 2));
});
