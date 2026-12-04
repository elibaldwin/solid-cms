// TYPED-1: what a page sends once the client script is no longer only for pages with islands, on a production build
// of this app over a copy of the full import (never cms_usafacts). "bun run client-entry [label] [--no-build]
// [--sample n]" (through cms-guard). Two parts: the share of published pages that send no client script, from a sample
// of each page type (every page of a type with up to n, else n of them in a fixed order; 300 by default), weighted by
// type; and for a page of each kind, the HTML raw, gzip and brotli, and what a browser fetches over the network on a
// first visit and as the page after the home page, with an empty cache before each. Text is counted as brotli would
// send it. Numbers to .data/client-entry-<label>.json.
import { chromium, type Page } from "@playwright/test";
import { createPostgresDb } from "@cms/core/postgres";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { publicPageTypes, table } from "../stored";
import { settle, startProduction, toolPort } from "../production";

const database = process.env.DATABASE_URL ?? "";
if (!/\/cms_usafacts_[a-z0-9_]+$/.test(database)) throw new Error("Give DATABASE_URL a copy of the full import (cms_usafacts_<something>), never cms_usafacts.");
const args = process.argv.slice(2);
const label = args.find((arg) => !arg.startsWith("--") && !/^\d+$/.test(arg)) ?? "now";
const perType = args.includes("--sample") ? Number(args[args.indexOf("--sample") + 1]) : 300;
const data = join(resolve(import.meta.dir, "../.."), ".data");
await mkdir(data, { recursive: true });

const db = createPostgresDb(database, { max: 1 });
const first = async (sql: string) => (await db.query<{ path: string }>(sql)).rows[0]?.path;
const answers = '"cms_t_answer-page"';
const articles = '"cms_t_article-page"';
const pages: { name: string; path: string | undefined }[] = [
  { name: "Home", path: "/" },
  { name: "An answer (Rhode Island, unemployment)", path: await first(`select path from ${answers} where stage = 'published' and path like '%unemployment%' and path like '%/rhode-island' order by length(path), path limit 1`) },
  { name: "An explainer with a picker", path: await first(`select path from "cms_t_explanser-page" where stage = 'published' and title_picker = 'agency' and title_html like '%page-selector%' order by path limit 1`) },
  { name: "An article", path: await first(`select path from ${articles} where stage = 'published' and content_format is distinct from 'viz-lab-page' order by path limit 1`) },
  { name: "A viz lab article with a grey banner", path: await first(`select path from ${articles} where stage = 'published' and content_format = 'viz-lab-page' and (viz_banner -> 'heroViz' ->> 'show') = 'true' order by path limit 1`) },
  { name: "A report (basic page)", path: "/reports/state-of-the-union/budget" },
  { name: "A guide", path: await first(`select path from "cms_t_guide-page" where stage = 'published' order by path limit 1`) },
  { name: "A tag index", path: await first(`select path from "cms_t_tag-index-page" where stage = 'published' order by path limit 1`) },
  { name: "Guides and reports", path: "/guides-and-reports" },
  { name: "Sign-up", path: "/signup" },
  { name: "Not found", path: "/m84-no-such-page" },
];
const sample: { type: string; published: number; paths: string[] }[] = [];
for (const type of publicPageTypes()) {
  const published = Number((await db.query<{ n: string }>(`select count(*) as n from ${table(type)} where stage = 'published'`)).rows[0]?.n ?? 0);
  const paths = (await db.query<{ path: string }>(`select path from ${table(type)} where stage = 'published' and path is not null order by md5(entry_id || 'm84') limit ${perType}`)).rows.map((row) => row.path);
  sample.push({ type, published, paths });
}
await db.close();

const kb = (bytes: number) => Math.round(bytes / 100) / 10;
const sizes = (text: string) => ({ raw: Buffer.byteLength(text), gzip: gzipSync(text).length, brotli: brotliCompressSync(Buffer.from(text)).length });
const TEXT = new Set(["Document", "Stylesheet", "Script", "XHR", "Fetch"]);

