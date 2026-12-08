import { join } from "node:path";
import { root } from "./docker";
import { runAll, type Job } from "./parallel";
import { claimRun } from "./run";
import { readWorkspaces, withDependents, workspaceOf, type Workspace } from "./workspace";

/**
 * `bun run check`: the gate for a commit (GATE-3). Typecheck and lint, then only the tests for what changed: the
 * working tree against HEAD (staged, unstaged and untracked), or against a ref.
 *   bun run check                 what the working tree changes
 *   bun run check --since main    what changed since main, the working tree included
 *   bun run check --dry           say what would run, and run nothing
 * No PGlite pass, no production builds and no page sweep: those are verify's.
 */

export interface CheckPlan {
  typecheck: boolean;
  lint: boolean;
  /** Workspace directories whose unit tests run. */
  unit: string[];
  /** App directories whose browser tests run, on the dev build. */
  browser: string[];
  /** Why each part was chosen, and what was left out. */
  reasons: string[];
  skipped: string[];
}

/** Files of the tests' own tooling, which the e2e package's tests cover. */
const TOOLING = /^scripts\//;
/** Files nothing runs: the docs, and the QA rounds' flows and reports. */
const INERT = /^(docs\/|qa\/|[^/]+\.md$|\.claude\/)/;

/** Marked here rather than in its package.json, which the getting-started guide shows as it is; its test reads the guides. */
const ALWAYS_HERE = ["apps/hello"];

/**
 * What to run for a set of changed files, from the workspace's dependency graph. A workspace whose package.json says
 * `"checkAlways": true` runs its unit tests on any change: those that take about three seconds or less (measured
 * 2026-11-27), some of which read files outside their own package, which the graph doesn't see (UI-4 reads the editor's
 * code). Core (about 100 s), usafacts (14 s), demo-news (7 s) and the e2e package (4 s) run when what they cover
 * changes, and always in verify.
 */
export function planCheck(workspaces: readonly Workspace[], files: readonly string[]): CheckPlan {
  const always = (workspace: Workspace) => workspace.checkAlways || ALWAYS_HERE.includes(workspace.dir);
  const reasons: string[] = [];
  const changed = new Set<string>();
  let everything = false;
  for (const path of files) {
    const workspace = workspaceOf(workspaces, path);
    if (workspace) changed.add(workspace.name);
    else if (TOOLING.test(path)) {
      const e2e = workspaces.find((each) => each.dir === "packages/e2e");
      if (e2e) changed.add(e2e.name);
    } else if (!INERT.test(path)) everything = true;
  }
  const code = files.some((path) => !INERT.test(path));
  const roots = everything ? workspaces.map((workspace) => workspace.name) : [...changed];
  const closure = withDependents(workspaces, roots);
  const inClosure = workspaces.filter((workspace) => closure.has(workspace.name));
  const isApp = (workspace: Workspace) => workspace.dir.startsWith("apps/");
  if (files.length === 0) reasons.push("nothing has changed");
  else if (!code) reasons.push(`only docs and QA files changed (${files.length}): lint, and no tests`);
  if (everything) reasons.push(`a file every package reads changed (${files.filter((path) => !workspaceOf(workspaces, path) && !TOOLING.test(path) && !INERT.test(path)).join(", ")}): every package's unit tests`);
  for (const name of changed) {
    const workspace = workspaces.find((each) => each.name === name)!;
    const dependents = [...withDependents(workspaces, [name])].filter((other) => other !== name);
    reasons.push(`${workspace.dir} changed${dependents.length > 0 ? `, and ${dependents.length} depend on it: ${dependents.map((other) => workspaces.find((each) => each.name === other)!.dir).join(", ")}` : ""}`);
  }
  const unit = workspaces.filter((workspace) => workspace.scripts.test && (closure.has(workspace.name) || (files.length > 0 && always(workspace)))).map((workspace) => workspace.dir);
  const added = unit.filter((dir) => !inClosure.some((workspace) => workspace.dir === dir));
  if (added.length > 0) reasons.push(`quick unit tests, run on every change: ${added.join(", ")}`);
  const browser = new Set<string>();
  if (everything && workspaces.some((each) => each.dir === "apps/reference")) browser.add("apps/reference");
  for (const workspace of workspaces.filter((each) => changed.has(each.name))) {
    if (isApp(workspace)) {
      if (workspace.scripts.e2e) browser.add(workspace.dir);
    } else if (inClosure.some((other) => isApp(other) && withDependents(workspaces, [workspace.name]).has(other.name))) {
      // A shared package's behavior is tested once, in the reference app.
      if (workspaces.some((each) => each.dir === "apps/reference")) browser.add("apps/reference");
    }
  }
  if (browser.size > 0) reasons.push(`browser tests on the dev build: ${[...browser].join(", ")}`);
  const skipped = [
    ...workspaces.filter((workspace) => workspace.scripts.test && !unit.includes(workspace.dir)).map((workspace) => `${workspace.dir}'s unit tests`),
    ...workspaces.filter((workspace) => workspace.scripts.e2e && !browser.has(workspace.dir)).map((workspace) => `${workspace.dir}'s browser tests`),
    "core's PGlite pass, the production builds and the page sweep (verify's)",
  ];
  return { typecheck: code, lint: files.length > 0, unit, browser: [...browser], reasons, skipped };
}

