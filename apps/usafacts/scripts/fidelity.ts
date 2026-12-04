import { FRAGMENT, walkBlocks, type Block } from "@cms/core";
import { Progress } from "@cms/e2e/progress";
import sharp from "sharp";
import { chromium, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fidelitySample } from "../src/measuring/fidelity-sample";
import type { SamplePage } from "../src/measuring/sample";
import { collect, settled, type Collected, type CollectOptions } from "./fidelity/collect";
import { readSideways } from "./fidelity/sideways";
import { chartShotsFile, shootCharts } from "./fidelity/charts";
import { measureInteractions } from "./fidelity/interact";
import { headerOnScroll, LEFT_OUT, STATES, listControls, measureStates, stateShotOf } from "./fidelity/opened";
import { measureSteps } from "./fidelity/motion";
import { liveRoot, recordMissing } from "./fidelity/live";
import { contextOptions, finalUrl, hasRecording, HELD_BACK, HELD_BACK_PATHS, HIDE_CONSENT, LIVE, readMeta, recordingDir, replayable, replayContext, slug, walk, WIDTHS, type RecordingMeta } from "./fidelity/record";
import { writeReport, type PageResult } from "./fidelity/report";
import { RULES, scorePage } from "./fidelity/score";
import { lookOf, variantScores } from "./fidelity/variants";
import { liveWrapperStyles } from "../src/design/wrapper";
import { flatTokens, type TokenIndex } from "./fidelity/tokens";
import { startProduction, toolPort, type Production } from "./production";
import { openReadOnly, readFragments, table } from "./stored";

// FID-2 to FID-7, FID-13 and FID-16: measures how close each component is to the live site's, on the fidelity sample
// (src/measuring/fidelity-sample.ts), at 1280 and 390 wide. The live pages come from their recordings (FID-13), made the first
// time a page is needed; this app from its production build in the measurement mode (FID-1), with what its pages fetch
// from other hosts recorded once and replayed too. Whatever is measured, the whole sample is scored, so a run on a few
// pages merges into the last full table. Writes .data/fidelity/report.md, table.json and a sheet per component.
//   bun run fidelity                                  records what is missing, builds, measures every page, reports
//   bun run fidelity --component RichText             measures the sample pages that hold a component (repeatable)
//   bun run fidelity --part header                    the same for a part of the shell
//   bun run fidelity --no-build --only /articles/     measures the sample paths that contain the text
//   bun run fidelity --page /economy                  measures a page by its path (repeatable)
//   bun run fidelity --score-only                     scores and reports what was collected last
//   bun run fidelity --save M45                       a milestone's run: shoots every page and keeps its table (FID-12)
//   bun run fidelity --shots                          shoots the measured pages again for the sheets
//   bun run fidelity --refresh-here                   records again what this site's pages fetch from other hosts
//   bun run fidelity --refresh-live <path> --why <reason>   asks usafacts.org for that page again (repeatable), and says why

const { values: args } = parseArgs({
  options: {
    "no-build": { type: "boolean", default: false },
    "score-only": { type: "boolean", default: false },
    "no-record": { type: "boolean", default: false },
    "no-score": { type: "boolean", default: false },
    save: { type: "string" },
    shots: { type: "boolean", default: false },
    only: { type: "string" },
    component: { type: "string", multiple: true, default: [] },
    part: { type: "string", multiple: true, default: [] },
    page: { type: "string", multiple: true, default: [] },
    "pages-dir": { type: "string" },
    "refresh-here": { type: "boolean", default: false },
    url: { type: "string" },
    workers: { type: "string", default: "4" },
    "refresh-live": { type: "string", multiple: true, default: [] },
    why: { type: "string" },
  },
});
const app = resolve(import.meta.dir, "..");
const outDir = join(app, ".data/fidelity");
const pagesDir = args["pages-dir"] ? resolve(args["pages-dir"]) : join(outDir, "pages");
if ((args["refresh-live"]?.length ?? 0) > 0 && !args.why) throw new Error("Say why a page is asked for again: --why <reason>.");
const hereHostsDir = join(outDir, "here-hosts");
const indexFile = join(outDir, "index.json");
/** How long a page is waited on before the side is counted as not loaded (FID-16). */
const LIMIT_MS = 40_000;

