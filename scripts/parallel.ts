/** One command of several run side by side, its output prefixed with its name. */
export interface Job {
  name: string;
  command: string[];
  cwd: string;
  env?: Record<string, string>;
}

/** Lines worth repeating at the end: the test runners' counts. */
const SUMMARY = /(^|:)\s+(\d+ (passed|failed|flaky|did not run|pass|fail)\b|Tests\s+\d+)/;

/**
 * Runs jobs at the same time, each line of their output prefixed with the job's name, then repeats each job's test
 * counts and whether it passed. Resolves true only if every job exited 0.
 */
export async function runAll(jobs: readonly Job[]): Promise<boolean> {
  const width = Math.max(...jobs.map((job) => job.name.length));
  const summaries = new Map<string, string[]>();
  const pipe = async (job: Job, stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder();
    let rest = "";
    const emit = (line: string) => {
      if (SUMMARY.test(line)) summaries.set(job.name, [...(summaries.get(job.name) ?? []), line.trim()]);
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
  const results = await Promise.all(
    jobs.map(async (job) => {
      const child = Bun.spawn(job.command, { cwd: job.cwd, env: { ...process.env, FORCE_COLOR: "0", CMS_DB_READY: "1", ...job.env }, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
      await Promise.all([pipe(job, child.stdout), pipe(job, child.stderr)]);
      const code = await child.exited;
      return { job, code, seconds: (performance.now() - started) / 1000 };
    }),
  );
  console.log("");
  for (const { job, code, seconds } of results) {
    console.log(`${code === 0 ? "✓" : "✘"} ${job.name.padEnd(width)}  ${seconds.toFixed(0)}s  ${(summaries.get(job.name) ?? []).join(" · ")}`);
  }
  return results.every((result) => result.code === 0);
}
