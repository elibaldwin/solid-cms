// PERF-1 and SHELL-6: "bun run reads". For each public page type, the time to read a page (50 published pages, at
// random, each read once after a first warm-up read) and the most statements a page took; the same for addresses with
// no page. READ-4: for each sample page and an address with no page, the time of a read, the statements it sends, their
// SQL's size, and the nodes of each one's kept plan, those that ran and all of them. Each time is also given with 1 ms
// and with 5 ms added for each statement a read waits on, as a database in the same zone or further off would add.
// Read only; never part of verify, and run alone (MEM-1). Writes .data/reads.json.
import { createPostgresDb } from "@cms/core/postgres";
import type { Db } from "@cms/core";
import { createCms } from "@cms/core/server";
import { instrument } from "@cms/core/testing";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import config from "../../cms.config";
import { url } from "../../cms.db";
import { sample } from "../../src/measuring/sample";

const app = resolve(import.meta.dir, "../..");
const table = (type: string) => `"cms_t_${type.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}"`;
const at = (sorted: number[], q: number) => Number(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!.toFixed(1));
const database = process.env.DATABASE_URL ?? url;
const raw = createPostgresDb(database, { max: 4 });
const sent: { sql: string; params: readonly unknown[] }[] = [];
const capturing: Db = { ...raw, query: (sql, params, options) => (sent.push({ sql, params: params ?? [] }), raw.query(sql, params, options)) };
const { db, log } = instrument(capturing);
interface PlanNode { "Actual Loops"?: number; Plans?: PlanNode[] }
const nodes = (node: PlanNode): { all: number; ran: number } =>
  (node.Plans ?? []).map(nodes).reduce((sum, each) => ({ all: sum.all + each.all, ran: sum.ran + each.ran }), { all: 1, ran: (node["Actual Loops"] ?? 0) > 0 ? 1 : 0 });
const sqlValue = (value: unknown) => (value === null || value === undefined ? "null" : `'${String(value).replaceAll("'", "''")}'`);
/** A statement's plan as the page's connections keep it: generic, without just-in-time compilation (one connection, so in a transaction). */
const planOf = (statement: { sql: string; params: readonly unknown[] }) =>
  raw.transaction(async (tx) => {
    await tx.query("set local plan_cache_mode = force_generic_plan");
    await tx.query(`prepare read4 as ${statement.sql}`);
    const { rows } = await tx.query<Record<string, unknown>>(`explain (analyze, format json) execute read4${statement.params.length > 0 ? `(${statement.params.map(sqlValue).join(", ")})` : ""}`);
    await tx.query("deallocate read4");
    const [explained] = rows[0]!["QUERY PLAN"] as [{ Plan: PlanNode; "Execution Time": number }];
    return { ...nodes(explained.Plan), ms: explained["Execution Time"] };
  });
const NO_PAGE = "/no-page-here";
// The database's read alone: a remote chart's data is read from its host, and measured apart (CHART-8).
const cms = createCms({ config, db, sources: { flourish: { resolve: async () => ({}) } } });
const result: Record<string, { pages: number; p50: number; p95: number; max: number; statements: number }> = {};
const pages: { path: string; p50: number; statements: number; kB: number; nodes: number; ran: number; executeMs: number }[] = [];
try {
  for (const type of config.pages.keys()) {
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
  {
    const samples: number[] = [];
    let statements = 0;
    for (let index = 0; index < 50; index++) {
      log.reset();
      const started = performance.now();
      await cms.fetchPage(`${NO_PAGE}-${index}`);
      samples.push(performance.now() - started);
      statements = Math.max(statements, log.count);
    }
    samples.sort((a, b) => a - b);
    result["(no page)"] = { pages: 50, p50: at(samples, 0.5), p95: at(samples, 0.95), max: at(samples, 1), statements };
  }
  for (const path of [NO_PAGE, ...sample.map((page) => page.path)]) {
    await cms.fetchPage(path);
    const samples: number[] = [];
    for (let index = 0; index < 5; index++) {
      const started = performance.now();
      await cms.fetchPage(path);
      samples.push(performance.now() - started);
    }
    sent.length = 0;
    await cms.fetchPage(path);
    const statements = [...sent];
    let [all, ran, executeMs] = [0, 0, 0];
    for (const statement of statements) {
      const plan = await planOf(statement);
      all += plan.all;
      ran += plan.ran;
      executeMs += plan.ms;
    }
    samples.sort((a, b) => a - b);
    const kB = statements.reduce((sum, statement) => sum + Buffer.byteLength(statement.sql), 0) / 1024;
    pages.push({ path, p50: at(samples, 0.5), statements: statements.length, kB: Math.round(kB), nodes: all, ran, executeMs: Number(executeMs.toFixed(1)) });
  }
  await mkdir(join(app, ".data"), { recursive: true });
  await Bun.write(join(app, ".data/reads.json"), JSON.stringify({ at: new Date().toISOString(), types: result, pages }, null, 2));
  console.log("| Page type | Pages read | p50 ms | p95 ms | max ms | Statements | p50 +1 ms a step | p50 +5 ms a step |\n|---|--:|--:|--:|--:|--:|--:|--:|");
  for (const [type, each] of Object.entries(result)) console.log(`| ${type} | ${each.pages} | ${each.p50} | ${each.p95} | ${each.max} | ${each.statements} | ${(each.p50 + each.statements).toFixed(1)} | ${(each.p50 + 5 * each.statements).toFixed(1)} |`);
  console.log("\n| Address | p50 ms | Statements | SQL kB | Plan nodes | Nodes run | Executed ms |\n|---|--:|--:|--:|--:|--:|--:|");
  for (const each of pages) console.log(`| ${each.path === NO_PAGE ? "(no page)" : each.path} | ${each.p50} | ${each.statements} | ${each.kB} | ${each.nodes} | ${each.ran} | ${each.executeMs} |`);
} finally {
  await raw.close();
}
