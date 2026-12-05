// PEAK-1, PEAK-2: the live site's document traffic, replayed on a production build. "cms-guard load <part> [--times 3]",
// on a scratch copy of the full import (DATABASE_URL=…/cms_usafacts_<something>, never cms_usafacts), alone (MEM-1).
// The profile is read from .data/load-profile (outside git); the numbers go to .data/load-runs/<part>.json, by page
// type and scenario. The parts:
//   slice                      30 s of the steady mix, to cost a run (GUARD-2)
//   ramp [--cache-mb 256]      30 s a step from 10 requests a second, doubling, until p95 passes 1 s or 1% fail
//   types                      each page type alone, the page cache off: CPU and database time per page drawn
//   start                      start to ready and the first pages, on three new processes
//   steady | busy | newsletter | election [--times 3]   cold on a new process, then warm on it
//   calibrate                  ADMIT-1's limit: 30 s past the knee on a new process for each of 2, 4, 8 and 16 pages at once
// --draw-limit, --draw-queue and --draw-wait set the server's CMS_DRAW_* (ADMIT-1). Each run also asks, every 250 ms
// and in turn, what needs no drawing: the checks, a static file, a page held, and redirects (ADMIT-2).
// Add --build to build first (into dist/e2e-load). The server asks no remote host (CMS_REMOTE_STANDIN), runs no
// scheduler and purges nothing. The load comes from load-send.ts, a process of its own.
import { createPostgresDb } from "@cms/core/postgres";
import { Progress } from "@cms/e2e/progress";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isServerError, startProduction, toolPort, type Production } from "../production";
import { publicPageTypes, table } from "../stored";
import type { Probe, Probed, Sent } from "./load-send";
import { buildCatalog, classOf, newsletterMinutes, perDocument, schedule, type Address, type Arrival, type Draw, type LoadProfile, type PageClass, type Stretch } from "./load-profile";

const app = resolve(import.meta.dir, "../..");
const data = join(app, ".data");
const runs = join(data, "load-runs");
const database = process.env.DATABASE_URL ?? "";
if (!/\/cms_usafacts_[a-z0-9_]+$/.test(database)) throw new Error("Give DATABASE_URL a copy of the full import (cms_usafacts_<something>), never cms_usafacts.");
const dbName = database.split("/").pop()!;
const args = process.argv.slice(2);
const part = args[0] ?? "";
const flag = (name: string) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? undefined : args[at + 1];
};
const times = Number(flag("times") ?? 1);
const cacheMb = flag("cache-mb");
const drawEnv: Record<string, string> = Object.fromEntries(
  ([["draw-limit", "CMS_DRAW_LIMIT"], ["draw-queue", "CMS_DRAW_QUEUE"], ["draw-wait", "CMS_DRAW_WAIT_MS"]] as const).flatMap(([name, variable]) => (flag(name) === undefined ? [] : [[variable, flag(name)!]])),
);
/** The server is stopped from taking more than this, so the guard's 2 GB for server and tool together holds. */
const SERVER_CEILING_MB = 1500;
const PORT = toolPort(4658);

const profile = JSON.parse(await readFile(join(data, "load-profile/load-profile.json"), "utf8")) as LoadProfile;
await mkdir(runs, { recursive: true });
const db = createPostgresDb(database, { max: 1 });

const pages: Address[] = [];
for (const type of publicPageTypes()) {
  const rows = (await db.query(`select path from ${table(type)} where stage = 'published' and path is not null`)).rows as { path: string }[];
  for (const { path } of rows) {
    const name = classOf(type, path);
    if (name) pages.push({ path, type, class: name });
  }
}
const catalog = buildCatalog(profile, pages);

// ---- Sampling: the server's process, Postgres's container, and its connections to the copy.

const cpuSeconds = (text: string) => text.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
async function processStat(pid: number): Promise<{ rssMb: number; cpuS: number } | undefined> {
  const out = await Bun.$`ps -o rss=,time= -p ${pid}`.nothrow().quiet().text();
  const [rss, time] = out.trim().split(/\s+/);
  return rss && time ? { rssMb: Number(rss) / 1024, cpuS: cpuSeconds(time) } : undefined;
}
async function postgresCpuS(): Promise<number> {
  const out = await Bun.$`docker exec cms-postgres-1 cat /sys/fs/cgroup/cpu.stat`.nothrow().quiet().text();
  return Number(/usage_usec (\d+)/.exec(out)?.[1] ?? 0) / 1e6;
}
async function postgresStat(): Promise<{ connections: number; activeMs: number; xacts: number }> {
  const { connections } = (await db.query("select count(*)::int as connections from pg_stat_activity where datname = $1 and pid <> pg_backend_pid()", [dbName])).rows[0] as { connections: number };
  const { active, xacts } = (await db.query("select coalesce(active_time, 0)::float as active, (xact_commit + xact_rollback)::float as xacts from pg_stat_database where datname = $1", [dbName])).rows[0] as { active: number; xacts: number };
  return { connections, activeMs: active, xacts };
}

