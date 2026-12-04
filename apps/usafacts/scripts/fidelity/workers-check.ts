import { readdirSync, readFileSync, existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fidelitySample } from "../../src/measuring/fidelity-sample";

// FID-16: whether more pages can be measured at once without changing what is measured. The same pages are measured at
// one count of workers and at another, each into a folder of its own; the collected data must be the same, and no side
// may reach the time limit. Builds once, then measures twice.
//   bun scripts/fidelity/workers-check.ts 4 8         (and an optional third number: how many pages, 24 by default)

const [base = "4", more = "8", count = "24"] = process.argv.slice(2);
/** Pages whose content moves on its own, so two loads differ whatever the workers: left out of the check. */
const MOVING: Readonly<Record<string, string>> = {
  "/articles/obesity-rate-nearly-triples-united-states-over-last-50-years": "the live page's carousel turns by script, by up to 12 px between loads",
};
const app = resolve(import.meta.dir, "../..");
const step = Math.max(1, Math.floor(fidelitySample.length / Number(count)));
const pages = fidelitySample.filter((page, index) => index % step === 0 && !MOVING[page.path]).slice(0, Number(count)).map((page) => page.path);
const measure = async (workers: string, dir: string, build: boolean) => {
  const run = Bun.spawn(["bun", "scripts/fidelity/fidelity.ts", "--no-record", "--no-score", ...(build ? [] : ["--no-build"]), "--workers", workers, "--pages-dir", dir, ...pages.flatMap((path) => ["--page", path])], { cwd: app, stdout: "pipe", stderr: "pipe", env: process.env });
  const [code, err] = await Promise.all([run.exited, new Response(run.stderr).text()]);
  if (code !== 0) throw new Error(`The run at ${workers} workers failed:\n${err}`);
  return { limited: err.split("\n").filter((line) => /reached the limit|left out/.test(line)), seconds: Number(/in (\d+) s/.exec(err)?.[1] ?? NaN) };
};
const [a, b] = [await mkdtemp(join(tmpdir(), "fidelity-a-")), await mkdtemp(join(tmpdir(), "fidelity-b-"))];
try {
  const first = await measure(base, a, true);
  const second = await measure(more, b, false);
  const differing: string[] = [];
  for (const page of readdirSync(a)) {
    for (const name of readdirSync(join(a, page)).filter((file) => file.endsWith(".json") && file !== "loads.json")) {
      const other = join(b, page, name);
      if (!existsSync(other) || readFileSync(join(a, page, name), "utf8") !== readFileSync(other, "utf8")) differing.push(`${page}/${name}`);
    }
  }
  console.log(`${pages.length} pages: ${base} workers in ${first.seconds} s, ${more} in ${second.seconds} s.`);
  console.log(`At the limit: ${first.limited.length + second.limited.length}${[...first.limited, ...second.limited].map((line) => `\n  ${line.trim()}`).join("")}`);
  console.log(`Collected differently: ${differing.length}${differing.slice(0, 20).map((file) => `\n  ${file}`).join("")}`);
  process.exit(differing.length === 0 && first.limited.length + second.limited.length === 0 ? 0 : 1);
} finally {
  await rm(a, { recursive: true, force: true });
  await rm(b, { recursive: true, force: true });
}
