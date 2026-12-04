// DEPS-4: "bun scripts/measuring/deps.ts", on a copy of the full import (never cms_usafacts), alone (MEM-1). Reads a sample of the
// site's pages, drawn once from a seed (DEPS_SEED) so every run reads the same ones: every page of a type with 300 or
// fewer, 300 of each larger type, and of answer pages also up to ten from each question. A page's tags are counted
// as it is read and let go. Each sample change is made on the copy, published and put back; its purge (the event's
// tags and `all`) is counted over the sample, weighted by how many pages each part stands for, and exactly over the
// pages nearest it: its own page, the pages that refer to it, and up to 200 sharing its question.
// Progress is in .data/progress.json, the numbers in .data/deps.json. It stops itself above 2 GB. Never part of verify.
import { createPostgresDb } from "@cms/core/postgres";
import { addressTag, createCms, tagHeaders, type InvalidationEvent } from "@cms/core/server";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import config from "../../cms.config";

const database = process.env.DATABASE_URL ?? "";
if (!/\/cms_usafacts_[a-z0-9_]+$/.test(database)) throw new Error("Give DATABASE_URL a copy of the full import (cms_usafacts_<something>), never cms_usafacts.");
const app = resolve(import.meta.dir, "../..");
const data = join(app, ".data");
await mkdir(data, { recursive: true });
const progress = (step: string, done: number, of: number) => writeFile(join(data, "progress.json"), JSON.stringify({ script: "deps", step, done, of, rssMb: Math.round(process.memoryUsage().rss / 1e6), at: new Date().toISOString() }));
const db = createPostgresDb(database, { max: 4 });
const events: InvalidationEvent[] = [];
// A chart's data is read from its host; its tags are the same whatever the host answers, so nothing is asked of it.
const cms = createCms({ config, db, sources: { flourish: { resolve: async () => ({}) } }, onInvalidate: [(event) => void events.push(event)] });
const table = (type: string) => `"cms_t_${type}"`;
type Data = Record<string, unknown>;
const one = async <Row>(sql: string, params: unknown[] = []) => (await db.query<Row>(sql, params)).rows[0]!;

const result: Record<string, unknown> = { seed: Number(process.env.DEPS_SEED ?? 71) };
const save = () => writeFile(join(data, "deps.json"), JSON.stringify(result, null, 2));
let mostMb = 0;
/** Stops the run, having written what it has, before it holds 2 GB. */
const memory = async () => {
  const mb = Math.round(process.memoryUsage().rss / 1e6);
  mostMb = Math.max(mostMb, mb);
  result.mostMb = mostMb;
  if (mb <= 2000) return;
  result.stopped = `held ${mb} MB, over the 2 GB ceiling`;
  await save();
  console.log(`Stopped: the run held ${mb} MB, over its 2 GB ceiling. What it had is in .data/deps.json.`);
  process.exit(2);
};

let state = Number(result.seed) >>> 0;
const random = () => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffled = <T>(list: readonly T[]) => {
  const out = [...list];
  for (let index = out.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [out[index], out[other]] = [out[other]!, out[index]!];
  }
  return out;
};

// The sample, by stratum: a page type, or for answer pages a question. Each stratum's pages stand for all of it.
interface Stratum {
  name: string;
  size: number;
  paths: string[];
}
const strata: Stratum[] = [];
let site = 0;
for (const type of config.pages.keys()) {
  const rows = (await db.query<{ path: string; question: string | null }>(`select path, ${type === "answer-page" ? "question" : "null::text as question"} from ${table(type)} where stage = 'published' order by entry_id`)).rows;
  site += rows.length;
  if (rows.length === 0) continue;
  if (type !== "answer-page") {
    strata.push({ name: type, size: rows.length, paths: rows.length <= 300 ? rows.map((row) => row.path) : shuffled(rows).slice(0, 300).map((row) => row.path) });
    continue;
  }
  const extra = new Set(shuffled(rows).slice(0, 300).map((row) => row.path));
  const byQuestion = new Map<string, string[]>();
  for (const row of rows) byQuestion.set(row.question ?? "", [...(byQuestion.get(row.question ?? "") ?? []), row.path]);
  for (const [question, paths] of byQuestion) {
    const picked = new Set([...shuffled(paths).slice(0, 10), ...paths.filter((path) => extra.has(path))]);
    strata.push({ name: `answer-page ${question}`, size: paths.length, paths: [...picked] });
  }
}
const sampled = strata.reduce((sum, each) => sum + each.paths.length, 0);
result.pages = site;
result.sampled = sampled;
await memory();

