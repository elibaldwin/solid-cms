import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { usingPglite } from "../src/test/db";
import { DEPTH, block, setup } from "../src/test/fixture";

// PG-6: the FETCH-2 timing. A page with 200 references, each the head of a 6-deep chain, read in one round trip.
//   bun scripts/bench-fetch.ts                       (Docker Postgres)
//   CMS_TEST_DB=pglite bun scripts/bench-fetch.ts    (PGlite, in memory)
const { cms, log, raw } = await setup();
const COUNT = 200;
const heads: string[] = [];
for (let index = 0; index < COUNT; index++) {
  let next: string | undefined;
  for (let level = DEPTH; level >= 1; level--) {
    const id: string = await cms.create(`node${level}`, { label: `${index}/${level}`, ...(next ? { next } : {}) });
    await cms.publish(id);
    next = id;
  }
  heads.push(next!);
}
await cms.publish(await cms.create("landingPage", { title: "Chain", path: "/bench", blocks: heads.map((link) => block("Chain6", { link })) }));
if (!process.env.NO_ANALYZE) await raw.query("analyze");

const first = performance.now();
await cms.fetchPage("/bench");
const firstMs = performance.now() - first;
log.reset();
const samples: number[] = [];
for (let run = 0; run < 200; run++) {
  const started = performance.now();
  await cms.fetchPage("/bench");
  samples.push(performance.now() - started);
}
const roundTrips = log.count / samples.length;
const { deps } = await cms.fetchPage("/bench");
samples.sort((a, b) => a - b);
const at = (q: number) => Number(samples[Math.min(samples.length - 1, Math.floor(q * samples.length))]!.toFixed(2));
const result = {
  measuredAt: new Date().toISOString(),
  database: usingPglite ? "PGlite in memory, in process" : "PostgreSQL 17 in Docker (OrbStack), over TCP on localhost",
  page: { references: COUNT, depth: DEPTH, entriesRead: deps.length, roundTripsPerRead: roundTrips },
  firstReadMs: Number(firstMs.toFixed(2)),
  fetchPageMs: { median: at(0.5), p95: at(0.95), min: at(0), runs: samples.length },
};
const dir = join(import.meta.dir, "..", "measurements");
await mkdir(dir, { recursive: true });
await writeFile(join(dir, `fetch.${usingPglite ? "pglite" : "postgres"}.json`), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
await raw.close();
