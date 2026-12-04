// SCALE-2, SCALE-4, SCALE-5 and SCALE-6 on the full import (run "bun run import:full" first). Never part of verify.
// "bun run measure" in apps/usafacts runs this, then the editor's measurements (SCALE-3). Results: .import/measure.json.
import type { ComponentDef } from "@cms/core";
import { migrateContent } from "@cms/core/migrate";
import { createPostgresDb, dropDatabase, LOCAL_SERVER } from "@cms/core/postgres";
import { createCms } from "@cms/core/server";
import { instrument } from "@cms/core/testing";
import { analyze, load, emptyState, openExport, type ExportSource, type GeneratedMapping } from "@cms/import-builder";
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import config from "../../cms.config";
import { url } from "../../cms.db";
import mapping from "../../src/schema/mapping.json";

const app = resolve(import.meta.dir, "../..");
const root = resolve(app, "../..");
const out: Record<string, unknown> = { measuredAt: new Date().toISOString() };
const done = (section: string) => console.error(`${new Date().toISOString().slice(11, 19)} ${section} measured`);
const stats = (samples: number[]) => {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q: number) => Number(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!.toFixed(1));
  return { p50: at(0.5), p95: at(0.95), max: at(1), runs: sorted.length };
};
const time = async <T>(fn: () => Promise<T>) => {
  const started = performance.now();
  const value = await fn();
  return { ms: performance.now() - started, value };
};
const quote = (name: string) => `"${name.replace(/"/g, '""')}"`;
const table = (type: string) => quote(`cms_t_${type.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}`);

// SCALE-2: reads.
{
  const raw = createPostgresDb(url, { max: 4 });
  const { db, log } = instrument(raw);
  // The database's read alone: a remote chart's data is read from its host, and measured apart (CHART-8).
  const cms = createCms({ config, db, sources: { flourish: { resolve: async () => ({}) } } });
  const { rows: counts } = await raw.query<{ type: string; n: string }>("select type, count(*)::text as n from cms_entries group by type order by count(*) desc");
  out.dataset = Object.fromEntries(counts.map((row) => [row.type, Number(row.n)]));
  const pages: Record<string, unknown> = {};
  for (const type of config.pages.keys()) {
    const { rows } = await raw.query<{ path: string }>(`select path from ${table(type)} where stage = 'published' order by md5(entry_id) limit 50`);
    if (rows.length === 0) continue;
    await cms.fetchPage(rows[0]!.path);
    const samples: number[] = [];
    let statements = 0;
    let sql = 0;
    for (const row of rows) {
      log.reset();
      samples.push((await time(() => cms.fetchPage(row.path))).ms);
      statements = Math.max(statements, log.count);
      sql = Math.max(sql, ...log.statements.map((statement) => statement.length));
    }
    pages[type] = { ...stats(samples), statements, statementChars: sql };
  }
  out.pages = pages;
  // The largest page of the three biggest types, by the size of its block tree.
  const largest: Record<string, unknown> = {};
  for (const type of ["answer-page", "article-page", "basic-page"]) {
    const { rows } = await raw.query<{ path: string; bytes: number; blocks: number }>(`select path, octet_length(blocks::text) as bytes, jsonb_array_length(blocks) as blocks from ${table(type)} where stage = 'published' order by octet_length(blocks::text) desc limit 1`);
    const page = rows[0]!;
    await cms.fetchPage(page.path);
    const samples: number[] = [];
    for (let run = 0; run < 10; run++) samples.push((await time(() => cms.fetchPage(page.path))).ms);
    largest[type] = { path: page.path, blockBytes: page.bytes, topLevelBlocks: page.blocks, ...stats(samples) };
  }
  out.largestPages = largest;
  // Finding entries among 36k answer pages: by a reference, with a sort, by text, and a count.
  const [category] = (await cms.find("category", { select: { name: true }, limit: 1 })) as { id: string }[];
  const [question] = (await cms.find("question", { select: { question: true }, limit: 1 })) as { id: string }[];
  const repeat = async (fn: () => Promise<unknown>) => {
    await fn();
    const samples: number[] = [];
    for (let run = 0; run < 10; run++) samples.push((await time(fn)).ms);
    return stats(samples);
  };
  out.find = {
    byCategorySorted: await repeat(() => cms.find("answer-page", { where: { category: category!.id }, select: { title: true, path: true }, orderBy: { title: "asc" }, limit: 20 })),
    byQuestionCount: await repeat(() => cms.count("answer-page", { where: { question: question!.id } })),
    fullText: await repeat(() => cms.find("answer-page", { search: "inflation", select: { title: true, path: true }, limit: 20 })),
    fullTextCount: await repeat(() => cms.count("answer-page", { search: "population" })),
    deepPage: await repeat(() => cms.find("answer-page", { select: { title: true }, orderBy: { title: "asc" }, limit: 20, offset: 30_000 })),
  };
  // Where-used for the entries the most references point at.
  const { rows: targets } = await raw.query<{ id: string; type: string; n: string }>("select r.target_id as id, e.type, count(*)::text as n from cms_refs r join cms_entries e on e.id = r.target_id group by r.target_id, e.type order by count(*) desc limit 3");
  out.whereUsed = await Promise.all(
    targets.map(async (target) => {
      await cms.whereUsed(target.id);
      const samples: number[] = [];
      let found = 0;
      for (let run = 0; run < 5; run++) {
        const { ms, value } = await time(() => cms.whereUsed(target.id));
        samples.push(ms);
        found = value.length;
      }
      return { type: target.type, references: Number(target.n), usages: found, ...stats(samples) };
    }),
  );
  await raw.close();
  done("SCALE-2");
}

