import type { RunLimits } from "./guard";

// GUARD-1: every routine run over a minute, as "cms-guard <run>" starts it: its command, the time it
// usually takes (it is stopped at twice that), what it may hold (2 GB unless a measured reason says otherwise), and
// whether it keeps .data/progress.json current (stopped after three minutes without a write).

export interface Run extends RunLimits {
  cmd: string[];
  /** Where it runs, from the repository's root. */
  cwd?: string;
}

const usafacts = "apps/usafacts";

export const runs: Record<string, Run> = {
  // 2m56s at M71 (a0bfeac).
  check: { cmd: ["bun", "scripts/check.ts"], usualSeconds: 180, memoryMb: 4500, why: "its typecheck runs every package's tsc at once: 3.71 GB at M71" },
  // 5m21s to 6m10s from M65 to M70, in PROGRESS.
  verify: {
    cmd: ["sh", "-c", "bun scripts/db.ts up --clean-tests && bun run typecheck && bun run lint && bun run --filter './apps/*' migrations:check && bun scripts/verify.ts"],
    usualSeconds: 360,
    memoryMb: 4500,
    why: "it starts with the same typecheck as check, 3.71 GB at M71; its jobs after that are measured by the guard's last line",
    progress: true,
  },
  // 3m42s to 3m47s, at most 1.21 GB (M64, M68).
  "import:full": { cmd: ["bun", "scripts/import/import-full.ts"], cwd: usafacts, usualSeconds: 225, progress: true },
  // The fidelity run with shots, 15m08s; a quick or partial run takes less.
  fidelity: { cmd: ["bun", "scripts/fidelity/fidelity.ts"], cwd: usafacts, usualSeconds: 908, progress: true },
  sweep: { cmd: ["bun", "scripts/audits/sweep.ts"], cwd: usafacts, usualSeconds: 277, progress: true },
  // DEPS-4's sample: 41 s and 132 MB on today's tags (M71).
  deps: { cmd: ["bun", "scripts/measuring/deps.ts"], cwd: usafacts, usualSeconds: 60, progress: true },
  // M70's reads, 50 pages a type.
  reads: { cmd: ["bun", "scripts/measuring/reads.ts"], cwd: usafacts, usualSeconds: 60 },
  // ISLAND-6: a production build and seven pages. Costed on one page first (M73).
  islands: { cmd: ["bun", "scripts/measuring/islands.ts"], cwd: usafacts, usualSeconds: 60 },
  // CSSFILE-5: a production build and the same seven pages, each visited first and after the home page (M74).
  stylesheet: { cmd: ["bun", "scripts/measuring/stylesheet.ts"], cwd: usafacts, usualSeconds: 60 },
  // TYPED-1: a production build, a sample of 1,013 pages and eleven pages each visited first and after the home page. 77 s and 1.6 GB without the build (M84).
  "client-entry": { cmd: ["bun", "scripts/measuring/client-entry.ts"], cwd: usafacts, usualSeconds: 120 },
  // PEAK-1: one part of the load replay a run, each under ten minutes; the slice was costed first (M86).
  load: { cmd: ["bun", "scripts/measuring/load-replay.ts"], cwd: usafacts, usualSeconds: 300, progress: true },
  // SHIP-1: an app's container image, built in Docker; the guard times it (Docker's memory is the VM's, not this tree's).
  image: { cmd: ["bun", "scripts/image.ts"], usualSeconds: 300 },
  // BLOB-3: the sizes of the images already held, made once. A sample of 100 of USAFacts' 2,217 took 24.4 s at 561 MB
  // (M89), so all should take about nine minutes.
  "media-sizes": { cmd: ["bunx", "cms", "media", "sizes"], cwd: usafacts, usualSeconds: 600 },
  // Not yet timed under the guard: ten minutes, GUARD-2's ceiling, until it is.
  measure: { cmd: ["sh", "-c", "bun scripts/measuring/measure.ts && bunx playwright test -c playwright.measure.config.ts"], cwd: usafacts, usualSeconds: 300 },
};
