// PERF-1 and SHELL-6: "bun run reads". For each public page type, the time to read a page (50 published pages, at
// random, each read once after a first warm-up read) and the most statements a page took. Read only; never part of
// verify. Writes .data/reads.json.
import { createPostgresDb } from "@cms/core/postgres";
import { createCms } from "@cms/core/server";
import { instrument } from "@cms/core/testing";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import config from "../cms.config";
import { url } from "../cms.db";
import { privatePageTypes } from "../src/scope";

const app = resolve(import.meta.dir, "..");
const table = (type: string) => `"cms_t_${type.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}"`;
const at = (sorted: number[], q: number) => Number(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!.toFixed(1));
const raw = createPostgresDb(process.env.DATABASE_URL ?? url, { max: 4 });
const { db, log } = instrument(raw);
// The database's read alone: a remote chart's data is read from its host, and measured apart (CHART-8).
const cms = createCms({ config, db, sources: { flourish: { resolve: async () => ({}) } } });
const result: Record<string, { pages: number; p50: number; p95: number; max: number; statements: number }> = {};
try {
  for (const type of config.pages.keys()) {
    if (privatePageTypes.has(type)) continue;
    const { rows } = await raw.query<{ path: string }>(`select path from ${table(type)} where stage = 'published' order by md5(entry_id) limit 50`);
    if (rows.length === 0) continue;
    await cms.fetchPage(rows[0]!.path);
    const samples: number[] = [];
    let statements = 0;
    for (const row of rows) {
      log.reset();
      const started = performance.now();
      await cms.fetchPage(row.path);
      samples.push(performance.now() - started);
      statements = Math.max(statements, log.count);
    }
    samples.sort((a, b) => a - b);
    result[type] = { pages: rows.length, p50: at(samples, 0.5), p95: at(samples, 0.95), max: at(samples, 1), statements };
  }
  await mkdir(join(app, ".data"), { recursive: true });
  await Bun.write(join(app, ".data/reads.json"), JSON.stringify({ at: new Date().toISOString(), types: result }, null, 2));
  console.log("| Page type | Pages read | p50 ms | p95 ms | max ms | Statements |\n|---|--:|--:|--:|--:|--:|");
  for (const [type, each] of Object.entries(result)) console.log(`| ${type} | ${each.pages} | ${each.p50} | ${each.p95} | ${each.max} | ${each.statements} |`);
} finally {
  await raw.close();
}