// The sample changes, found first, so a mistake here costs no reading.
/** The first piece of text in a block tree, with words added. */
const editText = (blocks: unknown): unknown => {
  let done = false;
  const walk = (value: unknown): unknown => {
    if (done) return value;
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      const record = value as Data;
      if (record.type === "text" && typeof record.text === "string") {
        done = true;
        return { ...record, text: `${record.text} (edited)` };
      }
      return Object.fromEntries(Object.entries(record).map(([key, nested]) => [key, walk(nested)]));
    }
    return value;
  };
  return walk(blocks);
};
const published = async (id: string) => (await cms.get(id, "published"))!.data as Data;
const article = (await one<{ id: string }>(`select entry_id as id from ${table("article-page")} where stage = 'published' and blocks::text like '%"type": "text"%' order by entry_id limit 1`)).id;
const answer = (await one<{ id: string }>(`select entry_id as id from ${table("answer-page")} where stage = 'published' and blocks::text like '%"type": "text"%' order by entry_id limit 1`)).id;
const big = (await one<{ id: string }>(`select a.entry_id as id from ${table("answer-page")} a where a.stage = 'published' and a.question = (select question from ${table("answer-page")} where stage = 'published' group by question order by count(*) desc limit 1) order by a.entry_id limit 1`)).id;
const alone = (await one<{ id: string }>(`select min(entry_id) as id from ${table("answer-page")} where stage = 'published' and question in (select question from ${table("answer-page")} where stage = 'published' group by question having count(*) = 1)`)).id;
const place = (await one<{ id: string }>(`select geo_location as id from ${table("answer-page")} where stage = 'published' and geo_location is not null group by geo_location order by count(*) desc limit 1`)).id;
const tagIndex = await one<{ tag: string[] }>(`select category_tag as tag from ${table("tag-index-page")} where stage = 'published' and jsonb_array_length(category_tag) > 0 order by entry_id limit 1`);
const fragment = (await one<{ id: string }>(`select r.target_id as id from cms_refs r join cms_entries e on e.id = r.target_id where r.stage = 'published' and e.type = 'fragment' group by r.target_id order by count(*) desc limit 1`)).id;
const header = [...config.regions.values()].find((region) => region.name === "header")?.fragment;
const changes: { name: string; id: string; change: (before: Data) => Data }[] = [
  { name: "an article's body", id: article, change: (before) => ({ ...before, blocks: editText(before.blocks) }) },
  { name: "an article's title", id: article, change: (before) => ({ ...before, title: `${before.title} (edited)` }) },
  { name: "an answer page's body", id: answer, change: (before) => ({ ...before, blocks: editText(before.blocks) }) },
  { name: "the address of an answer in the largest question", id: big, change: (before) => ({ ...before, path: `${before.path}-moved` }) },
  { name: "the address of an answer alone in its question", id: alone, change: (before) => ({ ...before, path: `${before.path}-moved` }) },
  { name: "the name of the place with the most answers", id: place, change: (before) => ({ ...before, name: `${before.name} (edited)` }) },
  { name: "a tag a tag index lists, added to an article", id: article, change: (before) => ({ ...before, tags: [...new Set([...((before.tags as string[]) ?? []), tagIndex.tag[0]!])] }) },
  { name: "the fragment placed most", id: fragment, change: (before) => ({ ...before, blocks: editText(before.blocks) }) },
  ...(header ? [{ name: "the header", id: header, change: (before: Data) => ({ ...before, blocks: editText(before.blocks) }) }] : []),
];

