import { chromium, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import sharp, { type OverlayOptions } from "sharp";
import { sample, type SamplePage } from "../src/measuring/sample";
import { liveRoot } from "./fidelity/live";
import { finalUrl, hasRecording, readMeta, recordingDir, replayContext } from "./fidelity/record";
import { settle, startProduction, toolPort, type Production } from "./production";

// SIDE-2: full-page shots of the sample (src/measuring/sample.ts) here and on usafacts.org, at 1280 and 390 wide, and a page to
// flip between them: .data/side-by-side/index.html. usafacts.org's shots are taken from the fidelity tool's recordings
// (FID-13), with the network closed: the live site is never asked here. `bun run fidelity --refresh-live <path>` records
// a page again. Each page is loaded once and shot at both widths, here as there.
//   bun run side-by-side                               builds, serves the build on the import, and shoots
//   bun run side-by-side --url http://localhost:4600   shoots a server that is already running
//   bun run side-by-side --no-build --only /answers/   only the sample paths that contain the text
//   bun run side-by-side --here-only                   leaves usafacts.org alone
//   bun run side-by-side --first /a,/b                 shoots these first and lists them first; a path the sample
//                                                      doesn't hold is added for this run only (no recording, no live)

const { values: args } = parseArgs({
  options: {
    url: { type: "string" },
    "no-build": { type: "boolean", default: false },
    port: { type: "string" },
    only: { type: "string" },
    "here-only": { type: "boolean", default: false },
    first: { type: "string" },
  },
});
const LIVE = "https://usafacts.org";
const WIDTHS = [1280, 390] as const;
const app = resolve(import.meta.dir, "..");
const outDir = join(app, ".data/side-by-side");
// The consent banner is hidden for the shot, never answered.
const HIDE_CONSENT = "#termly-code-snippet-support, [class*='termly-styles-root'], [id^='termly-'], [class^='termly-styles'] { display: none !important; }";

interface Shot {
  file?: string;
  status: number | null;
  error?: string;
  timedOut: boolean;
  ms: number;
}
/** What a page weighed when it loaded, in transferred bytes: its HTML, stylesheets and scripts, other sites' too (PERF-2). */
interface Weight {
  html: number;
  css: number;
  script: number;
  requests: number;
}
interface Taken {
  weight?: Weight;
  at: string;
  shots: Record<string, Shot>;
  heldBack: string[];
}
type Results = Record<string, Taken>;

const slug = (path: string) => {
  const base = path === "/" ? "home" : path.slice(1).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 90);
  const hash = [...path].reduce((sum, character) => (Math.imul(sum, 31) + character.charCodeAt(0)) >>> 0, 7).toString(36);
  return `${base}-${hash}`;
};
const readResults = async (side: string): Promise<Results> => {
  const path = join(outDir, side, "results.json");
  return existsSync(path) ? (JSON.parse(await readFile(path, "utf8")) as Results) : {};
};
const firstPaths = (args.first ?? "").split(",").map((path) => path.trim()).filter(Boolean);
const ordered: readonly SamplePage[] = [
  ...firstPaths.map((path) => sample.find((page) => page.path === path) ?? { type: "asked", path, note: "asked for first; not in the fixed sample, so for this run only" }),
  ...sample.filter((page) => !firstPaths.includes(page.path)),
];
const paths = ordered.filter((page) => !args.only || page.path.includes(args.only));
const here = await readResults("here");
const live = await readResults("live");
const wantLive = args["here-only"] ? [] : paths;

