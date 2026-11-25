import type { Browser, BrowserContext, Page } from "@playwright/test";
import { copyFileSync, existsSync, mkdtempSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { hostOfUrl, settle } from "../production";

// FID-13: the live site is recorded once and replayed. The first time a page is needed, it is loaded from the live
// site and everything it fetched (the document, styles, scripts, fonts, images and frames, at both widths) is kept as a
// HAR archive; every later measurement loads it from that archive, with every request that isn't in it refused, so
// nothing reaches the network. A page is recorded again only by naming it.

export const LIVE = "https://usafacts.org";
export const WIDTHS = [1280, 390] as const;
// Services the live pages call that have nothing to do with how they look: analytics, telemetry, ads, sign-up, chat
// and consent. They're never asked, so they aren't in a recording either.
export const HELD_BACK = /(^|\.)(googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com|posthog\.com|klaviyo\.com|kmail-lists\.com|termly\.io|datadoghq\.com|datadoghq\.eu|podscribe\.com|facebook\.com|facebook\.net|linkedin\.com|licdn\.com|ads-twitter\.com|analytics\.twitter\.com|hotjar\.com|clarity\.ms|bat\.bing\.com|segment\.com|segment\.io|tiktok\.com|ipapi\.co|ipinfo\.io|sentry\.io|newrelic\.com|nr-data\.net|vercel-insights\.com)$/i;
/** Calls on hosts a page needs that only report what the reader did: refused like the services above, and not counted. */
export const HELD_BACK_PATHS = /^https:\/\/(cdn\.builder\.io\/api\/v1\/track|usafacts\.org\/cdn-cgi\/rum|www\.youtube\.com\/(youtubei\/v1\/(log_event|att\/)|generate_204)|jnn-pa\.googleapis\.com\/)/;
/** The consent banner is hidden, never answered. */
export const HIDE_CONSENT = "#termly-code-snippet-support, [class*='termly-styles-root'], [id^='termly-'], [class^='termly-styles'] { display: none !important; }";

export const slug = (path: string) => {
  const base = path === "/" ? "home" : path.slice(1).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 90);
  const hash = [...path].reduce((sum, character) => (Math.imul(sum, 31) + character.charCodeAt(0)) >>> 0, 7).toString(36);
  return `${base}-${hash}`;
};

export interface RecordingMeta {
  path: string;
  url: string;
  /** When the live site was asked. */
  at: string;
  status: number | null;
  error?: string;
  heldBack: string[];
  requests: number;
}