// ---- One run: a schedule sent to a server, and what it comes to.

const percentile = (sorted: readonly number[], p: number) => (sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!);
const round = (value: number, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;
function latency(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return { n: sorted.length, p50: round(percentile(sorted, 50)), p95: round(percentile(sorted, 95)), p99: round(percentile(sorted, 99)), max: round(sorted.at(-1) ?? 0) };
}

export interface RunResult {
  name: string;
  seconds: number;
  sent: number;
  answered: number;
  /** What was asked for a second, all documents and the 200s' share of them. */
  rps: number;
  byStatus: Record<string, number>;
  /** Of those sent, the share that failed (no answer within 20 s, or a 5xx other than ADMIT-1's 503). */
  failedShare: number;
  /** Not sent, or not answered, when the run was stopped at the server's ceiling. */
  unsent: number;
  latencyMs: ReturnType<typeof latency>;
  pageLatencyMs: ReturnType<typeof latency>;
  byClass: Record<string, ReturnType<typeof latency> & { hitRate: number }>;
  /** The 200 pages alone. */
  okPageLatencyMs: ReturnType<typeof latency>;
  /** The 503s of ADMIT-1, and how long each took to come. */
  refused: ReturnType<typeof latency>;
  /** Pages drawn a second (cache misses and 404s drawn). */
  drawnPerSecond: number;
  /** ADMIT-2's answers beside the load, by kind. */
  probes: Record<string, ReturnType<typeof latency> & { statuses: Record<string, number> }>;
  /** Of the 200 pages answered, the share the page cache answered. */
  hitRate: number;
  serverCores: number;
  serverPeakMb: number;
  serverEndMb: number;
  postgresCores: number;
  postgresPeakConnections: number;
  /** Per page drawn (a cache miss): the server's CPU, the database's statement time and its transactions. */
  perDrawn: { drawn: number; cpuMs: number; dbActiveMs: number; dbCpuMs: number; xacts: number };
  sender: { cpuCores: number; lateP99Ms: number; lateMaxMs: number; peakMb: number };
  serverErrors: { count: number; first: string[] };
  stoppedAtCeiling: boolean;
}

let probes: Probe[] = [];
/** What needs no drawing, found on the server once it is up: a static file, a page it holds, redirects. */
async function findProbes(server: Production): Promise<Probe[]> {
  const home = await (await fetch(`${server.url}/`)).text();
  const asset = /\b(?:src|href)="(\/[^"]+\.(?:js|css))"/.exec(home)?.[1];
  const published = new Set(pages.map((page) => page.path));
  const stored = ((await db.query("select path from cms_redirects order by path")).rows as { path: string }[]).map((row) => row.path).filter((path) => !published.has(path));
  const some = (list: string[], n: number) => list.filter((_, at) => at % Math.max(1, Math.floor(list.length / n)) === 0).slice(0, n);
  return [
    { kind: "ready", paths: ["/_cms/ready"] },
    { kind: "live", paths: ["/_cms/live"] },
    ...(asset ? [{ kind: "static file", paths: [asset] }] : []),
    { kind: "page held", paths: ["/"] },
    { kind: "missing slash", paths: some(pages.map((page) => `${page.path}/`).filter((path) => path !== "//"), 400) },
    ...(stored.length > 0 ? [{ kind: "stored redirect", paths: some(stored, 400) }] : []),
  ];
}