async function shoot(context: BrowserContext, side: "here" | "live", url: string, path: string, heldBack: ReadonlySet<string> = new Set()): Promise<Taken> {
  const page = await context.newPage();
  const shots: Record<string, Shot> = {};
  let status: number | null = null;
  // PERF-2: each response's transferred size, by kind, until the shots are taken.
  const weight: Weight = { html: 0, css: 0, script: 0, requests: 0 };
  const sized: Promise<void>[] = [];
  page.on("requestfinished", (request) => {
    sized.push(
      (async () => {
        const sizes = await request.sizes().catch(() => undefined);
        const bytes = sizes ? sizes.responseBodySize + sizes.responseHeadersSize : 0;
        weight.requests += 1;
        const kind = request.resourceType();
        if (kind === "document" && request.frame() === page.mainFrame()) weight.html += bytes;
        else if (kind === "stylesheet") weight.css += bytes;
        else if (kind === "script") weight.script += bytes;
      })(),
    );
  });
  const started = performance.now();
  try {
    await page.setViewportSize({ width: WIDTHS[0], height: 900 });
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    status = response?.status() ?? null;
    if (side === "live") await page.addStyleTag({ content: HIDE_CONSENT });
    for (const width of WIDTHS) {
      const began = performance.now();
      if (width !== WIDTHS[0]) await page.setViewportSize({ width, height: 844 });
      const { timedOut } = await settle(page, 40_000, { dwellMs: 400 });
      const file = `${side}/${slug(path)}-${width}.jpg`;
      await writeFile(join(outDir, file), await fullPage(page));
      shots[width] = { file, status, timedOut, ms: Math.round(performance.now() - (width === WIDTHS[0] ? started : began)) };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message.split("\n")[0]! : String(error);
    for (const width of WIDTHS) shots[width] ??= { status, error: message, timedOut: /timeout/i.test(message), ms: Math.round(performance.now() - started) };
  } finally {
    await Promise.all(sized);
    await page.close().catch(() => {});
  }
  return { at: new Date().toISOString(), shots, heldBack: [...heldBack].sort(), weight };
}

/**
 * A full-page shot with every frame drawn. Chromium paints a frame from another site only while it is in view, so the
 * shot of the whole page has blanks where the charts are: each frame is shot in view and laid over its place.
 */
async function fullPage(page: Page): Promise<Buffer> {
  const base = await page.screenshot({ fullPage: true, type: "png", timeout: 60_000 });
  const { width, height } = await sharp(base).metadata();
  const layers: OverlayOptions[] = [];
  for (const frame of await page.locator("iframe").all()) {
    const box = await frame.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { x: Math.round(rect.left + scrollX), y: Math.round(rect.top + scrollY), width: Math.round(rect.width), height: Math.round(rect.height), shown: getComputedStyle(element).visibility !== "hidden" };
    });
    if (!box.shown || box.width < 2 || box.height < 2 || box.x >= width || box.y >= height) continue;
    await frame.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(600);
    const shot = await frame.screenshot({ type: "png", timeout: 15_000 }).catch(() => undefined);
    if (!shot) continue;
    const fits = { width: Math.min(box.width, width - box.x), height: Math.min(box.height, height - box.y) };
    const meta = await sharp(shot).metadata();
    const input = await sharp(shot).extract({ left: 0, top: 0, width: Math.min(fits.width, meta.width), height: Math.min(fits.height, meta.height) }).png().toBuffer();
    layers.push({ input, left: Math.max(0, box.x), top: Math.max(0, box.y) });
  }
  await page.evaluate(() => scrollTo(0, 0));
  return sharp(base).composite(layers).jpeg({ quality: 80 }).toBuffer();
}

let production: Production | undefined;
let browser: Browser | undefined;
try {
  await mkdir(join(outDir, "here"), { recursive: true });
  await mkdir(join(outDir, "live"), { recursive: true });
  production = args.url ? undefined : await startProduction({ name: "side-by-side", port: args.port ? Number(args.port) : toolPort(4651), build: !args["no-build"] });
  const base = (args.url ?? production!.url).replace(/\/+$/, "");
  browser = await chromium.launch({ headless: true });
  // A plain desktop Chrome, the same on both sides, that says nothing about who runs it.
  const major = browser.version().split(".")[0];
  const userAgent = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
  const context = await browser.newContext({ userAgent, locale: "en-US", timezoneId: "America/New_York", deviceScaleFactor: 1 });
  const queue: Promise<void>[] = [];
  // usafacts.org one page at a time; this app two at a time, beside it.
  queue.push(
    (async () => {
      for (const [index, page] of wantLive.entries()) {
        const dir = recordingDir(liveRoot, page.path);
        if (!hasRecording(dir)) {
          console.error(`usafacts.org ${index + 1} of ${wantLive.length}: ${page.path} has no recording; \`bun run fidelity\` makes it`);
          continue;
        }
        console.error(`usafacts.org ${index + 1} of ${wantLive.length}: ${page.path}, from its recording`);
        const meta = await readMeta(dir);
        const replay = await replayContext(browser!, dir);
        try {
          live[page.path] = { ...(await shoot(replay, "live", finalUrl(dir, LIVE + page.path), page.path, new Set(meta.heldBack))), at: meta.at };
        } finally {
          await replay.close();
        }
        await writeFile(join(outDir, "live/results.json"), `${JSON.stringify(live, null, 2)}\n`);
      }
    })(),
  );
  let next = 0;
  for (let worker = 0; worker < 2; worker++) {
    queue.push(
      (async () => {
        while (next < paths.length) {
          const page = paths[next++]!;
          console.error(`here: ${page.path}`);
          here[page.path] = await shoot(context, "here", base + page.path, page.path);
        }
      })(),
    );
  }
  await Promise.all(queue);
  await writeFile(join(outDir, "here/results.json"), `${JSON.stringify(here, null, 2)}\n`);
  await context.close();
} finally {
  await browser?.close();
  await production?.stop();
}

