import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// TILE-1: what the Fragments gallery holds once scrolled through, and the time for tiles scrolled away to show again: a
// screen back, and the first tile from the end of the list.
// Run with .data/measure-tiles.config.ts after "bun run build"; MEASURE_LABEL names the build in the line it prints.
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

test("TILE-1: the gallery's kept previews", async ({ page, context, browser }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  await page.goto("/admin/content/fragment?size=100");
  await page.getByRole("radio", { name: "Gallery" }).click();
  const tiles = page.locator(".cms-gallery-tile");
  await expect(tiles.first()).toBeVisible({ timeout: 120_000 });
  const area = page.locator(".cms-gallery-wrap > .cms-gallery");
  // Every tile at least partly in the scrolling area has drawn.
  const settled = () =>
    expect
      .poll(
        () =>
          area.evaluate((element) => {
            const room = element.getBoundingClientRect();
            return [...element.querySelectorAll(".cms-gallery-thumb")].filter((thumb) => {
              const box = thumb.getBoundingClientRect();
              return box.bottom > room.top && box.top < room.bottom && !thumb.hasAttribute("data-drawn");
            }).length;
          }),
        { timeout: 120_000, intervals: [100] },
      )
      .toBe(0);
  const through = async () => {
    for (;;) {
      await settled();
      const moved = await area.evaluate((element) => {
        const before = element.scrollTop;
        element.scrollBy(0, element.clientHeight / 2);
        return element.scrollTop !== before;
      });
      if (!moved) break;
    }
  };
  /** From scrolling the area to the top until its first tile has drawn. */
  const backToTop = () =>
    area.evaluate(
      (element) =>
        new Promise<number>((done) => {
          const first = element.querySelector(".cms-gallery-thumb")!;
          const started = performance.now();
          element.scrollTo(0, 0);
          const look = () => (first.hasAttribute("data-drawn") ? done(Math.round(performance.now() - started)) : requestAnimationFrame(look));
          look();
        }),
    );
  /** From scrolling the area back by a screen until every tile it then shows has drawn. */
  const backAScreen = () =>
    area.evaluate(
      (element) =>
        new Promise<number>((done) => {
          const started = performance.now();
          element.scrollBy(0, -element.clientHeight);
          const look = () => {
            const room = element.getBoundingClientRect();
            const waiting = [...element.querySelectorAll(".cms-gallery-thumb")].some((thumb) => {
              const box = thumb.getBoundingClientRect();
              return box.bottom > room.top && box.top < room.bottom && !thumb.hasAttribute("data-drawn");
            });
            if (waiting) requestAnimationFrame(look);
            else done(Math.round(performance.now() - started));
          };
          requestAnimationFrame(look);
        }),
    );
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const memory = async () => {
    for (let round = 0; round < 3; round += 1) await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics");
    const metric = (name: string) => metrics.find((each) => each.name === name)!.value;
    const whole = await browser.newBrowserCDPSession();
    const { processInfo } = (await whole.send("SystemInfo.getProcessInfo")) as { processInfo: { type: string; id: number }[] };
    const renderers = processInfo.filter((each) => each.type === "renderer").map((each) => each.id);
    const rss = execFileSync("ps", ["-o", "rss=", "-p", renderers.join(",")], { encoding: "utf8" }).trim().split(/\s+/).reduce((sum, each) => sum + Number(each), 0);
    return { frames: await page.locator(".cms-gallery-frame").count(), heapMB: +(metric("JSHeapUsedSize") / 2 ** 20).toFixed(1), documents: metric("Documents"), nodes: metric("Nodes"), renderersMB: Math.round(rss / 1024) };
  };

  await through();
  const held = await memory();
  const screen: number[] = [];
  const top: number[] = [];
  for (let run = 0; run < 3; run += 1) {
    screen.push(await backAScreen());
    await through();
    top.push(await backToTop());
    await through();
  }
  const result = { label: process.env.MEASURE_LABEL ?? "", tiles: await tiles.count(), held, backAScreenMs: { median: median(screen), runs: screen }, backToTopMs: { median: median(top), runs: top } };
  console.log(`TILE-1 ${JSON.stringify(result)}`);
});
