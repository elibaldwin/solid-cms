// CSSFILE-5: what the site's stylesheet costs a page, on a production build of this app over a copy of the full import
// (never cms_usafacts), for ISLAND-6's pages. "bun run stylesheet [label] [--no-build]" (through cms-guard). For each
// page: the HTML raw, gzip and brotli; the styles inline in it; the site's stylesheet file, if it links one; and what a
// browser fetches over the network on a first visit and as the page after the home page, with an empty cache before
// each. "--pages n" measures the first n only. The server sends what it sends (uncompressed here): text is counted as brotli would send it, as a CDN would,
// and everything else as it came. Numbers to .data/stylesheet-<label>.json.
import { chromium, type Page } from "@playwright/test";
import { createPostgresDb } from "@cms/core/postgres";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { settle, startProduction, toolPort } from "../production";

const database = process.env.DATABASE_URL ?? "";
if (!/\/cms_usafacts_[a-z0-9_]+$/.test(database)) throw new Error("Give DATABASE_URL a copy of the full import (cms_usafacts_<something>), never cms_usafacts.");
const args = process.argv.slice(2);
const label = args.find((arg) => !arg.startsWith("--") && !/^\d+$/.test(arg)) ?? "now";
const most = Number(args[args.indexOf("--pages") + 1]) || Infinity;
const data = join(resolve(import.meta.dir, "../.."), ".data");
await mkdir(data, { recursive: true });

const db = createPostgresDb(database, { max: 1 });
const first = async (sql: string) => (await db.query<{ path: string }>(sql)).rows[0]?.path;
const answers = '"cms_t_answer-page"';
const pages: { name: string; path: string | undefined }[] = [
  { name: "Home", path: "/" },
  { name: "An answer (Rhode Island, unemployment)", path: await first(`select path from ${answers} where stage = 'published' and path like '%unemployment%' and path like '%/rhode-island' order by length(path), path limit 1`) },
  { name: "An answer of the largest question", path: await first(`select path from ${answers} where stage = 'published' and question = (select question from ${answers} where stage = 'published' group by question order by count(*) desc limit 1) order by path limit 1`) },
  { name: "An answer that had no island (Adair County, IA, subsidized housing)", path: "/answers/how-many-people-live-in-subsidized-housing/county/adair-county-ia" },
  { name: "An explainer with a picker", path: await first(`select path from "cms_t_explanser-page" where stage = 'published' and title_picker = 'agency' and title_html like '%page-selector%' order by path limit 1`) },
  { name: "Sign-up", path: "/signup" },
  { name: "A tag index", path: await first(`select path from "cms_t_tag-index-page" where stage = 'published' order by path limit 1`) },
];
await db.close();

const kb = (bytes: number) => Math.round(bytes / 100) / 10;
const sizes = (text: string) => ({ raw: Buffer.byteLength(text), gzip: gzipSync(text).length, brotli: brotliCompressSync(Buffer.from(text)).length });
const TEXT = new Set(["Document", "Stylesheet", "Script", "XHR", "Fetch"]);

interface Fetched {
  requests: number;
  sent: number;
  css: number;
  cached: number;
}

