import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { root } from "./docker";
import { runAll, type Job } from "./parallel";
import { claimRun } from "./run";

/**
 * Every app's browser tests, a few apps at a time. Each app has its own ports and databases, so they don't meet.
 *   bun scripts/e2e.ts                  every app
 *   bun scripts/e2e.ts demo-news        some of them
 * One app on its own is still `bun run e2e` in its folder.
 */
// The reference app's suite is the longest, so it asks for the most workers.
const WORKERS: Record<string, number> = { reference: 3 };
const ORDER = ["reference", "demo-news", "demo-restaurant", "demo-store", "usafacts", "hello"];

export function e2eJobs(only: readonly string[] = [], args: readonly string[] = []): Job[] {
  return readdirSync(join(root, "apps"))
    .filter((name) => existsSync(join(root, "apps", name, "package.json")) && (only.length === 0 || only.includes(name)))
    .filter((name) => Boolean((JSON.parse(readFileSync(join(root, "apps", name, "package.json"), "utf8")) as { scripts?: Record<string, string> }).scripts?.e2e))
    .sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99))
    .map((name) => ({ name: `e2e ${basename(name)}`, command: ["bunx", "playwright", "test", ...args], cwd: join(root, "apps", name), workers: Number(process.env.E2E_WORKERS ?? WORKERS[name] ?? 2) }));
}

if (import.meta.main) {
  claimRun();
  process.exit((await runAll(e2eJobs(process.argv.slice(2)))).ok ? 0 : 1);
}