async function run(name: string, server: Production, arrivals: Arrival[], progress: Progress): Promise<RunResult> {
  const stem = join(runs, `${part}-${name.replace(/\W+/g, "-")}`);
  const file = `${stem}.arrivals.json`;
  const out = `${stem}.sent.json`;
  await writeFile(file, JSON.stringify(arrivals));
  const probesFile = `${stem}.probes.json`;
  await writeFile(probesFile, JSON.stringify(probes));
  const seconds = Math.ceil((arrivals.at(-1)?.at ?? 0) / 1000);
  progress.phase(`${name}: ${arrivals.length} requests over ${seconds} s`, seconds);
  const logFrom = server.log.length;
  const before = { server: await processStat(server.pid), pgCpu: await postgresCpuS(), pg: await postgresStat() };
  const started = Date.now();
  const sender = Bun.spawn(["bun", join(import.meta.dir, "load-send.ts"), file, server.url, out, probesFile], { cwd: app, stdout: "inherit", stderr: "inherit" });
  let serverPeakMb = before.server?.rssMb ?? 0;
  let senderPeakMb = 0;
  let peakConnections = before.pg.connections;
  let stoppedAtCeiling = false;
  let ended = false;
  void sender.exited.then(() => (ended = true));
  while (!ended) {
    await Bun.sleep(1000);
    const [stat, senderStat, pg] = await Promise.all([processStat(server.pid), processStat(sender.pid), postgresStat().catch(() => undefined)]);
    if (stat) serverPeakMb = Math.max(serverPeakMb, stat.rssMb);
    if (senderStat) senderPeakMb = Math.max(senderPeakMb, senderStat.rssMb);
    if (pg) peakConnections = Math.max(peakConnections, pg.connections);
    if (stat && stat.rssMb > SERVER_CEILING_MB && !stoppedAtCeiling) {
      stoppedAtCeiling = true;
      console.error(`${name}: the server holds ${Math.round(stat.rssMb)} MB, past ${SERVER_CEILING_MB}; the run stops here.`);
      sender.kill("SIGTERM");
    }
    progress.set(Math.min(seconds, Math.round((Date.now() - started) / 1000)));
  }
  const wallS = (Date.now() - started) / 1000;
  const after = { server: await processStat(server.pid), pgCpu: await postgresCpuS(), pg: await postgresStat() };
  const sent = JSON.parse(await readFile(out, "utf8")) as { results: Sent[]; probed: Probed[]; wallMs: number; cpuMs: number };
  const byProbe: RunResult["probes"] = {};
  for (const kind of new Set(sent.probed.map((each) => each.kind))) {
    const these = sent.probed.filter((each) => each.kind === kind);
    const statuses: Record<string, number> = {};
    for (const each of these) statuses[each.status] = (statuses[each.status] ?? 0) + 1;
    byProbe[kind] = { ...latency(these.map((each) => each.ms)), statuses };
  }
  const results = sent.results;
  const byStatus: Record<string, number> = {};
  for (const each of results) byStatus[each.status] = (byStatus[each.status] ?? 0) + 1;
  const failed = results.filter((each) => each.status === 0 || (each.status >= 500 && each.status !== 503)).length;
  const pagesAnswered = results.filter((each) => arrivals[each.i]!.kind === "page");
  const byClass: RunResult["byClass"] = {};
  const classes = new Set(pagesAnswered.map((each) => arrivals[each.i]!.class));
  for (const name of classes) {
    const these = pagesAnswered.filter((each) => arrivals[each.i]!.class === name);
    const ok = these.filter((each) => each.status === 200);
    byClass[name] = { ...latency(these.map((each) => each.ms)), hitRate: round(ok.filter((each) => each.cache === "hit").length / Math.max(1, ok.length), 3) };
  }
  const ok = pagesAnswered.filter((each) => each.status === 200);
  const drawn = results.filter((each) => each.cache === "miss" || (each.status === 404 && each.cache !== "hit")).length;
  const cpuS = (after.server?.cpuS ?? 0) - (before.server?.cpuS ?? 0);
  const lates = results.map((each) => each.late).sort((a, b) => a - b);
  const logged = server.log.slice(logFrom).filter(isServerError);
  return {
    name,
    seconds: round(wallS),
    sent: arrivals.length,
    answered: results.filter((each) => each.status !== 0).length,
    rps: round(arrivals.length / Math.max(1, seconds)),
    byStatus,
    failedShare: round(failed / Math.max(1, results.length), 4),
    unsent: arrivals.length - results.length,
    latencyMs: latency(results.map((each) => each.ms)),
    pageLatencyMs: latency(pagesAnswered.map((each) => each.ms)),
    okPageLatencyMs: latency(pagesAnswered.filter((each) => each.status === 200).map((each) => each.ms)),
    refused: latency(results.filter((each) => each.status === 503).map((each) => each.ms)),
    drawnPerSecond: round(drawn / wallS),
    probes: byProbe,
    byClass,
    hitRate: round(ok.filter((each) => each.cache === "hit").length / Math.max(1, ok.length), 3),
    serverCores: round(cpuS / wallS, 2),
    serverPeakMb: Math.round(serverPeakMb),
    serverEndMb: Math.round(after.server?.rssMb ?? 0),
    postgresCores: round((after.pgCpu - before.pgCpu) / wallS, 2),
    postgresPeakConnections: peakConnections,
    perDrawn: {
      drawn,
      cpuMs: round((cpuS * 1000) / Math.max(1, drawn)),
      dbActiveMs: round((after.pg.activeMs - before.pg.activeMs) / Math.max(1, drawn), 2),
      dbCpuMs: round(((after.pgCpu - before.pgCpu) * 1000) / Math.max(1, drawn), 2),
      xacts: round((after.pg.xacts - before.pg.xacts) / Math.max(1, drawn), 2),
    },
    sender: { cpuCores: round(sent.cpuMs / sent.wallMs, 2), lateP99Ms: round(percentile(lates, 99)), lateMaxMs: round(lates.at(-1) ?? 0), peakMb: Math.round(senderPeakMb) },
    serverErrors: { count: logged.length, first: [...new Set(logged.map((line) => line.text.slice(0, 200)))].slice(0, 5) },
    stoppedAtCeiling,
  };
}

