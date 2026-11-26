import { availableParallelism } from "node:os";

/** One command of several run side by side, its output prefixed with its name. */
export interface Job {
  name: string;
  command: string[];
  cwd: string;
  env?: Record<string, string>;
  /** Playwright workers it would like: a browser job waits until the shared budget has one free. */
  workers?: number;
}

/** A terminal color code, which vitest writes whatever FORCE_COLOR says. */
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
/** Lines worth repeating at the end: the test runners' counts. */
const SUMMARY = /(^|:)\s+(\d+ (passed|failed|flaky|did not run|pass|fail)\b|Tests\s+\d+)/;
/** Playwright's list of the tests that passed only on a retry follows its "N flaky" line. */
const FLAKY_HEAD = /^\s+\d+ flaky$/;
const FLAKY_TEST = /^\s+\[[\w-]+\] › /;

/** How many jobs run at once (GATE-2): CMS_JOBS, or a third of the cores. */
export const jobLimit = () => Number(process.env.CMS_JOBS ?? Math.max(1, Math.round(availableParallelism() / 3)));
/** How many Playwright workers run at once across every job: CMS_WORKERS, or three quarters of the cores. */
export const workerBudget = () => Number(process.env.CMS_WORKERS ?? Math.max(1, Math.round((availableParallelism() * 3) / 4)));

export interface RunResult {
  ok: boolean;
  /** "job › test" for each browser test that passed only on its retry. */
  flaky: string[];
}

/**
 * Runs jobs at most `limit` at a time, in the order given, each line of their output prefixed with the job's name.
 * Browser jobs share a budget of Playwright workers: each takes what it asks for, or what is left, and waits while
 * none is. Then repeats each job's test counts, time and outcome, and every test that needed a retry.
 */
export async function runAll(jobs: readonly Job[], options: { limit?: number; workers?: number; onStart?: (job: Job) => void; onEnd?: (job: Job, code: number) => void } = {}): Promise<RunResult> {
  const limit = options.limit ?? jobLimit();
  const budget = options.workers ?? workerBudget();
  const width = Math.max(...jobs.map((job) => job.name.length));
  const summaries = new Map<string, string[]>();
  const flaky: string[] = [];
  const pipe = async (job: Job, stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder();
    let rest = "";
    let inFlaky = false;
    const emit = (raw: string) => {
      const line = raw.replace(ANSI, "");
      if (SUMMARY.test(line)) summaries.set(job.name, [...(summaries.get(job.name) ?? []), line.trim()]);
      if (FLAKY_HEAD.test(line)) inFlaky = true;
      else if (inFlaky && FLAKY_TEST.test(line)) flaky.push(`${job.name} › ${line.trim()}`);
      else inFlaky = false;
      process.stdout.write(`${job.name.padEnd(width)} │ ${line}\n`);
    };
    for await (const chunk of stream) {
      const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
      rest = lines.pop() ?? "";
      lines.forEach(emit);
    }
    if (rest) emit(rest);
  };
  const started = performance.now();
  const queue = [...jobs];
  let running = 0;
  let free = budget;
  const results: { job: Job; code: number; seconds: number; workers?: number }[] = [];
  let wake = () => {};
  const run = async (job: Job, workers: number | undefined) => {
    const begun = performance.now();
    const command = workers === undefined ? job.command : [...job.command, `--workers=${workers}`];
    process.stdout.write(`${job.name.padEnd(width)} │ started${workers === undefined ? "" : ` with ${workers} workers`}\n`);
    options.onStart?.(job);
    const child = Bun.spawn(command, { cwd: job.cwd, env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1", CMS_DB_READY: "1", ...job.env }, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    await Promise.all([pipe(job, child.stdout), pipe(job, child.stderr)]);
    const code = await child.exited;
    results.push({ job, code, seconds: (performance.now() - begun) / 1000, ...(workers === undefined ? {} : { workers }) });
    options.onEnd?.(job, code);
  };
  await new Promise<void>((done) => {
    wake = () => {
      while (running < limit) {
        const index = queue.findIndex((job) => job.workers === undefined || free > 0);
        if (index < 0) break;
        const [job] = queue.splice(index, 1) as [Job];
        const workers = job.workers === undefined ? undefined : Math.min(job.workers, free);
        if (workers !== undefined) free -= workers;
        running++;
        void run(job, workers).then(() => {
          running--;
          if (workers !== undefined) free += workers;
          wake();
        });
      }
      if (running === 0 && queue.length === 0) done();
    };
    wake();
  });
  console.log("");
  for (const job of jobs) {
    const result = results.find((entry) => entry.job === job);
    if (!result) continue;
    console.log(`${result.code === 0 ? "✓" : "✘"} ${job.name.padEnd(width)}  ${result.seconds.toFixed(0).padStart(4)}s  ${(summaries.get(job.name) ?? []).join(" · ")}`);
  }
  console.log(`\n${((performance.now() - started) / 1000).toFixed(0)}s, at most ${limit} jobs and ${budget} browser workers at once.`);
  if (flaky.length > 0) console.log(`Passed only on a retry:\n${flaky.map((line) => `  ${line}`).join("\n")}`);
  return { ok: results.every((result) => result.code === 0), flaky };
}