/** The live site's shell parts, which aren't blocks, found by a short list of selectors (FID-1). */
export const LIVE_PARTS: Record<string, string> = {
  header: "body header",
  footer: "footer#site-footer",
  banner: "main > :has(h1):not(:has(.date-updated)):not([class*='bg-background-medium']):not(:has(> div > div[class*='layout-grid_gridItem'] > [data-testid='related-pages-index']))",
  // TOP-3: a basic page's video banner, which live's route draws from the page's fields, on the medium ground.
  "video-banner": "body > div[class*='gridWrapper'][class*='bg-background-medium']:has(h1)",
  // TOP-3: the "Keep exploring" live's route adds to an answer or explainer whose blocks hold none, not drawn here.
  "keep-exploring": "main section[class*='layout-grid_gridItem'] > section:not([builder-id]):has(> h2)",
  "date-rail": "main div[class*='layout-grid_gridItem']:has(.date-updated)",
  sources: "main > div[class*='bg-background-medium'] section:has(h2)",
  byline: "main .date-updated > div > span.text-secondary-on-white",
  related: "main div[class*='articleContent'] > section:has(> h2)",
  "parent-guides": "main div[class*='gridWrapper'] nav:has(> h2)",
  // LIST-1: a topic's listing, which is no stored page live: its title, and its list of pages.
  "listing-header": "main > div[class*='gridWrapper'] > div > div[class*='layout-grid_gridItem']:has(> h1):has(~ div > [data-testid='related-pages-index'])",
  listing: "main > div[class*='gridWrapper'] > div > div[class*='layout-grid_gridItem'] > [data-testid='related-pages-index']",
  // SEARCH-5: the search page's form, its trending cards with no words, and the results or the no-results state.
  "search-form": "main > div[class*='gridWrapper'] > div > div[class*='layout-grid_gridItem'] > div > form[action^='/search']",
  trending: "main section[aria-label='Trending']",
  "search-results": "main > div[class*='gridWrapper'] > div > div[class*='layout-grid_gridItem'][class*='min-h-']",
};
// This site's ".uf-card-mark" stands in for a page's missing card image: its letters are an image's, not text.
/** SEARCH-5: the items of the lists that pair by place, the search results' rows and the trending cards. */
const LIVE_ITEMS = "a[data-testid='page-listing-link'], section[aria-label='Trending'] li";
/** SEARCH-4: the live search's AI overview, its text, sources and follow-up, isn't measured (the AI service isn't called). */
const LIVE_AI = "main div[class*='min-h-'] > div:has(> h2.display-3):has(+ h2.display-3), [data-testid='overview-mixed-content'], #overview-content-full-text, #overview-content-full-text ~ div:has(> button[aria-haspopup='dialog'])";
const LIVE_OPTIONS: CollectOptions = { idAttribute: "builder-id", nameAttribute: null, partAttribute: null, partSelectors: LIVE_PARTS, ignore: `#termly-code-snippet-support, [class*='termly-styles-root'], [id^='termly-'], [class^='termly-styles'], ${LIVE_AI}`, items: LIVE_ITEMS };
const HERE_OPTIONS: CollectOptions = { idAttribute: "data-fid-id", nameAttribute: "data-fid-c", partAttribute: "data-fid-part", partSelectors: {}, ignore: ".uf-skip, .uf-card-mark", items: ".uf-page-item, .uf-trending-item, ul.uf-cards > li, ul.uf-article-cards > li", standIns: ".uf-card-mark", heldCharts: '.uf-chart-box:not([data-state="drawn"])' };

const log = (line: string) => console.error(line);
const fileOf = (path: string, side: string, width: number, ext: string) => join(pagesDir, slug(path), `${side}-${width}.${ext}`);