/** What one navigation fetches over the network from this origin: requests, bytes as a CDN would send them, the stylesheets' share, and what came from the cache. */
async function fetches(page: Page, origin: string, go: () => Promise<unknown>): Promise<Fetched> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  const kinds = new Map<string, { type: string; url: string }>();
  const cachedIds = new Set<string>();
  const done: { id: string; length: number }[] = [];
  cdp.on("Network.requestWillBeSent", (event) => void kinds.set(event.requestId, { type: event.type ?? "Other", url: event.request.url }));
  cdp.on("Network.requestServedFromCache", (event) => void cachedIds.add(event.requestId));
  cdp.on("Network.responseReceived", (event) => {
    if (event.response.fromDiskCache || event.response.fromPrefetchCache || event.response.fromServiceWorker) cachedIds.add(event.requestId);
  });
  cdp.on("Network.loadingFinished", (event) => void done.push({ id: event.requestId, length: event.encodedDataLength }));
  await go();
  await settle(page, 30_000);
  const out: Fetched = { requests: 0, sent: 0, css: 0, cached: 0 };
  for (const { id, length } of done) {
    const kind = kinds.get(id);
    if (!kind || !kind.url.startsWith(origin)) continue;
    if (cachedIds.has(id)) {
      out.cached++;
      continue;
    }
    let bytes = length;
    if (TEXT.has(kind.type)) {
      const body = await cdp.send("Network.getResponseBody", { requestId: id }).catch(() => undefined);
      if (body && !body.base64Encoded) bytes = brotliCompressSync(Buffer.from(body.body)).length;
    }
    out.requests++;
    out.sent += bytes;
    if (kind.type === "Stylesheet") out.css += bytes;
  }
  await cdp.detach();
  return out;
}

const server = await startProduction({ name: "stylesheet", port: toolPort(4656), build: !args.includes("--no-build") });
const browser = await chromium.launch({ headless: true });
const rows: Record<string, unknown>[] = [];
let sheet: { href: string; raw: number; gzip: number; brotli: number } | undefined;
try {
  // Two pages at a time, each visit in a context of its own: what is counted is bytes, not time. Four at once passed 2 GB.
  const measure = async (each: (typeof pages)[number]): Promise<Record<string, unknown>> => {
    if (!each.path) return { page: each.name, missing: true };
    const html = await (await fetch(server.url + each.path, { headers: { "accept-encoding": "identity" } })).text();
    const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].reduce((sum, match) => sum + Buffer.byteLength(match[1]!), 0);
    const href = /<link rel="stylesheet" href="(\/[^"]+\.css)"/.exec(html)?.[1];
    if (href && !sheet) sheet = { href, ...sizes(await (await fetch(server.url + href)).text()) };
    const visit = async (before?: string) => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      if (before) {
        await page.goto(server.url + before);
        await settle(page, 30_000);
      }
      const fetched = await fetches(page, server.url, () => page.goto(server.url + each.path));
      await context.close();
      return fetched;
    };
    const firstVisit = await visit();
    const second = await visit(each.path === "/" ? pages[1]!.path : "/");
    return { page: each.name, path: each.path, html: sizes(html), inline, firstVisit, second };
  };
  const chosen = pages.slice(0, most);
  for (let at = 0; at < chosen.length; at += 2) rows.push(...(await Promise.all(chosen.slice(at, at + 2).map(measure))));
} finally {
  await browser.close();
  await server.stop();
}

const result = { label, at: new Date().toISOString(), sheet, rows };
await writeFile(join(data, `stylesheet-${label}.json`), JSON.stringify(result, null, 2));
console.log(sheet ? `The stylesheet file: ${kb(sheet.raw)} kB raw, ${kb(sheet.gzip)} gzip, ${kb(sheet.brotli)} brotli.` : "No stylesheet file: the styles are inline.");
console.log("| Page | HTML, raw / gzip / brotli kB | Inline styles kB | First visit: requests / kB sent (CSS) | After the home page: requests / kB sent (CSS), from cache |");
console.log("|---|--:|--:|--:|--:|");
for (const row of rows as { page: string; html: { raw: number; gzip: number; brotli: number }; inline: number; firstVisit: Fetched; second: Fetched; missing?: boolean }[]) {
  if (row.missing) console.log(`| ${row.page} | not found |`);
  else console.log(`| ${row.page} | ${kb(row.html.raw)} / ${kb(row.html.gzip)} / ${kb(row.html.brotli)} | ${kb(row.inline)} | ${row.firstVisit.requests} / ${kb(row.firstVisit.sent)} (${kb(row.firstVisit.css)}) | ${row.second.requests} / ${kb(row.second.sent)} (${kb(row.second.css)}), ${row.second.cached} |`);
}