/** A plain desktop Chrome, the same on both sides, that says nothing about who runs it. */
export const contextOptions = (browser: Browser) => {
  const major = browser.version().split(".")[0];
  return {
    userAgent: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`,
    locale: "en-US",
    timezoneId: "America/New_York",
    deviceScaleFactor: 1,
    viewport: { width: WIDTHS[0], height: 900 },
    serviceWorkers: "block" as const,
  };
};

export const recordingDir = (root: string, path: string) => join(root, slug(path));
const harOf = (dir: string) => join(dir, "page.har.zip");
export const hasRecording = (dir: string) => existsSync(harOf(dir)) && existsSync(join(dir, "meta.json"));
export const readMeta = async (dir: string): Promise<RecordingMeta> => JSON.parse(await readFile(join(dir, "meta.json"), "utf8")) as RecordingMeta;

/**
 * The page's walk, the same when it is recorded and when it is replayed, so a replay asks for what the recording got:
 * loaded at the first width and scrolled through, then at each other width.
 */
export async function walk(page: Page, url: string, each: (width: number) => Promise<void>, options: { limitMs?: number; hideConsent?: boolean; dwellMs?: number; quietMs?: number } = {}): Promise<{ status: number | null; timedOut: boolean }> {
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
  if (options.hideConsent) await page.addStyleTag({ content: HIDE_CONSENT });
  let timedOut = false;
  for (const width of WIDTHS) {
    if (width !== WIDTHS[0]) await page.setViewportSize({ width, height: 844 });
    else await page.setViewportSize({ width, height: 900 });
    // A page fetched over the network dwells at each screenful until it is quiet; one replayed has nothing to wait for.
    const settled = await settle(page, options.limitMs ?? 40_000, { dwellMs: options.dwellMs ?? 400, quietMs: options.quietMs });
    timedOut ||= settled.timedOut;
    // Collected at the top of the page, once what moves there has stopped: the live header slides away as the page
    // scrolls and back at the top, and caught mid-way it is measured out of place. A carousel that turns for ever isn't
    // waited for.
    await page.evaluate(() => scrollTo(0, 0));
    await page
      .waitForFunction(
        () =>
          [...document.querySelectorAll("header")].every((header) => !header.checkVisibility() || header.getBoundingClientRect().height === 0 || header.getBoundingClientRect().top >= -1) &&
          document.getAnimations().every((animation) => animation.playState !== "running" || animation.effect?.getComputedTiming().iterations === Infinity),
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {});
    await each(width);
  }
  return { status: response?.status() ?? null, timedOut };
}

/** Records a page of a site into `dir`: asks the site once, with what has nothing to do with the look held back. */
export async function record(browser: Browser, base: string, path: string, dir: string, each: (page: Page, width: number) => Promise<void> = async () => {}): Promise<RecordingMeta> {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const heldBack = new Set<string>();
  let requests = 0;
  const context = await browser.newContext({ ...contextOptions(browser), recordHar: { path: harOf(dir), content: "attach", mode: "full" } });
  await context.route("**/*", async (route) => {
    const host = hostOfUrl(route.request().url());
    if (host && HELD_BACK.test(host)) {
      heldBack.add(host);
      await route.abort("blockedbyclient");
    } else {
      requests++;
      await route.continue();
    }
  });
  const meta: RecordingMeta = { path, url: base + path, at: new Date().toISOString(), status: null, heldBack: [], requests: 0 };
  try {
    const page = await context.newPage();
    const walked = await walk(page, base + path, (width) => each(page, width), { hideConsent: true });
    meta.status = walked.status;
  } catch (error) {
    meta.error = error instanceof Error ? error.message.split("\n")[0]! : String(error);
  } finally {
    await context.close();
  }
  meta.heldBack = [...heldBack].sort();
  meta.requests = requests;
  await writeFile(join(dir, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
  return meta;
}

/**
 * Where a recorded address ended after its redirects. A replay goes there directly: Playwright's replay of a redirect
 * to an address with a query never finishes navigating.
 */
export function finalUrl(dir: string, url: string): string {
  const unzip = Bun.spawnSync(["unzip", "-p", harOf(dir), "har.har"]);
  if (unzip.exitCode !== 0) return url;
  const entries = (JSON.parse(unzip.stdout.toString()) as { log: { entries: { request: { url: string }; response: { status: number; redirectURL?: string } }[] } }).log.entries;
  let at = url;
  for (let hops = 0; hops < 10; hops++) {
    const entry = entries.find((each) => each.request.url === at && each.response.status >= 300 && each.response.status < 400 && each.response.redirectURL);
    if (!entry) return at;
    at = new URL(entry.response.redirectURL!, at).href;
  }
  return at;
}

/**
 * The archive a replay reads: a copy of the recording without the requests that got no answer while it was made (an
 * image the host never answered, a request cut off as the page closed). Playwright's replay holds such a request open
 * for ever; without it, the request is refused at once, as a failed one is. The recording itself is kept as it is.
 */
export function replayable(har: string): string {
  const copy = har.replace(/\.har\.zip$/, ".replay.har.zip");
  if (existsSync(copy) && statSync(copy).mtimeMs >= statSync(har).mtimeMs) return copy;
  const unzip = Bun.spawnSync(["unzip", "-p", har, "har.har"]);
  if (unzip.exitCode !== 0) return har;
  const parsed = JSON.parse(unzip.stdout.toString()) as { log: { entries: { response: { status: number } }[] } };
  parsed.log.entries = parsed.log.entries.filter((entry) => entry.response.status > 0);
  const scratch = mkdtempSync(join(tmpdir(), "fidelity-har-"));
  try {
    writeFileSync(join(scratch, "har.har"), JSON.stringify(parsed));
    copyFileSync(har, `${copy}.part`);
    if (Bun.spawnSync(["zip", "-q", "-j", `${copy}.part`, join(scratch, "har.har")]).exitCode !== 0) return har;
    renameSync(`${copy}.part`, copy);
    return copy;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** A context that answers every request from a recording, and refuses whatever isn't in it: the network stays closed. */
export async function replayContext(browser: Browser, dir: string): Promise<BrowserContext> {
  const context = await browser.newContext(contextOptions(browser));
  await context.routeFromHAR(replayable(harOf(dir)), { notFound: "abort" });
  // What was held back when the page was recorded is held back again: the archive keeps it as a request with no answer.
  await context.route((url) => HELD_BACK.test(url.hostname), (route) => route.abort("blockedbyclient"));
  return context;
}