interface Fetched {
  requests: number;
  sent: number;
  js: number;
  cached: number;
}

/** What one navigation fetches over the network from this origin: requests, bytes as a CDN would send them, the scripts' share, and what came from the cache. */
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
  const out: Fetched = { requests: 0, sent: 0, js: 0, cached: 0 };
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
    if (kind.type === "Script") out.js += bytes;
  }
  await cdp.detach();
  return out;
}


const server = await startProduction({ name: "client-entry", port: toolPort(4657), build: !args.includes("--no-build") });
const browser = await chromium.launch({ headless: true });
const rows: Record<string, unknown>[] = [];
const counted: { type: string; published: number; sampled: number; noScript: number; failed: number }[] = [];
try {
  for (const each of sample) {
    let noScript = 0;
    let failed = 0;
    for (let at = 0; at < each.paths.length; at += 4) {
      await Promise.all(
        each.paths.slice(at, at + 4).map(async (path) => {
          const response = await fetch(server.url + path, { redirect: "manual" });
          const html = await response.text();
          if (response.status !== 200) failed++;
          else if (!html.includes('id="cms-entry"')) noScript++;
        }),
      );
    }
    counted.push({ type: each.type, published: each.published, sampled: each.paths.length, noScript, failed });
    console.error(`${each.type}: ${noScript} of ${each.paths.length} with no client script`);
  }
  const measure = async (each: (typeof pages)[number]): Promise<Record<string, unknown>> => {
    if (!each.path) return { page: each.name, missing: true };
    const response = await fetch(server.url + each.path, { headers: { "accept-encoding": "identity" } });
    const html = await response.text();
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
    return { page: each.name, path: each.path, status: response.status, entry: html.includes('id="cms-entry"'), html: sizes(html), firstVisit, second };
  };
  for (let at = 0; at < pages.length; at += 2) rows.push(...(await Promise.all(pages.slice(at, at + 2).map(measure))));
} finally {
  await browser.close();
  await server.stop();
}

const total = counted.reduce((sum, each) => sum + each.published, 0);
const estimate = counted.reduce((sum, each) => sum + (each.sampled ? (each.noScript / each.sampled) * each.published : 0), 0);
const result = { label, at: new Date().toISOString(), counted, total, estimate: Math.round(estimate), rows };
await writeFile(join(data, `client-entry-${label}.json`), JSON.stringify(result, null, 2));
console.log(`Published pages with no client script: about ${Math.round(estimate)} of ${total}, from ${counted.reduce((sum, each) => sum + each.sampled, 0)} sampled.`);
console.log("| Type | Published | Sampled | No client script | Not 200 |");
console.log("|---|--:|--:|--:|--:|");
for (const each of counted) console.log(`| ${each.type} | ${each.published} | ${each.sampled} | ${each.noScript} | ${each.failed} |`);
console.log("| Page | Entry | HTML, raw / gzip / brotli kB | First visit: requests / kB sent (JS) | After the home page: requests / kB sent (JS), from cache |");
console.log("|---|---|--:|--:|--:|");
for (const row of rows as { page: string; entry: boolean; status: number; html: { raw: number; gzip: number; brotli: number }; firstVisit: Fetched; second: Fetched; missing?: boolean }[]) {
  if (row.missing) console.log(`| ${row.page} | not found |`);
  else console.log(`| ${row.page}${row.status === 200 ? "" : ` (${row.status})`} | ${row.entry ? "yes" : "no"} | ${kb(row.html.raw)} / ${kb(row.html.gzip)} / ${kb(row.html.brotli)} | ${row.firstVisit.requests} / ${kb(row.firstVisit.sent)} (${kb(row.firstVisit.js)}) | ${row.second.requests} / ${kb(row.second.sent)} (${kb(row.second.js)}), ${row.second.cached} |`);
}