const say = (result: RunResult) =>
  console.error(
    `${result.name}: ${result.sent} sent (${result.rps}/s), failed ${(result.failedShare * 100).toFixed(2)}%, 503s ${result.refused.n} (p95 ${result.refused.p95} ms), drawn ${result.drawnPerSecond}/s, 200s p95 ${result.okPageLatencyMs.p95} ms, p50 ${result.latencyMs.p50} p95 ${result.latencyMs.p95} p99 ${result.latencyMs.p99} max ${result.latencyMs.max} ms, hits ${result.hitRate}, server ${result.serverCores} cores ${result.serverPeakMb} MB, postgres ${result.postgresCores} cores ${result.postgresPeakConnections} conns, sender late p99 ${result.sender.lateP99Ms} ms`,
  );

// ---- The scenarios.

const scenarios = profile.scenarios;
const top = (name: PageClass, rank = 0) => catalog.byClass.get(name)?.addresses[rank];
function scenario(name: string, warm: boolean): { stretches: Stretch[]; draw: Draw } {
  const scale = (stretches: Stretch[]) => stretches.map((each) => ({ ...each, rps: each.rps * times }));
  if (name === "steady") return { stretches: scale([{ seconds: 60, rps: scenarios.steady_state.rps.documents_200_304 }]), draw: {} };
  if (name === "busy") return { stretches: scale([{ seconds: 60, rps: scenarios.busy_minute.rps.documents_200_304 }]), draw: {} };
  if (name === "newsletter") {
    const burst = scenarios.weekly_newsletter_burst;
    const share = (key: string) => burst.concentration[key] ?? 0;
    // Live's /forward/ isn't among the imported pages: the most requested hub stands in for it.
    const focus = [
      { address: top("hub_and_other_builder_pages"), share: share("/forward/") },
      { address: top("answers_country"), share: share("top_national_answer_page") },
      { address: top("home"), share: share("/") },
    ].flatMap(({ address, share }) => (address ? [{ path: address.path, class: address.class, share }] : []));
    const minutes = newsletterMinutes(burst.peak_minute_rps.documents_200_304, burst.six_minute_document_total);
    return { stretches: scale(warm ? minutes.filter((each) => each.rps === burst.peak_minute_rps.documents_200_304) : minutes), draw: { focus, queries: burst.query_strings } };
  }
  if (name === "election") {
    const night = scenarios.flash_crowd_election_night;
    const first = night.concentration_documents_200.top_1_path?.replace(/\/$/, "");
    const article = pages.find((page) => page.path === first && page.class === "articles") ?? top("articles");
    const second = top("articles", catalog.byClass.get("articles")!.addresses[0] === article ? 1 : 0);
    const focus = [
      ...(article ? [{ path: article.path, class: article.class, share: night.concentration_documents_200.top_1_share }] : []),
      ...(second ? [{ path: second.path, class: second.class, share: night.concentration_documents_200.top_2_share - night.concentration_documents_200.top_1_share }] : []),
    ];
    const peak = { seconds: 60, rps: night.peak_minute_rps.documents_200_304 };
    return { stretches: scale(warm ? [peak] : [{ seconds: 300, rps: night.sustained_4h_rps.documents_200_304 }, peak]), draw: { focus } };
  }
  throw new Error(`No scenario "${name}"`);
}