const entries = ordered.map((page) => ({ ...page, here: here[page.path] ?? null, live: live[page.path] ?? null }));
const failed = (shot: Shot | undefined) => !shot || !shot.file || shot.status !== 200;
const failures = entries.flatMap((entry) =>
  (["here", "live"] as const).flatMap((side) =>
    WIDTHS.filter((width) => failed(entry[side]?.shots[width])).map((width) => ({ path: entry.path, side, width, shot: entry[side]?.shots[width] })),
  ),
);
await writeFile(join(outDir, "index.html"), indexPage(entries));
// PERF-2: each sample page's weight here and on usafacts.org, side by side.
const kb = (bytes: number | undefined) => (bytes === undefined ? "–" : (bytes / 1024).toFixed(0));
const weights = [
  "| Path | HTML here | HTML live | CSS here | CSS live | Script here | Script live |",
  "|---|--:|--:|--:|--:|--:|--:|",
  ...entries.map((each) => `| ${each.path} | ${kb(each.here?.weight?.html)} | ${kb(each.live?.weight?.html)} | ${kb(each.here?.weight?.css)} | ${kb(each.live?.weight?.css)} | ${kb(each.here?.weight?.script)} | ${kb(each.live?.weight?.script)} |`),
];
await writeFile(join(outDir, "weights.md"), `Transferred KB at load, ${new Date().toISOString().slice(0, 10)} (PERF-2).\n\n${weights.join("\n")}\n`);
console.log(
  `Side by side: ${entries.length} pages at ${WIDTHS.join(" and ")} wide, usafacts.org from its recordings, with nothing asked of it. ${failures.length ? `${failures.length} shots failed or got a status other than 200:\n${failures.map((each) => `- ${each.side === "here" ? "this build" : "usafacts.org"}, ${each.width}: ${each.path}: ${each.shot?.error ?? (each.shot ? `status ${each.shot.status}` : "not taken")}`).join("\n")}` : "Every shot answered 200."}\nOpen ${join(outDir, "index.html")}`,
);