/** The pages a run measures: all of them, or those that hold a named component or part, or match a path. */
function measuredPages(): readonly SamplePage[] {
  let pages = fidelitySample;
  if (args.only) pages = pages.filter((page) => page.path.includes(args.only!));
  if (args.page!.length) pages = pages.filter((page) => args.page!.includes(page.path));
  const names = [...args.component!, ...args.part!.map((name) => `shell:${name}`)];
  if (names.length > 0) {
    if (!existsSync(indexFile)) throw new Error("No index of which pages hold which component yet: run a full measure first.");
    const index = JSON.parse(readFileSync(indexFile, "utf8")) as Record<string, string[]>;
    const paths = new Set(names.flatMap((name) => index[name] ?? []));
    for (const name of names) if (!index[name]) log(`no sample page holds ${name}`);
    pages = pages.filter((page) => paths.has(page.path));
  }
  return pages;
}

/** What the live side's measure depends on: the collector, the walk, its options, and the recording. Unchanged, it stands. */
const collectorSource = ["fidelity/collect.ts", "fidelity/record.ts", "fidelity/opened.ts", "fidelity/interact.ts", "fidelity/charts.ts", "fidelity/motion.ts"].map((name) => readFileSync(join(import.meta.dir, name), "utf8")).join("\n");
async function liveHash(dir: string): Promise<string> {
  const meta = await readMeta(dir);
  return createHash("sha256").update(collectorSource).update(JSON.stringify(LIVE_OPTIONS)).update(meta.at).update(String(statSync(join(dir, "page.har.zip")).size)).digest("hex");
}

type Load = { status: number | null; timedOut: boolean; refused?: number };

/** FID-17: seconds per phase, summed over the pages (measured several at a time), for the report. */
const phases = new Map<string, number>();
async function timed<T>(name: string, work: () => Promise<T>): Promise<T> {
  const began = performance.now();
  try {
    return await work();
  } finally {
    phases.set(name, (phases.get(name) ?? 0) + (performance.now() - began) / 1000);
  }
}

/**
 * Both sides are measured with no scrollbar taking room, whatever the machine shows: with a mouse connected, macOS gives
 * the browser classic scrollbars, and this site's kept gutter (scrollbar-gutter: stable) took 15 px off every width.
 */
const NO_SCROLLBAR = "html { scrollbar-width: none !important; }";