// SCALE-6: a newer export, simulated: 1,000 answer pages with a later lastUpdated. Only they are written.
{
  const archive = readdirSync(root).filter((name) => name.startsWith("builder-export-") && name.endsWith(".zip")).sort().at(-1);
  if (archive) {
    const base = openExport(join(root, archive));
    let bumped = 0;
    const newer: ExportSource = {
      ...base,
      async *lines(path) {
        for await (const line of base.lines(path)) {
          if (path === "content/answer-page.ndjson.gz" && bumped < 1000) {
            bumped++;
            const entry = JSON.parse(line) as { lastUpdated?: number };
            entry.lastUpdated = (entry.lastUpdated ?? 0) + 1;
            yield JSON.stringify(entry);
          } else yield line;
        }
      },
    };
    const { analysis, index } = await analyze(base);
    const db = createPostgresDb(url, { max: 4 });
    const cms = createCms({ config, db });
    bumped = 0;
    const resync = await time(() => load(newer, { cms, mapping: mapping as GeneratedMapping, analysis, index, state: emptyState(), models: ["answer-page"], sample: 5 }));
    bumped = 1000;
    const back = await time(() => load(base, { cms, mapping: mapping as GeneratedMapping, analysis, index, state: emptyState(), models: ["answer-page"], sample: 5 }));
    out.resync = { changed: 1000, loaded: resync.value.models["answer-page"]?.loaded, unchanged: resync.value.models["answer-page"]?.unchanged, ms: Math.round(resync.ms), restoreMs: Math.round(back.ms) };
    await db.close();
  } else out.resync = "no export archive in the repository root";
  done("SCALE-6");
}

// SCALE-4: a prop renamed on Spacer, and the content pass that rewrites every stored block, on a copy of the import.
{
  const copy = `${LOCAL_SERVER}/cms_usafacts_migrate`;
  await dropDatabase(copy);
  const admin = createPostgresDb(`${LOCAL_SERVER}/postgres`, { max: 1 });
  await admin.query("create database cms_usafacts_migrate template cms_usafacts");
  await admin.close();
  const spacer = config.components.get("Spacer") as ComponentDef;
  const { size, ...rest } = spacer.props;
  const renamed = { ...spacer, version: 2, props: { ...rest, spacing: size! }, migrations: { 2: (values: Record<string, unknown>) => { const { size: value, ...others } = values; return { ...others, ...(value === undefined ? {} : { spacing: value }) }; } } };
  const next = { ...config, components: new Map(config.components).set("Spacer", renamed as never) };
  const db = createPostgresDb(copy, { max: 2 });
  const { rows: uses } = await db.query<{ n: string; pages: string }>("select count(*)::text as n, count(distinct entry_id)::text as pages from (select p.entry_id, jsonb_path_query(p.blocks, 'strict $.** ? (@.type == \"Spacer\")') from \"cms_t_answer-page\" p) x");
  let peak = process.memoryUsage().rss;
  const sampler = setInterval(() => void (peak = Math.max(peak, process.memoryUsage().rss)), 200);
  const pass = await time(() => migrateContent(db, next));
  clearInterval(sampler);
  out.migrate = { spacerUsesOnAnswerPages: Number(uses[0]!.n), pages: Number(uses[0]!.pages), rewrittenRows: pass.value, ms: Math.round(pass.ms), peakRss: peak };
  // SCALE-3's bulk publish, on the same copy: 1,000 answer pages edited as drafts, then published one after another, as the editor's bulk action does.
  const copyCms = createCms({ config: next as never, db });
  const { rows: picked } = await db.query<{ id: string }>("select entry_id as id from \"cms_t_answer-page\" where stage = 'published' order by entry_id limit 1000");
  const saving = await time(async () => {
    for (const { id } of picked) {
      const entry = await copyCms.get(id, "published");
      await copyCms.save(id, { ...entry!.data, title: `${String(entry!.data.title)} (edited)` });
    }
  });
  const publishing = await time(async () => {
    for (const { id } of picked) await copyCms.publish(id);
  });
  out.bulkPublish = { entries: picked.length, saveMs: Math.round(saving.ms), publishMs: Math.round(publishing.ms), perEntryMs: Number((publishing.ms / picked.length).toFixed(1)) };
  await db.close();
  await dropDatabase(copy);
  done("SCALE-4");
}

