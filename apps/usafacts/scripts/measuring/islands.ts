// ISLAND-6: what a page sends, on a production build of this app over a copy of the full import (never cms_usafacts).
// "bun run islands [label] [--pages n] [--no-build]" (through cms-guard). For each page: the HTML, raw and brotli; the
// islands' data and the data held once beside it; the site's own script on load and after the picker is used, as files
// and gzip; and the elements hydration claims (those carrying a hydration key). Numbers to .data/islands-<label>.json.
import { chromium } from "@playwright/test";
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
  // One of the 1,496 answers with a picker and, before M73, no island (ISLAND-4's count).
  { name: "An answer that had no island (Adair County, IA, subsidized housing)", path: "/answers/how-many-people-live-in-subsidized-housing/county/adair-county-ia" },
  { name: "An explainer with a picker", path: await first(`select path from "cms_t_explanser-page" where stage = 'published' and title_picker = 'agency' and title_html like '%page-selector%' order by path limit 1`) },
  { name: "Sign-up", path: "/signup" },
  { name: "A tag index", path: await first(`select path from "cms_t_tag-index-page" where stage = 'published' order by path limit 1`) },
];
await db.close();

const kb = (bytes: number) => Math.round(bytes / 100) / 10;
const scriptBodies = (html: string, id: RegExp) => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter((match) => id.test(match[1]!)).reduce((sum, match) => sum + Buffer.byteLength(match[2]!), 0);

const server = await startProduction({ name: "islands", port: toolPort(4655), build: !args.includes("--no-build") });
const browser = await chromium.launch({ headless: true });
const rows: Record<string, unknown>[] = [];
try {
  for (const each of pages.slice(0, most)) {
    if (!each.path) {
      rows.push({ page: each.name, missing: true });
      continue;
    }
    const html = await (await fetch(server.url + each.path, { headers: { "accept-encoding": "identity" } })).text();
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const scripts = new Map<string, number>();
    page.on("response", async (response) => {
      const url = new URL(response.url());
      if (url.origin !== server.url || response.request().resourceType() !== "script") return;
      const body = await response.body().catch(() => undefined);
      if (body) scripts.set(url.pathname, gzipSync(body).length);
    });
    await page.goto(server.url + each.path);
    await settle(page, 30_000);
    const onLoad = { files: scripts.size, gzip: [...scripts.values()].reduce((a, b) => a + b, 0) };
    const hydrated = await page.evaluate(() => document.querySelectorAll("[_hk]").length);
    let afterPicker: typeof onLoad | undefined;
    const opener = page.locator(".uf-picker-open").first();
    if (await opener.isVisible().catch(() => false)) {
      await opener.click();
      await page.keyboard.type("a");
      await page.waitForTimeout(1500);
      afterPicker = { files: scripts.size, gzip: [...scripts.values()].reduce((a, b) => a + b, 0) };
    }
    rows.push({
      page: each.name,
      path: each.path,
      html: Buffer.byteLength(html),
      brotli: brotliCompressSync(Buffer.from(html)).length,
      islandData: scriptBodies(html, /id="cms-islands/),
      // Each island's share of it, by type.
      islandTypes: islandTypes(html),
      heldOnce: scriptBodies(html, /id="(cms-shared|uf-places)-/),
      pickerScript: scriptBodies(html, /data-once="uf-picker-script"/),
      onLoad,
      afterPicker,
      hydrated,
    });
    await context.close();
  }
} finally {
  await browser.close();
  await server.stop();
}
function islandTypes(html: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [, body] of html.matchAll(/<script type="application\/json" id="cms-islands[^"]*"[^>]*>([^<]*)<\/script>/g)) {
    for (const island of JSON.parse(body!) as { type: string }[]) out[island.type] = (out[island.type] ?? 0) + Buffer.byteLength(JSON.stringify(island));
  }
  return out;
}

const result = { label, at: new Date().toISOString(), rows };
await writeFile(join(data, `islands-${label}.json`), JSON.stringify(result, null, 2));
console.log("| Page | HTML, raw / brotli kB | Island data kB | Held once kB | Picker script kB | Own JS on load, files / gzip kB | After the picker | Elements hydrated |");
console.log("|---|--:|--:|--:|--:|--:|--:|--:|");
for (const row of rows as { page: string; html: number; brotli: number; islandData: number; heldOnce: number; pickerScript: number; onLoad: { files: number; gzip: number }; afterPicker?: { files: number; gzip: number }; hydrated: number; missing?: boolean }[]) {
  if (row.missing) console.log(`| ${row.page} | not found |`);
  else console.log(`| ${row.page} | ${kb(row.html)} / ${kb(row.brotli)} | ${kb(row.islandData)} | ${kb(row.heldOnce)} | ${kb(row.pickerScript)} | ${row.onLoad.files} / ${kb(row.onLoad.gzip)} | ${row.afterPicker ? `${row.afterPicker.files} / ${kb(row.afterPicker.gzip)}` : "—"} | ${row.hydrated} |`);
}