async function measureSide(context: BrowserContext, url: string, side: "live" | "here", path: string, options: { dwellMs: number; shots: boolean }): Promise<Load> {
  const page: Page = await context.newPage();
  page.on("domcontentloaded", () => void page.addStyleTag({ content: NO_SCROLLBAR }).catch(() => {}));
  const refused: string[] = [];
  // Every refused request, a frame's own page too: what a chart that didn't draw was missing.
  const refusedAll: string[] = [];
  page.on("requestfailed", (request) => {
    refusedAll.push(`${request.resourceType()} ${request.url().replace(/[?#].*/, "").slice(0, 160)}`);
    // A frame's own page isn't measured (a frame is, by its box), so a frame that can't load isn't a gap in the recording.
    const frameDocument = request.resourceType() === "document" && request.frame() !== page.mainFrame();
    if (!frameDocument && !HELD_BACK.test(new URL(request.url()).hostname) && !HELD_BACK_PATHS.test(request.url())) refused.push(`${request.resourceType()} ${request.url().replace(/[?#].*/, "").slice(0, 120)}`);
  });
  const collectOptions = side === "live" ? LIVE_OPTIONS : HERE_OPTIONS;
  const reload = async () => {
    // Each state starts as a first visit: a panel the page remembers as open would open again on its own.
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    }).catch(() => {});
    const loaded = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 }).then(() => true, () => false);
    if (!loaded) log(`  ${path} (${side}): couldn't load the page again after opening a state`);
    await page.waitForLoadState("load", { timeout: 5_000 }).catch(() => {});
    // From the top, as a first visit: the browser would put the page back where it was.
    await page.evaluate(() => scrollTo(0, 0)).catch(() => {});
    if (side === "live") await page.addStyleTag({ content: HIDE_CONSENT }).catch(() => {});
    await page.waitForTimeout(options.dwellMs * 2);
  };
  try {
    return await walk(
      page,
      url,
      async (width) => {
        await page.waitForFunction(settled, undefined, { timeout: 4_000, polling: 100 }).catch(() => {});
        const collected: Collected = await timed(`${side}: collect`, () => page.evaluate(collect, collectOptions));
        if (width === 390) collected.sideways = await page.evaluate(readSideways);
        if (side === "live") collected.controls = await page.evaluate(listControls, { states: STATES.map(({ name, live }) => ({ name, live })), leftOut: LEFT_OUT.map(({ name, live }) => ({ name, live })) });
        if (options.shots || !existsSync(fileOf(path, side, width, "jpg"))) await timed(`${side}: shots`, async () => {
          // The full-page capture can set off a page's own scroll handlers (the live header hides itself), so the first
          // screen is taken as it was collected and laid over the top.
          const top = await page.screenshot({ type: "png" });
          const full = await page.screenshot({ fullPage: true, type: "png", timeout: 60_000 });
          await writeFile(fileOf(path, side, width, "jpg"), await sharp(full).composite([{ input: top, left: 0, top: 0 }]).jpeg({ quality: 70 }).toBuffer());
        });
        if (options.shots) await timed(`${side}: shots`, async () => {
          const charts = await shootCharts(page, { prefix: `${side}-${width}`, save: (file, image) => writeFile(join(pagesDir, slug(path), file), image), refused: () => refusedAll });
          await writeFile(chartShotsFile(join(pagesDir, slug(path)), side, width), JSON.stringify(charts));
          await page.waitForTimeout(options.dwellMs);
        });
        collected.headerScroll = await headerOnScroll(page);
        if (width === 1280) collected.interactions = await timed(`${side}: hover and focus`, () => measureInteractions(page, collectOptions, options.shots ? (name, image) => writeFile(join(pagesDir, slug(path), `${side}-1280.${name}.jpg`), image) : undefined));
        const stateShot = options.shots ? async (state: string) => writeFile(stateShotOf(pagesDir, path, side, width, state), await page.screenshot({ type: "jpeg", quality: 70 })) : undefined;
        collected.states = await timed(`${side}: states`, () => measureStates(page, { path, side, width, collectOptions, into: collected, reload, refusedSince: () => refused.length, refusedList: () => refused, shot: stateShot }));
        collected.steps = await timed(`${side}: steps`, () => measureSteps(page, { path, width }));
        await writeFile(fileOf(path, side, width, "json"), JSON.stringify(collected));
      },
      { hideConsent: side === "live", limitMs: LIMIT_MS, dwellMs: options.dwellMs, quietMs: options.dwellMs < 400 ? 100 : 300 },
    );
  } finally {
    await page.close().catch(() => {});
  }
}

/**
 * This site's side: what a page fetches from other hosts (charts' frames, thumbnails, fonts) is recorded the first time
 * and replayed after, with what isn't in it refused, so a run waits on nothing but this site.
 */
async function measureHere(browser: Browser, base: string, page: SamplePage, shots: boolean): Promise<Load> {
  const har = join(hereHostsDir, `${slug(page.path)}.har.zip`);
  const replaying = existsSync(har);
  const context = await browser.newContext(contextOptions(browser));
  const others = new RegExp(`^https?://(?!${base.replace(/^https?:\/\//, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`);
  let refused = 0;
  if (replaying) {
    await context.routeFromHAR(replayable(har), { url: others, notFound: "abort" });
    context.on("requestfailed", (request) => void (others.test(request.url()) && refused++));
  } else await context.routeFromHAR(har, { url: others, update: true, updateContent: "attach" });
  try {
    return { ...(await measureSide(context, base + page.path, "here", page.path, { dwellMs: replaying ? 0 : 400, shots })), refused };
  } finally {
    await context.close();
  }
}

