import type { Locator, Page } from "@playwright/test";
import sharp from "sharp";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Charts on the screen (for the sheets): the page's shot is taken all at once, before an embed below the fold has
 * drawn, so the chart area is blank on both sides. With --shots, each chart is brought into view, given time to draw,
 * and shot where it stands; the sheets for these components show those shots.
 */
export const CHART_COMPONENTS = new Set(["Flourish", "FlourishLive", "Datawrapper"]);

const EMBEDS = ".flourish-embed, .datawrapper-script-embed, .uf-flourish, .uf-embed, iframe[src*='flo.uri.sh'], iframe[src*='flourish'], iframe[src*='dwcdn'], iframe[src*='datawrapper']";
const MARKS = "svg path, svg rect, svg circle, svg line, canvas, table td";
const MOST = 12;
const WAIT_MS = 8000;

export type Box = [number, number, number, number];

export interface ChartShot {
  file: string;
  /** On the page, as the blocks' boxes are. */
  box: Box;
  /** "chart": it drew; "image": only its still image showed; false: nothing did. */
  drawn: "chart" | "image" | false;
  why?: string;
}

export const chartShotsFile = (dir: string, side: string, width: number) => join(dir, `${side}-${width}.charts.json`);

export function readChartShots(dir: string, side: string, width: number): ChartShot[] {
  const file = chartShotsFile(dir, side, width);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as ChartShot[]) : [];
}

/** The shot that lies most within a block's box, if any lies mostly in it. */
export function shotFor(shots: readonly ChartShot[], box: Box): ChartShot | undefined {
  const within = (shot: ChartShot) => {
    const across = Math.min(shot.box[0] + shot.box[2], box[0] + box[2]) - Math.max(shot.box[0], box[0]);
    const down = Math.min(shot.box[1] + shot.box[3], box[1] + box[3]) - Math.max(shot.box[1], box[1]);
    return across > 0 && down > 0 ? (across * down) / (shot.box[2] * shot.box[3]) : 0;
  };
  const best = [...shots].sort((a, b) => within(b) - within(a))[0];
  return best && within(best) > 0.5 ? best : undefined;
}

async function drawnIn(page: Page, chart: Locator): Promise<"chart" | "image" | false> {
  // A script embed (Datawrapper's) draws into a shadow root.
  const own = await chart
    .evaluate((element, marks) => {
      const count = (root: Element | ShadowRoot): number => root.querySelectorAll(marks).length + [...root.querySelectorAll("*")].reduce((sum, each) => sum + (each.shadowRoot ? count(each.shadowRoot) : 0), 0);
      return { marks: count(element) + (element.shadowRoot ? count(element.shadowRoot) : 0), image: [...element.querySelectorAll("img")].some((image) => image.complete && image.naturalWidth > 0 && image.getBoundingClientRect().height > 40) };
    }, MARKS)
    .catch(() => ({ marks: 0, image: false }));
  if (own.marks > 5) return "chart";
  for (const frame of page.frames()) {
    let top = frame;
    while (top.parentFrame() && top.parentFrame() !== page.mainFrame()) top = top.parentFrame()!;
    if (top === page.mainFrame()) continue;
    const element = await top.frameElement().catch(() => null);
    if (!element) continue;
    const inside = await chart.evaluate((outer, inner) => outer === inner || outer.contains(inner), element).catch(() => false);
    if (!inside) continue;
    const marks = await frame.evaluate((selector) => document.querySelectorAll(selector).length, MARKS).catch(() => 0);
    if (marks > 5) return "chart";
  }
  return own.image ? "image" : false;
}

/** The share of a shot's pixels that are clearly colored: a chart's marks are, a blank area and its text aren't. */
async function colored(image: Buffer): Promise<number> {
  const { data, info } = await sharp(image).resize({ width: 200, fit: "inside" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let count = 0;
  for (let at = 0; at < data.length; at += info.channels) {
    const [red, green, blue] = [data[at]!, data[at + 1]!, data[at + 2]!];
    if (Math.max(red, green, blue) - Math.min(red, green, blue) > 60) count++;
  }
  return count / (data.length / info.channels);
}

function whyNot(drawn: ChartShot["drawn"], refused: readonly string[]): string {
  const hosts = [...new Set(refused.map((line) => line.split(" ")[1] ?? "").filter(Boolean).map((url) => new URL(url).hostname))];
  if (hosts.length) return `requests refused, not in the recording: ${hosts.join(", ")}`;
  return drawn === "image" ? "only its still image is drawn" : `nothing drew in ${WAIT_MS / 1000} s, and no request was refused`;
}

/** Shoots each chart on the page once it has drawn (or the wait is over), and puts the page back at the top. */
export async function shootCharts(page: Page, options: { prefix: string; save: (file: string, image: Buffer) => Promise<void>; refused: () => readonly string[] }): Promise<ChartShot[]> {
  const count = await page.evaluate((selector) => {
    // A chart, not a thumbnail of one in a card.
    const shown = [...document.querySelectorAll(selector)].filter((element) => element.getBoundingClientRect().width >= 120 && element.getBoundingClientRect().height >= 80 && !element.closest("a"));
    const outer = shown.filter((element) => !shown.some((other) => other !== element && other.contains(element)));
    outer.forEach((element, at) => element.setAttribute("data-fid-chart", String(at)));
    return outer.length;
  }, EMBEDS);
  const shots: ChartShot[] = [];
  for (let at = 0; at < Math.min(count, MOST); at++) {
    const chart = page.locator(`[data-fid-chart="${at}"]`);
    const before = options.refused().length;
    await chart.evaluate((element) => element.scrollIntoView({ block: element.getBoundingClientRect().height > innerHeight ? "start" : "center" })).catch(() => {});
    const until = Date.now() + WAIT_MS;
    let drawn: ChartShot["drawn"] = false;
    let seen = 0;
    while (Date.now() < until && drawn !== "chart") {
      await page.waitForTimeout(400);
      drawn = await drawnIn(page, chart);
      // Marks the page can't reach (a frame in another process, bars drawn as boxes) still show: two looks in a row.
      if (drawn === false) {
        const look = await chart.screenshot({ type: "png", timeout: 2000 }).catch(() => undefined);
        seen = look && (await colored(look)) > 0.02 ? seen + 1 : 0;
        if (seen >= 2) drawn = "chart";
      }
    }
    // A chart animates in once it has drawn.
    if (drawn === "chart") await page.waitForTimeout(1500);
    const rect = await chart.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return { x: box.left, y: box.top, width: box.width, height: box.height, scrolled: scrollY, across: innerWidth, down: innerHeight };
    }).catch(() => undefined);
    if (!rect) continue;
    const left = Math.max(0, rect.x - 16);
    const top = Math.max(0, rect.y - 16);
    const clip = { x: left, y: top, width: Math.min(rect.across, rect.x + rect.width + 16) - left, height: Math.min(rect.down, rect.y + rect.height + 16) - top };
    if (clip.width < 2 || clip.height < 2) continue;
    const file = `${options.prefix}.chart-${at}.jpg`;
    await options.save(file, await page.screenshot({ type: "jpeg", quality: 75, clip }));
    shots.push({ file, box: [rect.x, rect.y + rect.scrolled, rect.width, rect.height].map((value) => Math.round(value * 10) / 10) as Box, drawn, why: drawn === "chart" ? undefined : whyNot(drawn, options.refused().slice(before)) });
  }
  await page.evaluate(() => {
    for (const element of document.querySelectorAll("[data-fid-chart]")) element.removeAttribute("data-fid-chart");
    scrollTo(0, 0);
  }).catch(() => {});
  return shots;
}
