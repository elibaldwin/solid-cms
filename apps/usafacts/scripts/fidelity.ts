import { FRAGMENT, walkBlocks, type Block } from "@cms/core";
import { chromium, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fidelitySample } from "../src/fidelity-sample";
import { collect, type Collected, type CollectOptions } from "./fidelity/collect";
import { liveRoot, recordMissing } from "./fidelity/live";
import { contextOptions, finalUrl, hasRecording, LIVE, readMeta, recordingDir, replayContext, slug, walk, WIDTHS, type RecordingMeta } from "./fidelity/record";
import { writeReport, type PageResult } from "./fidelity/report";
import { RULES, scorePage } from "./fidelity/score";
import { flatTokens, type TokenIndex } from "./fidelity/tokens";
import { startProduction, toolPort, type Production } from "./production";
import { openReadOnly, readFragments, table } from "./stored";

// FID-2 to FID-7 and FID-13: measures how close each component is to the live site's, on the fidelity sample
// (src/fidelity-sample.ts), at 1280 and 390 wide. The live pages come from their recordings (FID-13), made the first
// time a page is needed; this app from its production build in the measurement mode (FID-1). Writes
// .data/fidelity/report.md, table.json and a sheet per component.
//   bun run fidelity                                  records what is missing, builds, measures, reports
//   bun run fidelity --no-build --only /articles/     measures the sample paths that contain the text
//   bun run fidelity --score-only                     scores and reports what was collected last
//   bun run fidelity --no-record                      measures only the pages already recorded
//   bun run fidelity --keep-live                      measures this site again and keeps the live side's last measure
//   bun run fidelity --save M44                       keeps this run's table, to compare later runs with (FID-12)
//   bun run fidelity --refresh-live <path>            asks usafacts.org for that page again (repeat for more)

const { values: args } = parseArgs({
  options: {
    "no-build": { type: "boolean", default: false },
    "score-only": { type: "boolean", default: false },
    "no-record": { type: "boolean", default: false },
    save: { type: "string" },
    "keep-live": { type: "boolean", default: false },
    only: { type: "string" },
    url: { type: "string" },
    workers: { type: "string", default: "3" },
    "refresh-live": { type: "string", multiple: true, default: [] },
  },
});
const app = resolve(import.meta.dir, "..");
const outDir = join(app, ".data/fidelity");
const pagesDir = join(outDir, "pages");

/** The live site's shell parts, which aren't blocks, found by a short list of selectors (FID-1). */
export const LIVE_PARTS: Record<string, string> = {
  header: "body header",
  footer: "footer#site-footer",
  banner: "main > div.w-full.overflow-hidden:has(h1), main > section.bg-cover:has(h1)",
  "date-rail": "main > div[class*='layout-grid_gridWrapper']:not([class*='bg-background-medium']) > div > div[class*='layout-grid_gridItem']:first-child:not(:only-child)",
  sources: "main > div[class*='bg-background-medium'] section:has(h2)",
  byline: "main .date-updated span:has(> a)",
  related: "main div[class*='articleContent'] > section:has(> h2)",
  "parent-guides": "main div[class*='gridWrapper'] nav:has(> h2)",
};
const LIVE_OPTIONS: CollectOptions = { idAttribute: "builder-id", nameAttribute: null, partAttribute: null, partSelectors: LIVE_PARTS, ignore: "[id^='termly'], [class*='termly']" };
const HERE_OPTIONS: CollectOptions = { idAttribute: "data-fid-id", nameAttribute: "data-fid-c", partAttribute: "data-fid-part", partSelectors: {}, ignore: ".uf-skip" };

const log = (line: string) => console.error(line);
const sample = fidelitySample.filter((page) => !args.only || page.path.includes(args.only));
const fileOf = (path: string, side: string, width: number, ext: string) => join(pagesDir, slug(path), `${side}-${width}.${ext}`);

async function measureSide(context: BrowserContext, url: string, side: "live" | "here", path: string): Promise<{ status: number | null; timedOut: boolean }> {
  const page: Page = await context.newPage();
  try {
    return await walk(
      page,
      url,
      async (width) => {
        const collected: Collected = await page.evaluate(collect, side === "live" ? LIVE_OPTIONS : HERE_OPTIONS);
        await writeFile(fileOf(path, side, width, "json"), JSON.stringify(collected));
        await writeFile(fileOf(path, side, width, "jpg"), await page.screenshot({ fullPage: true, type: "jpeg", quality: 70, timeout: 60_000 }));
      },
      { hideConsent: side === "live", limitMs: 40_000 },
    );
  } finally {
    await page.close().catch(() => {});
  }
}

