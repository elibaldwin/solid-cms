import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { root } from "./docker";
import { runAll, type Job } from "./parallel";
import { claimRun } from "./run";

/**
 * Every app's browser tests at once. Each app has its own ports and databases, so they don't meet; each gets a few
 * Playwright workers so that together they don't oversubscribe the machine.
 *   bun scripts/e2e.ts                  every app
 *   bun scripts/e2e.ts demo-news        some of them
 * One app on its own is still `bun run e2e` in its folder.
 */
// The reference app's suite is four times the others', so it gets the most workers: the run is as long as it is.
const WORKERS: Record<string, number> = { reference: 4 };
const workersFor = (app: string) => Number(process.env.E2E_WORKERS ?? WORKERS[app] ?? 2);

export function e2eJobs(only: readonly string[] = []): Job[] {
  return readdirSync(join(root, "apps"))
    .map((name) => join(root, "apps", name))
    .filter((app) => existsSync(join(app, "package.json")) && (only.length === 0 || only.includes(basename(app))))
    .filter((app) => Boolean((JSON.parse(readFileSync(join(app, "package.json"), "utf8")) as { scripts?: Record<string, string> }).scripts?.e2e))
    .map((app) => ({ name: `e2e ${basename(app)}`, command: ["bunx", "playwright", "test", `--workers=${workersFor(basename(app))}`], cwd: app }));
}

if (import.meta.main) claimRun();
if (import.meta.main) process.exit((await runAll(e2eJobs(process.argv.slice(2)))) ? 0 : 1);
