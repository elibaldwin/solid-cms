import { root } from "./docker";
import { e2eJobs } from "./e2e";
import { runAll } from "./parallel";
import { claimRun } from "./run";

// The slow part of `bun run verify`, after typecheck and lint: unit tests on Postgres and on PGlite, and every app's
// browser tests, all at the same time. Exits non-zero if any of them fails.
claimRun();
const ok = await runAll([
  { name: "test", command: ["bun", "run", "test"], cwd: root },
  { name: "test:pglite", command: ["bun", "run", "test:pglite"], cwd: root },
  ...e2eJobs(),
]);
process.exit(ok ? 0 : 1);