async function git(...args: string[]): Promise<string[]> {
  const out = await Bun.$`git ${args}`.cwd(root).quiet().text();
  return out.split("\n").filter(Boolean);
}

/** The files the working tree changes against HEAD (or a ref), untracked ones included. */
export async function changedFiles(since = "HEAD"): Promise<string[]> {
  const [diff, untracked] = await Promise.all([git("diff", "--name-only", since), git("ls-files", "--others", "--exclude-standard")]);
  return [...new Set([...diff, ...untracked])].sort();
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const since = args.includes("--since") ? args[args.indexOf("--since") + 1] : undefined;
  const files = await changedFiles(since);
  const workspaces = readWorkspaces(root);
  const plan = planCheck(workspaces, files);
  console.log(`check: ${files.length} files changed against ${since ?? "HEAD"}.`);
  for (const reason of plan.reasons) console.log(`  - ${reason}`);
  console.log(`Runs: ${[plan.typecheck && "typecheck", plan.lint && "lint", ...plan.unit.map((dir) => `unit tests in ${dir}`), ...plan.browser.map((dir) => `browser tests in ${dir} (dev)`)].filter(Boolean).join("; ") || "nothing"}.`);
  console.log(`Skips: ${plan.skipped.join("; ")}.`);
  if (args.includes("--dry")) process.exit(0);
  const started = performance.now();
  const step = async (command: string[]) => (await Bun.spawn(command, { cwd: root, stdout: "inherit", stderr: "inherit" }).exited) === 0;
  // BASE-3, whatever changed: a font or an environment file is caught the commit it is added in.
  if (!(await step(["bun", "scripts/tracked.ts"]))) process.exit(1);
  // DOCS-1, whatever changed: the requirement table and the decisions' index are current, so a docs-only commit
  // can't leave them stale for verify to find.
  if (!(await step(["bun", "scripts/requirements.ts"]))) process.exit(1);
  if (!(await step(["bun", "scripts/decisions.ts"]))) process.exit(1);
  // ONE-5, whatever changed: core exports only what the apps, packages and guides use, which an app's change can alter.
  if (!(await step(["bun", "test", "packages/core/src/layers.test.ts"]))) process.exit(1);
  // ICON-3, whatever changed: the USAFacts app's components draw their icons from its set, not inline.
  if (!(await step(["bun", "apps/usafacts/scripts/audits/inline-svg.ts"]))) process.exit(1);
  // TYPED-2, whatever changed: the USAFacts app writes no script as a string.
  if (!(await step(["bun", "apps/usafacts/scripts/audits/inline-script.ts"]))) process.exit(1);
  if (plan.typecheck && !(await step(["bun", "run", "typecheck"]))) process.exit(1);
  if (plan.lint && !(await step(["bun", "run", "lint"]))) process.exit(1);
  const tests = plan.unit.length + plan.browser.length > 0;
  // Templates are dropped too when no other run is going, so none is left from code before this change.
  if (tests && !(await step(["bun", "scripts/db.ts", "up", "--clean-tests"]))) process.exit(1);
  claimRun();
  const jobs: Job[] = [
    ...plan.browser.map((dir) => ({ name: `e2e ${dir.split("/")[1]}`, command: ["bunx", "playwright", "test"], cwd: join(root, dir), env: { CMS_E2E_SCOPE: "dev" }, workers: dir === "apps/reference" ? 4 : 2 })),
    ...plan.unit.map((dir) => ({ name: `test ${dir.split("/").at(-1)}`, command: ["bun", "run", "test"], cwd: join(root, dir) })),
  ];
  const ok = jobs.length === 0 || (await runAll(jobs)).ok;
  console.log(`check ${ok ? "passed" : "failed"} in ${((performance.now() - started) / 1000).toFixed(0)}s.`);
  process.exit(ok ? 0 : 1);
}