async function measurePage(browser: Browser, base: string, page: SamplePage, shots: boolean): Promise<{ live: Load; here: Load } | undefined> {
  const dir = recordingDir(liveRoot, page.path);
  if (!hasRecording(dir)) {
    log(`no recording: ${page.path}`);
    return undefined;
  }
  await mkdir(join(pagesDir, slug(page.path)), { recursive: true });
  const hashFile = join(pagesDir, slug(page.path), "live.hash");
  const hash = await liveHash(dir);
  // Shots asked for are taken on both sides, so the two are of the same moment of the tool.
  // FID-17: the live side's shots are kept as its measures are, by the same hash: a run with shots takes them again only
  // for a page whose recording changed, or whose shots were never taken.
  const shotsFile = join(pagesDir, slug(page.path), "live.shots.hash");
  const same = existsSync(hashFile) && readFileSync(hashFile, "utf8") === hash && WIDTHS.every((width) => existsSync(fileOf(page.path, "live", width, "json")));
  const keep = same && (!shots || (existsSync(shotsFile) && readFileSync(shotsFile, "utf8") === hash));
  const liveContext = keep ? undefined : await replayContext(browser, dir);
  try {
    const [live, here] = await Promise.all([
      keep ? Promise.resolve<Load>({ status: 200, timedOut: false }) : timed("live side", () => measureSide(liveContext!, finalUrl(dir, LIVE + page.path), "live", page.path, { dwellMs: 150, shots })),
      timed("this site's side", () => measureHere(browser, base, page, shots)),
    ]);
    if (!keep && !live.timedOut) await writeFile(hashFile, hash);
    if (!keep && !live.timedOut && shots) await writeFile(shotsFile, hash);
    return { live, here };
  } finally {
    await liveContext?.close();
  }
}

/** Each block's component, by id, from the stored page and the fragments it places: the live site's blocks don't say. */
/** MATCH-5: each block's look, by page and id, filled with the types. */
const storedLooks = new Map<string, Map<string, string>>();
/** DECISIONS 0166: the blocks whose root stands in for live's component inside Builder's wrapper, by page. */
const storedStandIns = new Map<string, Set<string>>();

/** A live page with each stand-in block measured by its one child, the component our root stands for. */
function asStandIns(live: Collected, ids: ReadonlySet<string> | undefined): Collected {
  if (!ids?.size) return live;
  return { ...live, blocks: live.blocks.map((block) => (ids.has(block.id) && block.only ? { ...block, box: block.only.box, ground: block.only.ground } : block)) };
}