// SCALE-5: the generated config's typing: tsc, and the language server an editor asks (TypeScript 7's, over LSP).
{
  const tsc: number[] = [];
  for (let run = 0; run < 3; run++) {
    const started = performance.now();
    await Bun.spawn(["bunx", "tsc", "--noEmit"], { cwd: app, stdout: "ignore", stderr: "ignore" }).exited;
    tsc.push(performance.now() - started);
  }
  // The native compiler's own binary, found the way its package finds it.
  const getExePath = join(root, "node_modules/typescript/lib/getExePath.js");
  const { default: exePath } = (await import(getExePath)) as { default: () => string };
  const server = Bun.spawn([exePath(), "--lsp", "--stdio"], { cwd: app, stdin: "pipe", stdout: "pipe", stderr: "ignore" });
  const pending = new Map<number, (value: unknown) => void>();
  let buffer = new Uint8Array(0);
  void (async () => {
    for await (const chunk of server.stdout) {
      const joined = new Uint8Array(buffer.length + chunk.length);
      joined.set(buffer);
      joined.set(chunk, buffer.length);
      buffer = joined;
      for (;;) {
        const text = new TextDecoder().decode(buffer);
        const header = /^Content-Length: (\d+)\r\n\r\n/.exec(text);
        if (!header) break;
        const start = new TextEncoder().encode(header[0]).length;
        const length = Number(header[1]);
        if (buffer.length < start + length) break;
        const message = JSON.parse(new TextDecoder().decode(buffer.slice(start, start + length))) as { id?: number; method?: string; result?: unknown };
        buffer = buffer.slice(start + length);
        // The server asks things of its own (its configuration, capabilities to register): it waits for an answer.
        if (message.method && message.id !== undefined) send({ id: message.id, result: message.method === "workspace/configuration" ? [] : null });
        else if (message.id !== undefined && pending.has(message.id)) pending.get(message.id)!(message.result);
      }
    }
  })();
  let next = 1;
  function send(message: Record<string, unknown>) {
    const body = JSON.stringify({ jsonrpc: "2.0", ...message });
    void server.stdin.write(`Content-Length: ${new TextEncoder().encode(body).length}\r\n\r\n${body}`);
    void server.stdin.flush();
  }
  const request = (method: string, params: unknown) =>
    new Promise<unknown>((resolve, reject) => {
      const id = next++;
      const timer = setTimeout(() => reject(new Error(`The language server didn't answer ${method} in 60 s.`)), 60_000);
      pending.set(id, (value) => {
        clearTimeout(timer);
        resolve(value);
      });
      send({ id, method, params });
    });
  const probe = join(app, "src/schema/components.ts");
  const uri = `file://${probe}`;
  const text = await Bun.file(probe).text();
  // The list names each component; their fields are in each block's folder, and the placeholders' in one file.
  const fieldsProbe = join(app, "src/blocks/placeholders/placeholders.ts");
  const fieldsUri = `file://${fieldsProbe}`;
  const fieldsText = await Bun.file(fieldsProbe).text();
  const position = (offset: number, source = text) => {
    const before = source.slice(0, offset).split("\n");
    return { line: before.length - 1, character: before.at(-1)!.length };
  };
  await request("initialize", { processId: process.pid, rootUri: `file://${app}`, capabilities: {} });
  send({ method: "initialized", params: {} });
  send({ method: "textDocument/didOpen", params: { textDocument: { uri, languageId: "typescript", version: 1, text } } });
  send({ method: "textDocument/didOpen", params: { textDocument: { uri: fieldsUri, languageId: "typescript", version: 1, text: fieldsText } } });
  const completionAt = position(fieldsText.lastIndexOf("f.text(") + 2, fieldsText);
  const hoverAt = position(text.indexOf("export const components") + 15);
  const first = await time(() => request("textDocument/hover", { textDocument: { uri }, position: hoverAt }));
  const completions: number[] = [];
  for (let run = 0; run < 5; run++) completions.push((await time(() => request("textDocument/completion", { textDocument: { uri: fieldsUri }, position: completionAt }))).ms);
  const hover: number[] = [];
  for (let run = 0; run < 5; run++) hover.push((await time(() => request("textDocument/hover", { textDocument: { uri }, position: hoverAt }))).ms);
  server.kill();
  out.typing = { tscMs: stats(tsc), firstHoverMs: Math.round(first.ms), completions: stats(completions), hover: stats(hover), generatedLines: text.split("\n").length, components: config.components.size };
}

await Bun.write(join(app, ".import/measure.json"), `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out, null, 2));