/** The pages nearest an entry: its own, those that refer to it at any depth (300 of them at most), and up to 200 sharing its question. */
/** Why a page is among the nearest: the entry's own page, one that refers to it at any depth, or one only sharing its question. */
type Group = "own" | "refers" | "question";
const nearest = async (id: string) => {
  const pageTypes = [...config.pages.keys()];
  const referring = (await db.query<{ id: string }>(
    `with recursive up(id, depth) as (select $1::text, 0 union select r.source_id, up.depth + 1 from cms_refs r join up on r.target_id = up.id where r.stage = 'published' and up.depth < $2)
     select distinct up.id from up join cms_entries e on e.id = up.id where e.type = any($3::text[]) and e.published_at is not null order by up.id`,
    [id, config.maxDepth, pageTypes],
  )).rows.map((row) => row.id);
  const own = referring.includes(id) ? [id] : [];
  const others = referring.filter((each) => each !== id);
  const question = (await db.query<{ id: string }>(`select a.entry_id as id from ${table("answer-page")} a join ${table("answer-page")} b on b.question = a.question and b.stage = 'published' where a.stage = 'published' and b.entry_id = $1 and a.entry_id <> $1 order by a.entry_id`, [id])).rows.map((row) => row.id);
  const referrers = shuffled(others).slice(0, 300);
  const group = new Map<string, Group>();
  for (const each of own) group.set(each, "own");
  for (const each of referrers) group.set(each, "refers");
  for (const each of shuffled(question).slice(0, 200)) if (!group.has(each)) group.set(each, "question");
  const paths: string[] = [];
  const groups: Group[] = [];
  for (const type of pageTypes) {
    for (const row of (await db.query<{ id: string; path: string }>(`select entry_id as id, path from ${table(type)} where stage = 'published' and entry_id = any($1::text[])`, [[...group.keys()]])).rows) {
      paths.push(row.path);
      groups.push(group.get(row.id)!);
    }
  }
  return { paths, groups, referring: others.length, question: question.length };
};

/** Reads pages four at a time, handing each one's tags as its response sends them to `count`, then letting them go. */
const readAll = async (paths: readonly string[], count: (index: number, deps: string[], sent: Set<string>) => void, step: string) => {
  let next = 0, done = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < paths.length) {
        const index = next++;
        const { deps } = await cms.fetchPage(paths[index]!);
        // What its response carries: its names (and its address's, PURGE-3), or `all` when they are over the budget.
        const names = [...deps, addressTag(paths[index]!)];
        count(index, deps, tagHeaders(names, config.purgeTargets())["Cache-Tag"] === "all" ? new Set(["all"]) : new Set(names));
        if (++done % 100 === 0) {
          await progress(step, done, paths.length);
          await memory();
        }
      }
    }),
  );
};

const purgedBy = (sent: Set<string>, tags: Set<string>) => [...sent].some((tag) => tags.has(tag));
type Near = { read: number; purged: number; refersRead: number; refersPurged: number; questionRead: number; questionPurged: number; referring: number; question: number };
const publishes: { change: string; tags: Set<string>; ms: number; near: Near }[] = [];
const measure = async (name: string, id: string | undefined, work: () => Promise<unknown>, undo: () => Promise<unknown>) => {
  events.length = 0;
  const started = performance.now();
  await work();
  const ms = Math.round(performance.now() - started);
  const tags = new Set([...events.flatMap((event) => event.tags), "all"]);
  await undo();
  // A new entry is gone once it is put back, and nothing referred to it: its share of the sample is its count.
  const near = id ? await nearest(id) : { paths: [], groups: [] as Group[], referring: 0, question: 0 };
  const counts = { own: [0, 0], refers: [0, 0], question: [0, 0] };
  await readAll(
    near.paths,
    (index, __, sent) => {
      const kind = counts[near.groups[index]!];
      kind[0]!++;
      if (purgedBy(sent, tags)) kind[1]!++;
    },
    `nearest pages: ${name}`,
  );
  const read = near.paths.length;
  const purged = counts.own[1]! + counts.refers[1]! + counts.question[1]!;
  publishes.push({ change: name, tags, ms, near: { read, purged, refersRead: counts.refers[0]!, refersPurged: counts.refers[1]!, questionRead: counts.question[0]!, questionPurged: counts.question[1]!, referring: near.referring, question: near.question } });
};
for (const [index, each] of changes.entries()) {
  await progress(`publishing: ${each.name}`, index, changes.length + 1);
  const before = await published(each.id);
  await measure(
    each.name,
    each.id,
    async () => {
      await cms.save(each.id, each.change(before));
      await cms.publish(each.id);
    },
    async () => {
      await cms.save(each.id, before);
      await cms.publish(each.id);
    },
  );
}
const like = await published(article);
let created = "";
await measure(
  "a new article",
  undefined,
  async () => {
    created = await cms.create("article-page", { ...like, title: "A new article (DEPS-4)", path: "/articles/deps-4-new-article" });
    await cms.publish(created);
  },
  () => cms.delete(created),
);