async function storedTypes(): Promise<Map<string, Map<string, string>>> {
  const db = openReadOnly();
  try {
    const fragments = await readFragments(db);
    const out = new Map<string, Map<string, string>>();
    for (const page of fidelitySample) {
      // A page built into the site has no stored blocks (ROUTE-3).
      const { rows } = page.type ? await db.query<{ blocks: Block[] | null }>(`select blocks from ${table(page.type)} where stage = 'published' and path = $1`, [page.path]) : { rows: [] };
      const types = new Map<string, string>();
      const looks = new Map<string, string>();
      const standIns = new Set<string>();
      const seen = new Set<string>();
      const visit = (blocks: readonly Block[]) => {
        for (const block of walkBlocks(blocks)) {
          types.set(block.id, block.type);
          // Styles live drops leave the block as it is: only styles the stand-in rule rewrote make it one.
          const output = liveWrapperStyles(block);
          if (output && output !== block.styles) standIns.add(block.id);
          const look = lookOf(block);
          if (look) looks.set(block.id, look);
          const id = block.type === FRAGMENT ? block.props.fragment : undefined;
          if (typeof id === "string" && !seen.has(id)) {
            seen.add(id);
            visit(fragments.get(id) ?? []);
          }
        }
      };
      visit(rows[0]?.blocks ?? []);
      out.set(page.path, types);
      storedLooks.set(page.path, looks);
      storedStandIns.set(page.path, standIns);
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

/**
 * FID-17: where the run's time went, at the foot of report.md, and the run kept in timings.json; a run a quarter slower
 * than the last of its kind says so.
 */
async function reportTimes(began: number, kind: string) {
  const total = (performance.now() - began) / 1000;
  const file = join(outDir, "timings.json");
  const past = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { kind: string; total: number; at: string }[]) : [];
  const last = past.filter((run) => run.kind === kind).at(-1);
  const order = ["recording live pages", "build and start", "live side", "this site's side", "live: collect", "here: collect", "live: shots", "here: shots", "live: hover and focus", "here: hover and focus", "live: states", "here: states", "scoring and report"];
  const rows = order.filter((name) => phases.has(name)).map((name) => `- ${name}: ${Math.round(phases.get(name)!)} s`);
  const slower = last && total > last.total * 1.25 ? [``, `This ${kind} took ${Math.round(total)} s, more than a quarter longer than the last one (${Math.round(last.total)} s, ${last.at}).`] : [];
  const text = ["", "## Where the time went (FID-17)", "", `A ${kind}: ${Math.round(total)} s from start to report. The phases are summed over the pages, which are measured several at a time, and the sides' parts are within their side.`, "", ...rows, ...slower, ""].join("\n");
  await writeFile(join(outDir, "report.md"), (await readFile(join(outDir, "report.md"), "utf8")) + text);
  await writeFile(file, JSON.stringify([...past, { kind, total: Math.round(total), at: new Date().toISOString(), phases: Object.fromEntries([...phases].map(([name, seconds]) => [name, Math.round(seconds)])) }], null, 1));
  log(`${kind}: ${Math.round(total)} s. ${rows.map((row) => row.slice(2)).join("; ")}`);
}

let production: Production | undefined;
let browser: Browser | undefined;
let progress: Progress | undefined;
try {
  await mkdir(pagesDir, { recursive: true });
  await mkdir(hereHostsDir, { recursive: true });
  const measured = measuredPages();
  const whole = measured.length === fidelitySample.length;
  const runBegan = performance.now();
  const runKind = args["score-only"] ? "scoring only" : whole ? (args.save || args.shots ? "full run with shots" : "quick full run") : `partial run of ${measured.length} pages`;
  progress = new Progress(`fidelity ${runKind}`, args["score-only"] ? 0 : measured.length);
  progress.phase("recording live pages");
  const asked = args["no-record"] ? [] : await timed("recording live pages", () => recordMissing(measured.map((page) => page.path), args["refresh-live"] ?? [], log, args.why));
  browser = await chromium.launch({ headless: true });
  if (!args["score-only"]) {
    if (args["refresh-here"]) for (const page of measured) await rm(join(hereHostsDir, `${slug(page.path)}.har.zip`), { force: true });
    progress.phase("build and start");
    production = args.url ? undefined : await timed("build and start", () => startProduction({ name: "fidelity", port: toolPort(4652), build: !args["no-build"], env: { CMS_FIDELITY_MARKS: "1" } }));
    const base = (args.url ?? production!.url).replace(/\/+$/, "");
    const shots = Boolean(args.save || args.shots);
    const started = performance.now();
    const loads = new Map<string, { live: Load; here: Load }>();
    const run = async (pages: readonly SamplePage[], workers: number) => {
      let next = 0;
      await Promise.all(
        Array.from({ length: workers }, async () => {
          while (next < pages.length) {
            const page = pages[next++]!;
            log(`${next} of ${pages.length}: ${page.path}`);
            try {
              const began = performance.now();
              const load = await measurePage(browser!, base, page, shots);
              if (load) loads.set(page.path, load);
              const late = load ? (["live", "here"] as const).filter((side) => load[side].timedOut) : [];
              if (late.length) log(`  ${page.path}: ${late.join(" and ")} reached the limit (${Math.round((performance.now() - began) / 1000)} s)`);
            } catch (error) {
              log(`  couldn't measure ${page.path}: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
            }
            progress!.tick();
          }
        }),
      );
    };
    progress.phase("measuring pages");
    await run(measured, Number(args.workers));
    // A side that reached the limit is measured again, alone; if it still does, it isn't scored half-loaded.
    const slow = measured.filter((page) => loads.get(page.path)?.here.timedOut || loads.get(page.path)?.live.timedOut);
    if (slow.length > 0) {
      log(`again, alone: ${slow.length} page${slow.length === 1 ? "" : "s"} that reached the limit`);
      progress.phase("again, alone", measured.length + slow.length);
      progress.set(measured.length);
      await run(slow, 1);
    }
    for (const page of measured) {
      const load = loads.get(page.path);
      if (!load) continue;
      const excluded = load.here.timedOut || load.live.timedOut;
      if (excluded) log(`  left out, not loaded within ${LIMIT_MS / 1000} s: ${page.path}`);
      if ((load.here.refused ?? 0) > 0) log(`  ${page.path}: ${load.here.refused} requests to other hosts were refused: not answered when it was recorded, or not in its recording (--refresh-here records it again)`);
      await writeFile(join(pagesDir, slug(page.path), "loads.json"), JSON.stringify({ ...load, excluded }));
    }
    log(`Measured ${measured.length} page${measured.length === 1 ? "" : "s"} in ${Math.round((performance.now() - started) / 1000)} s, ${args.workers} at a time.`);
  }
  if (!args["no-score"]) {
    const types = await storedTypes();
    const results: PageResult[] = [];
    const recordings: Record<string, RecordingMeta> = {};
    const excluded: string[] = [];
    for (const page of fidelitySample) {
      const dir = recordingDir(liveRoot, page.path);
      if (hasRecording(dir)) recordings[page.path] = await readMeta(dir);
      // A page the live site doesn't answer has nothing to compare with; one that didn't load isn't scored half-loaded.
      if (recordings[page.path]?.status !== 200) continue;
      const loadsFile = join(pagesDir, slug(page.path), "loads.json");
      if (existsSync(loadsFile) && (JSON.parse(await readFile(loadsFile, "utf8")) as { excluded?: boolean }).excluded) {
        excluded.push(page.path);
        continue;
      }
      for (const width of WIDTHS) {
        const [livePath, herePath] = [fileOf(page.path, "live", width, "json"), fileOf(page.path, "here", width, "json")];
        if (!existsSync(livePath) || !existsSync(herePath)) continue;
        const live = JSON.parse(await readFile(livePath, "utf8")) as Collected;
        const here = JSON.parse(await readFile(herePath, "utf8")) as Collected;
        results.push({ path: page.path, ...(page.type ? { type: page.type } : {}), width, innerBoxes: [...new Set(here.blocks.filter((block) => block.inner).map((block) => block.name ?? block.id))], score: scorePage(asStandIns(live, storedStandIns.get(page.path)), here, types.get(page.path) ?? new Map(), RULES.filter((rule) => !rule.paths || rule.paths.includes(page.path))), variants: variantScores(asStandIns(live, storedStandIns.get(page.path)), here, types.get(page.path) ?? new Map(), storedLooks.get(page.path) ?? new Map(), RULES.filter((rule) => !rule.paths || rule.paths.includes(page.path))), states: { live: live.states ?? [], here: here.states ?? [] }, steps: { live: live.steps ?? [], here: here.steps ?? [] }, controls: live.controls ?? [], headerScroll: { live: live.headerScroll ?? null, here: here.headerScroll ?? null }, ...(width === 390 ? { sideways: { live: live.sideways, here: here.sideways } } : {}) });
      }
    }
    // Which sample pages hold each component and part, for --component and --part.
    const index: Record<string, string[]> = {};
    for (const result of results) for (const [name, tally] of Object.entries(result.score.components)) if ((tally.presence[1] > 0 || tally.instances > 0) && !index[name]?.includes(result.path)) (index[name] ??= []).push(result.path);
    await writeFile(indexFile, JSON.stringify(index));
    progress.phase("scoring and report");
    await timed("scoring and report", async () => writeReport({ outDir, pagesDir, results, recordings, asked, tokens: await tokenIndex(browser!), rules: RULES, sample: fidelitySample.map((page) => page.path), save: args.save, whole, excluded }));
    await reportTimes(runBegan, runKind.startsWith("partial") ? "partial run" : runKind);
    log(`Wrote ${join(outDir, "report.md")}.`);
  }
  progress.finish();
} finally {
  await browser?.close();
  await production?.stop();
}
