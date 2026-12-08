import { join } from "node:path";
import { root } from "./docker";
import { e2eJobs } from "./e2e";
import { runAll, type Job } from "./parallel";
import { Progress } from "../packages/e2e/src/progress";
import { claimRun } from "./run";
import { readWorkspaces } from "./workspace";

// The slow part of `bun run verify`, after typecheck and lint: every package's and app's unit tests, core's on PGlite
// too, and every app's browser tests in both builds, a few at a time (GATE-2), with one retry for a browser test.
claimRun();
process.env.CMS_E2E_RETRIES ??= "1";
const unit: Job[] = readWorkspaces(root)
  .filter((workspace) => workspace.scripts.test)
  .map((workspace) => ({ name: `test ${workspace.dir.split("/").at(-1)}`, command: ["bun", "run", "test"], cwd: join(root, workspace.dir) }));
const core = unit.findIndex((job) => job.name === "test core");
const jobs: Job[] = [
    // The longest first, so the run isn't as long as its last job.
    ...e2eJobs(),
    ...unit.splice(core, 1),
    { name: "test:pglite", command: ["bun", "run", "test:pglite"], cwd: join(root, "packages/core") },
    ...unit,
];
const progress = new Progress("verify", jobs.length, { print: console.log });
const going = new Set<string>();
const { ok } = await runAll(jobs, {
  onStart: (job) => {
    going.add(job.name);
    progress.phase(`running ${[...going].join(", ")}`);
  },
  onEnd: (job) => {
    going.delete(job.name);
    progress.phase(going.size ? `running ${[...going].join(", ")}` : "finishing");
    progress.tick();
  },
});
progress.finish(ok);
process.exit(ok ? 0 : 1);
