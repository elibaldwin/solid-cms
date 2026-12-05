// PEAK-1: the load replay's sender, a process of its own so the server's work doesn't slow it: each request leaves at
// its arrival time whatever the answers before it are doing, and its time is to the last byte of the answer.
//   bun scripts/measuring/load-send.ts <arrivals.json> <origin> <results.json> [probes.json]
// With probes (ADMIT-2), it also asks one of them every 250 ms in turn, beside the load: what needs no drawing.
import { readFileSync, writeFileSync } from "node:fs";
import type { Arrival } from "./load-profile";

export interface Sent {
  /** Index into the arrivals. */
  i: number;
  /** How late it left, in milliseconds. */
  late: number;
  ms: number;
  /** 0 when it failed or timed out. */
  status: number;
  cache: string;
  bytes: number;
}

export interface Probe {
  kind: string;
  paths: string[];
}
export interface Probed {
  kind: string;
  ms: number;
  status: number;
}

const TIMEOUT_MS = 20_000;
const [file, origin, out, probesFile] = process.argv.slice(2);
const probes = probesFile ? (JSON.parse(readFileSync(probesFile, "utf8")) as Probe[]) : [];
const probed: Probed[] = [];
const arrivals = JSON.parse(readFileSync(file!, "utf8")) as Arrival[];
const results: Sent[] = [];
const started = performance.now();
const cpu = process.cpuUsage();
const pending = new Set<Promise<void>>();

async function send(i: number, arrival: Arrival) {
  const left = performance.now();
  const late = left - started - arrival.at;
  try {
    const response = await fetch(origin + arrival.path, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "text/html", "user-agent": "cms-load-replay" } });
    const body = await response.arrayBuffer();
    results.push({ i, late, ms: performance.now() - left, status: response.status, cache: response.headers.get("x-cms-cache") ?? "-", bytes: body.byteLength });
  } catch {
    results.push({ i, late, ms: performance.now() - left, status: 0, cache: "-", bytes: 0 });
  }
}

const finish = () => {
  const used = process.cpuUsage(cpu);
  writeFileSync(out!, JSON.stringify({ results, probed, wallMs: performance.now() - started, cpuMs: (used.user + used.system) / 1000 }));
};

let probing = probes.length > 0;
async function probe() {
  for (let turn = 0; probing; turn++) {
    const { kind, paths } = probes[turn % probes.length]!;
    const path = paths[Math.floor(turn / probes.length) % paths.length]!;
    const at = performance.now();
    try {
      const response = await fetch(origin + path, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "cms-load-replay" } });
      await response.arrayBuffer();
      probed.push({ kind, ms: performance.now() - at, status: response.status });
    } catch {
      probed.push({ kind, ms: performance.now() - at, status: 0 });
    }
    await Bun.sleep(Math.max(0, 250 - (performance.now() - at)));
  }
}
const probeLoop = probe();
// Stopped early (the server's memory past its ceiling): what was answered so far is kept.
process.once("SIGTERM", () => {
  finish();
  process.exit(0);
});

let next = 0;
while (next < arrivals.length) {
  const now = performance.now() - started;
  while (next < arrivals.length && arrivals[next]!.at <= now) {
    const done = send(next, arrivals[next]!);
    pending.add(done);
    void done.then(() => pending.delete(done));
    next++;
  }
  if (next < arrivals.length) await Bun.sleep(Math.max(0, Math.min(5, arrivals[next]!.at - (performance.now() - started))));
}
await Promise.all(pending);
probing = false;
await probeLoop;
finish();
