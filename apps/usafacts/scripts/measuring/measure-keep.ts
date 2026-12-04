import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// KEEP-3: what a kept editor holds, and Back to it against building it again, on the largest answer page.
// Run with .data/measure-keep.config.ts after "bun run build".
const app = join(import.meta.dirname, "../..");
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

async function usable(page: Page) {
  await expect(page.locator(".cms-kept:not([inert])")).toHaveCount(1, { timeout: 120_000 });
  await expect(page.getByRole("tree", { name: "Blocks" }).getByRole("treeitem").first()).toBeVisible({ timeout: 120_000 });
  await expect(page.frameLocator('iframe[title="Preview"]').locator("main :is(h1, h2, p, .cms-rich-text)").first()).toBeVisible({ timeout: 120_000 });
}

test("KEEP-3: a kept editor's memory, and Back to it", async ({ page, context }) => {
  const measured = JSON.parse(readFileSync(join(app, ".import/measure.json"), "utf8")) as { largestPages: Record<string, { path: string }> };
  const path = measured.largestPages["answer-page"]!.path;
  await page.clock.install();
  await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  await page.goto("/admin");
  await page.getByRole("searchbox", { name: "Search pages" }).fill(path);
  const href = await page.locator("tbody tr").filter({ hasText: path }).first().getByRole("link").first().getAttribute("href", { timeout: 60_000 });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const memory = async () => {
    for (let round = 0; round < 3; round += 1) await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics");
    const metric = (name: string) => metrics.find((each) => each.name === name)!.value;
    return { heapMB: +(metric("JSHeapUsedSize") / 2 ** 20).toFixed(1), nodes: metric("Nodes"), documents: metric("Documents"), frames: metric("Frames") };
  };
  const toList = async () => {
    await page.locator(".cms-crumb-home").click();
    await expect(page.locator(".cms-pager").getByRole("status")).toHaveText(/ of \d+$/, { timeout: 120_000 });
  };

  const back: number[] = [];
  const rebuilt: number[] = [];
  let kept: Awaited<ReturnType<typeof memory>> | undefined;
  let letGo: Awaited<ReturnType<typeof memory>> | undefined;
  for (let run = 0; run < 5; run += 1) {
    await page.goto(href!);
    await usable(page);
    await toList();
    if (run === 0) kept = await memory();
    let started = Date.now();
    await page.goBack();
    await usable(page);
    back.push(Date.now() - started);

    await toList();
    await page.clock.fastForward("31:00");
    await expect(page.locator(".cms-kept")).toHaveCount(0);
    if (run === 0) letGo = await memory();
    started = Date.now();
    await page.goBack();
    await usable(page);
    rebuilt.push(Date.now() - started);
  }
  const result = {
    page: path,
    kept,
    letGo,
    held: { heapMB: +(kept!.heapMB - letGo!.heapMB).toFixed(1), nodes: kept!.nodes - letGo!.nodes },
    backMs: { median: median(back), runs: back },
    rebuiltMs: { median: median(rebuilt), runs: rebuilt },
  };
  console.log(`KEEP-3 ${JSON.stringify(result)}`);
});