/** Each block's component, by id, from the stored page and the fragments it places: the live site's blocks don't say. */
async function storedTypes(): Promise<Map<string, Map<string, string>>> {
  const db = openReadOnly();
  try {
    const fragments = await readFragments(db);
    const out = new Map<string, Map<string, string>>();
    for (const page of sample) {
      const { rows } = await db.query<{ blocks: Block[] | null }>(`select blocks from ${table(page.type)} where stage = 'published' and path = $1`, [page.path]);
      const types = new Map<string, string>();
      const seen = new Set<string>();
      const visit = (blocks: readonly Block[]) => {
        for (const block of walkBlocks(blocks)) {
          types.set(block.id, block.type);
          const id = block.type === FRAGMENT ? block.props.fragment : undefined;
          if (typeof id === "string" && !seen.has(id)) {
            seen.add(id);
            visit(fragments.get(id) ?? []);
          }
        }
      };
      visit(rows[0]?.blocks ?? []);
      out.set(page.path, types);
    }
    return out;
  } finally {
    await db.close?.();
  }
}

/** The color tokens' resolved values, in the browser, as the collector resolves colors. */
async function tokenIndex(browser: Browser): Promise<TokenIndex> {
  const list = flatTokens();
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const colors = await page.evaluate((entries) => {
      const canvas = document.createElement("canvas");
      const draw = canvas.getContext("2d", { willReadFrequently: true })!;
      const out: { name: string; rgba: string }[] = [];
      for (const { name, value } of entries) {
        if (!CSS.supports("color", value)) continue;
        draw.clearRect(0, 0, 1, 1);
        draw.fillStyle = "#000";
        draw.fillStyle = value;
        draw.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = draw.getImageData(0, 0, 1, 1).data;
        out.push({ name, rgba: a === 0 ? "transparent" : a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Math.round((a! / 255) * 100) / 100})` });
      }
      return out;
    }, list.filter((token) => /^(palette|color|banner|highlight|link|button|focus)\./.test(token.name)));
    return { colors, list };
  } finally {
    await context.close();
  }
}

let production: Production | undefined;
let browser: Browser | undefined;
try {
  await mkdir(pagesDir, { recursive: true });
  const asked = args["no-record"] ? [] : await recordMissing(sample.map((page) => page.path), args["refresh-live"] ?? [], log);
  browser = await chromium.launch({ headless: true });
  if (!args["score-only"]) {
    production = args.url ? undefined : await startProduction({ name: "fidelity", port: toolPort(4652), build: !args["no-build"], env: { CMS_FIDELITY_MARKS: "1" } });
    const base = (args.url ?? production!.url).replace(/\/+$/, "");
    const hereContext = await browser.newContext(contextOptions(browser));
    let next = 0;
    const workers = Array.from({ length: Number(args.workers) }, async () => {
      while (next < sample.length) {
        const page = sample[next++]!;
        const dir = recordingDir(liveRoot, page.path);
        if (!hasRecording(dir)) {
          log(`no recording: ${page.path}`);
          continue;
        }
        await mkdir(join(pagesDir, slug(page.path)), { recursive: true });
        log(`${next} of ${sample.length}: ${page.path}`);
        const liveContext = await replayContext(browser!, dir);
        try {
          // The live side replays the same recording every time, so its last measure stands unless the collector changed.
          const keep = args["keep-live"] && WIDTHS.every((width) => existsSync(fileOf(page.path, "live", width, "json")));
          const [live, here] = await Promise.all([keep ? Promise.resolve({ status: 200, timedOut: false }) : measureSide(liveContext, finalUrl(dir, LIVE + page.path), "live", page.path), measureSide(hereContext, base + page.path, "here", page.path)]);
          await writeFile(join(pagesDir, slug(page.path), "loads.json"), JSON.stringify({ live, here }));
        } catch (error) {
          log(`  couldn't measure ${page.path}: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
        } finally {
          await liveContext.close();
        }
      }
    });
    await Promise.all(workers);
    await hereContext.close();
  }
  const types = await storedTypes();
  const results: PageResult[] = [];
  const recordings: Record<string, RecordingMeta> = {};
  for (const page of sample) {
    const dir = recordingDir(liveRoot, page.path);
    if (hasRecording(dir)) recordings[page.path] = await readMeta(dir);
    // A page the live site doesn't answer has nothing to compare with.
    if (recordings[page.path]?.status !== 200) continue;
    for (const width of WIDTHS) {
      const [livePath, herePath] = [fileOf(page.path, "live", width, "json"), fileOf(page.path, "here", width, "json")];
      if (!existsSync(livePath) || !existsSync(herePath)) continue;
      const live = JSON.parse(await readFile(livePath, "utf8")) as Collected;
      const here = JSON.parse(await readFile(herePath, "utf8")) as Collected;
      results.push({ path: page.path, type: page.type, width, score: scorePage(live, here, types.get(page.path) ?? new Map()) });
    }
  }
  await writeReport({ outDir, pagesDir, results, recordings, asked, tokens: await tokenIndex(browser), rules: RULES, sample: sample.map((page) => page.path), save: args.save, whole: !args.only });
  log(`Wrote ${join(outDir, "report.md")}.`);
} finally {
  await browser?.close();
  await production?.stop();
}