function indexPage(data: typeof entries): string {
  const json = JSON.stringify({ widths: WIDTHS, entries: data }).replace(/</g, "\\x3c");
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Side by side</title>
<style>
  :root { color-scheme: light dark; font: 14px/1.4 system-ui, sans-serif; }
  body { margin: 0; }
  header { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; padding: 10px 16px; background: Canvas; border-bottom: 1px solid color-mix(in srgb, CanvasText 20%, transparent); }
  header p { margin: 0; flex-basis: 100%; }
  [role=group] { display: inline-flex; }
  button, select { font: inherit; padding: 4px 10px; }
  button[aria-pressed=true] { font-weight: 600; outline: 2px solid Highlight; outline-offset: -2px; }
  select { max-width: 52ch; }
  .failed { color: #c62828; font-weight: 600; }
  .muted { opacity: .7; }
  main { display: flex; justify-content: center; padding: 16px; }
  main img { display: block; box-shadow: 0 0 0 1px color-mix(in srgb, CanvasText 20%, transparent); }
  main [hidden] { display: none; }
  .missing { padding: 48px; border: 1px dashed; }
  details { flex-basis: 100%; }
  details li { cursor: pointer; }
</style>
<header>
  <button id="prev" title="Previous page (Left arrow)">Previous</button>
  <select id="pick" aria-label="Page"></select>
  <button id="next" title="Next page (Right arrow)">Next</button>
  <span id="count" class="muted"></span>
  <span role="group" aria-label="Width" id="widths"></span>
  <span role="group" aria-label="Site">
    <button data-side="here" title="Flip (Space)">This build</button>
    <button data-side="live" title="Flip (Space)">usafacts.org</button>
  </span>
  <p id="note"></p>
  <p id="status"></p>
  <details id="failures"><summary></summary><ul></ul></details>
  <p class="muted">Left and right arrows: page · Space: flip · W: width</p>
</header>
<main><img id="img-here" alt="This build"><img id="img-live" alt="usafacts.org"><div class="missing" id="missing" hidden></div></main>
<script>
const { widths, entries } = ${json};
const state = { index: 0, width: widths[0], side: "here" };
const hash = new URLSearchParams(location.hash.slice(1));
if (hash.has("i")) state.index = Math.min(entries.length - 1, Math.max(0, Number(hash.get("i")) || 0));
if (widths.includes(Number(hash.get("w")))) state.width = Number(hash.get("w"));
if (hash.get("s") === "live") state.side = "live";
const byId = (id) => document.getElementById(id);
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const shotOf = (entry, side, width) => entry[side]?.shots?.[width];
const bad = (shot) => !shot || !shot.file || shot.status !== 200;
const describe = (shot) => !shot ? "not taken" : shot.error ? "couldn't load: " + shot.error : (shot.status === 200 ? "200" : "status " + shot.status) + (shot.timedOut ? ", shot at the time limit" : "");
const siteName = (side) => side === "here" ? "This build" : "usafacts.org";
for (const [index, entry] of entries.entries()) {
  const failed = widths.some((w) => bad(shotOf(entry, "here", w)) || bad(shotOf(entry, "live", w)));
  byId("pick").add(new Option((index + 1) + ". " + entry.path + (failed ? "  (failed)" : ""), String(index)));
}
for (const width of widths) {
  const button = document.createElement("button");
  button.dataset.width = width;
  button.textContent = width;
  byId("widths").append(button);
}
const failures = entries.flatMap((entry, index) => ["here", "live"].flatMap((side) => widths.filter((w) => bad(shotOf(entry, side, w))).map((w) => ({ index, side, w, text: entry.path + " · " + siteName(side) + " · " + w + ": " + describe(shotOf(entry, side, w)) }))));
byId("failures").hidden = failures.length === 0;
byId("failures").querySelector("summary").textContent = failures.length === 1 ? "1 shot failed" : failures.length + " shots failed";
for (const failure of failures) {
  const item = document.createElement("li");
  item.textContent = failure.text;
  item.onclick = () => { Object.assign(state, { index: failure.index, side: failure.side, width: failure.w }); render(); };
  byId("failures").querySelector("ul").append(item);
}
const src = (entry, side, width) => { const shot = shotOf(entry, side, width); return shot && shot.file ? shot.file + "?" + encodeURIComponent(entry[side].at) : ""; };
function render() {
  const entry = entries[state.index];
  byId("pick").value = String(state.index);
  byId("count").textContent = (state.index + 1) + " of " + entries.length;
  byId("note").textContent = entry.type + " · " + entry.note;
  const parts = ["here", "live"].map((side) => {
    const shot = shotOf(entry, side, state.width);
    const held = side === "live" && entry.live?.heldBack?.length ? " (held back: " + entry.live.heldBack.join(", ") + ")" : "";
    return '<span class="' + (bad(shot) ? "failed" : "") + '">' + siteName(side) + ": " + escape(describe(shot)) + "</span>" + escape(held);
  });
  byId("status").innerHTML = parts.join(" · ") + ' · <a href="https://usafacts.org' + escape(entry.path) + '" target="_blank" rel="noreferrer">Open on usafacts.org</a>';
  for (const side of ["here", "live"]) {
    const img = byId("img-" + side);
    const url = src(entry, side, state.width);
    if (img.getAttribute("src") !== url) url ? img.setAttribute("src", url) : img.removeAttribute("src");
    img.width = state.width;
    img.hidden = side !== state.side || !url;
  }
  const missing = !src(entry, state.side, state.width);
  byId("missing").hidden = !missing;
  byId("missing").textContent = missing ? "No shot: " + describe(shotOf(entry, state.side, state.width)) : "";
  for (const button of document.querySelectorAll("[data-side]")) button.setAttribute("aria-pressed", String(button.dataset.side === state.side));
  for (const button of document.querySelectorAll("[data-width]")) button.setAttribute("aria-pressed", String(Number(button.dataset.width) === state.width));
  history.replaceState(null, "", "#i=" + state.index + "&w=" + state.width + "&s=" + state.side);
  const ahead = entries[state.index + 1];
  if (ahead) for (const side of ["here", "live"]) { const url = src(ahead, side, state.width); if (url) new Image().src = url; }
}
const go = (delta) => { const index = state.index + delta; if (index >= 0 && index < entries.length) { state.index = index; scrollTo(0, 0); render(); } };
byId("prev").onclick = () => go(-1);
byId("next").onclick = () => go(1);
byId("pick").onchange = (event) => { state.index = Number(event.target.value); scrollTo(0, 0); render(); };
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button?.dataset.side) { state.side = button.dataset.side; render(); }
  if (button?.dataset.width) { state.width = Number(button.dataset.width); render(); }
});
document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
  else if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
  else if (event.key === " ") { event.preventDefault(); state.side = state.side === "here" ? "live" : "here"; render(); }
  else if (event.key === "w" || event.key === "W") { state.width = widths[(widths.indexOf(state.width) + 1) % widths.length]; render(); }
});
render();
</script>
</html>
`;
}