// The sample, read once: what each page's response carries, and which publishes reach it.
const perStratum = strata.map(() => ({ overBytes: 0, overCount: 0, carryAll: 0, purged: publishes.map(() => 0) }));
const counts: [number, number][] = [];
const bytes: [number, number][] = [];
const readStarted = performance.now();
for (const [h, stratum] of strata.entries()) {
  const weight = stratum.size / stratum.paths.length;
  await readAll(
    stratum.paths,
    (_, deps, sent) => {
      const unique = [...new Set(deps)];
      const size = unique.join(",").length;
      counts.push([unique.length, weight]);
      bytes.push([size, weight]);
      const mine = perStratum[h]!;
      if (size > 16_000) mine.overBytes++;
      if (sent.size > 50) mine.overCount++;
      if (sent.has("all")) mine.carryAll++;
      publishes.forEach((each, index) => void (mine.purged[index]! += purgedBy(sent, each.tags) ? 1 : 0));
    },
    `reading the sample: ${stratum.name.startsWith("answer-page") ? "answer pages" : stratum.name}`,
  );
}
const readSeconds = Math.round((performance.now() - readStarted) / 1000);

/** A share of the site from the sample, by stratum, with its margin at 95%. */
const share = (hits: (h: number) => number) => {
  let estimate = 0, variance = 0;
  for (const [h, stratum] of strata.entries()) {
    const k = stratum.paths.length;
    const p = hits(h) / k;
    const part = stratum.size / site;
    estimate += part * p;
    if (k > 1) variance += part * part * (1 - k / stratum.size) * ((p * (1 - p)) / (k - 1));
  }
  return { share: estimate, margin: 1.96 * Math.sqrt(variance), pages: Math.round(estimate * site), pagesMargin: Math.round(1.96 * Math.sqrt(variance) * site) };
};
const weighted = (values: [number, number][]) => {
  const sorted = [...values].sort((a, b) => a[0] - b[0]);
  const total = sorted.reduce((sum, [, weight]) => sum + weight, 0);
  const at = (q: number) => {
    let seen = 0;
    for (const [value, weight] of sorted) if ((seen += weight) >= q * total) return value;
    return sorted.at(-1)?.[0] ?? 0;
  };
  return { median: at(0.5), p95: at(0.95), most: sorted.at(-1)?.[0] ?? 0 };
};
Object.assign(result, {
  readSeconds,
  tags: {
    count: weighted(counts),
    bytes: weighted(bytes),
    overBytes: share((h) => perStratum[h]!.overBytes),
    overCount: share((h) => perStratum[h]!.overCount),
    carryAll: share((h) => perStratum[h]!.carryAll),
  },
  publishes: publishes.map((each, index) => ({ change: each.change, tags: each.tags.size - 1, ms: each.ms, site: share((h) => perStratum[h]!.purged[index]!), near: each.near })),
});
await memory();
await save();
await progress("done", 1, 1);
const pct = (value: { share: number; margin: number; pages: number; pagesMargin: number }) => `${(value.share * 100).toFixed(1)}% ± ${(value.margin * 100).toFixed(1)} (${value.pages} ± ${value.pagesMargin})`;
const tags = result.tags as { count: ReturnType<typeof weighted>; bytes: ReturnType<typeof weighted>; overBytes: ReturnType<typeof share>; overCount: ReturnType<typeof share>; carryAll: ReturnType<typeof share> };
console.log(`${site} pages; ${sampled} read, from seed ${result.seed}, in ${readSeconds} s; the most memory held ${mostMb} MB`);
console.log(`Tags a page depends on: count median ${tags.count.median}, p95 ${tags.count.p95}, most ${tags.count.most}; bytes median ${tags.bytes.median}, p95 ${tags.bytes.p95}, most ${tags.bytes.most}`);
console.log(`Over 16 KB: ${pct(tags.overBytes)}; over 50 tags sent: ${pct(tags.overCount)}; carrying all: ${pct(tags.carryAll)}`);
console.log("| Change | Share of the site purged | Nearest pages purged | Referring pages purged | Sharing its question, purged | Tags | Publish ms |\n|---|--:|--:|--:|--:|--:|--:|");
for (const each of result.publishes as { change: string; tags: number; ms: number; site: ReturnType<typeof share>; near: Near }[]) {
  const n = each.near;
  console.log(`| ${each.change} | ${pct(each.site)} | ${n.purged} of ${n.read} | ${n.refersPurged} of ${n.refersRead} (of ${n.referring}) | ${n.questionPurged} of ${n.questionRead} (of ${n.question}) | ${each.tags} | ${each.ms} |`);
}
await db.close();
process.exit(0);