const env = (extra: Record<string, string> = {}) => ({ CMS_REMOTE_STANDIN: join(runs, "remote-asked.txt"), ...drawEnv, ...extra });
const start = async (extra: Record<string, string> = {}, build = false) => {
  const server = await startProduction({ name: "load", port: PORT, build, env: env(extra) });
  probes = await findProbes(server);
  return server;
};
const cacheEnv: Record<string, string> = cacheMb ? { CMS_PAGE_CACHE_BYTES: String(Number(cacheMb) * 1024 * 1024) } : {};

const progress = new Progress(`load-${part}`, 1);
const results: RunResult[] = [];
const extra: Record<string, unknown> = {};
let server: Production | undefined;
try {
  if (args.includes("--build")) {
    progress.phase("building into dist/e2e-load");
    server = await start(cacheEnv, true);
    await server.stop();
    server = undefined;
  }
  const label = `${part}${times === 1 ? "" : `-x${times}`}${cacheMb ? `-${cacheMb}mb` : ""}${Object.entries(drawEnv)
    .map(([name, value]) => `-${name.slice("CMS_DRAW_".length).toLowerCase()}${value}`)
    .join("")}`;
  if (part === "slice") {
    server = await start(cacheEnv);
    results.push(await run("slice", server, schedule(catalog, [{ seconds: 30, rps: scenarios.steady_state.rps.documents_200_304 }]), progress));
  } else if (part === "ramp") {
    server = await start(cacheEnv);
    const factor = perDocument(catalog);
    for (let total = 10; total <= 1280; total *= 2) {
      const result = await run(`${total} a second`, server, schedule(catalog, [{ seconds: 30, rps: total / factor }], {}, 86 + total), progress);
      results.push(result);
      say(result);
      if (result.latencyMs.p95 > 1000 || result.failedShare > 0.01 || result.refused.n > result.sent * 0.01 || result.stoppedAtCeiling) break;
    }
  } else if (part === "calibrate") {
    const factor = perDocument(catalog);
    for (const limit of [2, 4, 8, 16]) {
      server = await start({ CMS_DRAW_LIMIT: String(limit) });
      await run(`warm-up ${limit}`, server, schedule(catalog, [{ seconds: 10, rps: 20 / factor }], {}, 5), progress);
      const result = await run(`limit ${limit}`, server, schedule(catalog, [{ seconds: 30, rps: 80 / factor }], {}, 166), progress);
      results.push(result);
      say(result);
      await server.stop();
      server = undefined;
    }
  } else if (part === "types") {
    server = await start({ CMS_PAGE_CACHE_BYTES: "0" });
    // The first pages of a process pay for its warming up; the 404 page is drawn once before as well.
    await run("warm-up", server, schedule(catalog, [{ seconds: 10, rps: 5 }], {}, 1), progress);
    for (const name of catalog.byClass.keys()) {
      const result = await run(name, server, schedule(catalog, [{ seconds: 15, rps: 5 }], { only: name, bare: true }, 7), progress);
      results.push(result);
      say(result);
    }
  } else if (part === "start") {
    const starts: Record<string, number>[] = [];
    const county = top("answers_county", 500)!;
    const article = top("articles", 50)!;
    for (let attempt = 0; attempt < 3; attempt++) {
      const began = performance.now();
      server = await start(cacheEnv);
      const ready = performance.now() - began;
      const idle = await processStat(server.pid);
      const timed = async (path: string) => {
        const at = performance.now();
        await (await fetch(server!.url + path)).arrayBuffer();
        return round(performance.now() - at);
      };
      starts.push({ readyMs: round(ready), idleMb: Math.round(idle?.rssMb ?? 0), firstCountyMs: await timed(county.path), firstArticleMs: await timed(article.path), againCountyMs: await timed(county.path), secondCountyMs: await timed(top("answers_county", 501)!.path) });
      await server.stop();
      server = undefined;
    }
    extra.starts = starts;
    console.error(JSON.stringify(starts));
  } else {
    server = await start(cacheEnv);
    for (const warm of [false, true]) {
      const { stretches, draw } = scenario(part, warm);
      const result = await run(warm ? "warm" : "cold", server, schedule(catalog, stretches, draw, warm ? 87 : 86), progress);
      results.push(result);
      say(result);
    }
  }
  const catalogCounts = Object.fromEntries([...catalog.byClass].map(([name, { addresses }]) => [name, addresses.length]));
  await writeFile(join(runs, `${label}.json`), JSON.stringify({ part: label, at: new Date().toISOString(), catalog: catalogCounts, perDocument: round(perDocument(catalog), 3), results, ...extra }, null, 1));
  progress.finish(true);
} catch (error) {
  progress.finish(false);
  throw error;
} finally {
  await server?.stop();
  await db.close();
}
