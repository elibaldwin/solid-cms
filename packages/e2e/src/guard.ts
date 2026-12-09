import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { PROGRESS_FILE, duration, progressLine, type ProgressState } from "./progress";

// GUARD-1: a long run stops itself. A run is started in a process group of its own and watched: it is ended, with
// everything it started, when it has gone on for twice its usual time, when it and everything it started hold more than
// its memory, or when a run that writes progress has written none for three minutes.

/** A run's line in the table: how long it usually takes, and what it may hold. */
export interface RunLimits {
  usualSeconds: number;
  /** What it and everything it started may hold together; 2 GB unless a measured reason says otherwise. */
  memoryMb?: number;
  /** Why a run may hold more than 2 GB, as measured. */
  why?: string;
  /** It keeps the progress file current, so three minutes without a write means it has stopped moving. */
  progress?: boolean;
}

export const DEFAULT_MEMORY_MB = 2000;
export const QUIET_MS = 180_000;

export interface GuardOptions {
  name: string;
  limits: RunLimits;
  cmd: readonly string[];
  cwd?: string;
  env?: Record<string, string | undefined>;
  progressFile?: string;
  pollMs?: number;
  quietMs?: number;
  print?: (line: string) => void;
}

export interface GuardResult {
  /** The run's own exit code, or 1 when the guard ended it. */
  code: number;
  /** Which limit the run passed, when the guard ended it. */
  stopped?: "time" | "memory" | "quiet";
  peakMb: number;
  seconds: number;
}

interface Proc {
  pid: number;
  ppid: number;
  pgid: number;
  rssKb: number;
  /** When it started: with the pid, what tells it from a later process given the same pid. */
  start: string;
}

const processes = (): Proc[] =>
  spawnSync("ps", ["-axo", "pid=,ppid=,pgid=,rss=,lstart="], { encoding: "utf8" })
    .stdout.split("\n")
    .map((line) => /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(line))
    .filter((match) => match !== null)
    .map((match) => ({ pid: Number(match[1]), ppid: Number(match[2]), pgid: Number(match[3]), rssKb: Number(match[4]), start: match[5]! }));

const key = (proc: Proc) => `${proc.pid} ${proc.start}`;

/** The run and everything it started: its process group, and every process descended from it, wherever it went. */
export function treeOf(root: number, all: readonly Proc[] = processes()): Proc[] {
  const children = new Map<number, Proc[]>();
  for (const proc of all) children.set(proc.ppid, [...(children.get(proc.ppid) ?? []), proc]);
  const found = new Map<number, Proc>();
  const walk = (pid: number) => {
    for (const child of children.get(pid) ?? []) {
      if (found.has(child.pid)) continue;
      found.set(child.pid, child);
      walk(child.pid);
    }
  };
  for (const proc of all) if (proc.pid === root || proc.pgid === root) found.set(proc.pid, proc);
  walk(root);
  return [...found.values()];
}

export const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const signal = (pid: number, name: NodeJS.Signals) => {
  try {
    process.kill(pid, name);
  } catch {
    // Gone already.
  }
};

const readState = (path: string): ProgressState | undefined => {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as ProgressState;
  } catch {
    return undefined;
  }
};

const writeState = (path: string, state: ProgressState) => {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(state, null, 1)}\n`);
  renameSync(temporary, path);
};

/** Starts a run and watches it until it ends, or ends it at a limit. */
export async function guard(options: GuardOptions): Promise<GuardResult> {
  const print = options.print ?? ((line: string) => console.error(line));
  const progressFile = options.progressFile ?? PROGRESS_FILE;
  const memoryMb = options.limits.memoryMb ?? DEFAULT_MEMORY_MB;
  const quietMs = options.quietMs ?? QUIET_MS;
  const started = Date.now();
  // A file's time is the kernel's coarse clock, which can read a few ms before Date.now(): a write of this run's is one
  // that changed the file's time, not one dated after the start.
  const before = existsSync(progressFile) ? statSync(progressFile).mtimeMs : undefined;
  const child = spawn(options.cmd[0]!, options.cmd.slice(1), { cwd: options.cwd, env: { ...process.env, ...options.env }, stdio: "inherit", detached: true });
  const root = child.pid!;
  const exited = new Promise<number>((resolve) => child.on("exit", (code, killed) => resolve(code ?? (killed ? 1 : 0))));
  // Stopping the guard stops the run: the run is in a group of its own, which the terminal's Ctrl-C doesn't reach.
  const forward = (name: NodeJS.Signals) => () => void end(name);
  const onInt = forward("SIGINT");
  const onTerm = forward("SIGTERM");
  process.on("SIGINT", onInt);
  process.on("SIGTERM", onTerm);

  let peakMb = 0;
  let ended = false;
  /** Every process the run has had, by pid and start: one that leaves the group or loses its parent is still the run's. */
  const seen = new Set<string>();
  const look = () => {
    const all = processes();
    for (const proc of treeOf(root, all)) seen.add(key(proc));
    return all;
  };
  /** The run's processes still going, never another that has since been given one of their pids. */
  const left = () => look().filter((proc) => seen.has(key(proc)) && proc.pid !== process.pid);
  /** Ends the run and everything it started: asked first, then made to. */
  async function end(first: NodeJS.Signals = "SIGTERM") {
    if (ended) return;
    ended = true;
    signal(-root, first);
    for (const proc of left()) signal(proc.pid, first);
    for (let wait = 0; wait < 50 && left().length > 0; wait++) await new Promise((resolve) => setTimeout(resolve, 100));
    signal(-root, "SIGKILL");
    for (const proc of left()) signal(proc.pid, "SIGKILL");
  }

  let stopped: GuardResult["stopped"];
  let reason = "";
  const pollMs = options.pollMs ?? 2000;
  const watching = (async () => {
    while (!ended) {
      await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, pollMs))]);
      if (ended || child.exitCode !== null) return;
      const tree = treeOf(root, look());
      const mb = Math.round(tree.reduce((sum, proc) => sum + proc.rssKb, 0) / 1024);
      peakMb = Math.max(peakMb, mb);
      const elapsed = Date.now() - started;
      const wrote = existsSync(progressFile) ? statSync(progressFile).mtimeMs : 0;
      if (elapsed > options.limits.usualSeconds * 2000) {
        stopped = "time";
        reason = `ran ${duration(elapsed / 1000)} (usual ${duration(options.limits.usualSeconds)}, limit twice that)`;
      } else if (mb > memoryMb) {
        stopped = "memory";
        reason = `memory usage hit ${mb} MB (limit ${memoryMb} MB)`;
      } else if (options.limits.progress && Date.now() - Math.max(started, wrote) > quietMs) {
        stopped = "quiet";
        reason = `no progress for ${duration(quietMs / 1000)}`;
      }
      if (stopped) return end();
    }
  })();

  let code = await exited;
  const endedItself = !ended;
  ended = true;
  await watching;
  // What the run left behind it, once it has ended on its own, goes too.
  if (endedItself) {
    signal(-root, "SIGKILL");
    for (const proc of left()) signal(proc.pid, "SIGKILL");
  }
  process.off("SIGINT", onInt);
  process.off("SIGTERM", onTerm);
  const seconds = (Date.now() - started) / 1000;
  if (stopped) {
    code = 1;
    const state = readState(progressFile);
    const ours = state && existsSync(progressFile) && statSync(progressFile).mtimeMs !== before;
    const reached = ours ? progressLine(state, Date.now()) : "no progress written";
    const at = new Date().toISOString();
    writeState(progressFile, ours ? { ...state, state: "failed", phase: `stopped by the guard: ${reason}`, updatedAt: at } : { name: options.name, done: 0, total: 0, startedAt: new Date(started).toISOString(), updatedAt: at, state: "failed", phase: `stopped by the guard: ${reason}`, pid: root });
    print(`guard: ${options.name} was stopped after ${duration(seconds)}: ${reason}. It had reached: ${reached}. Peak memory: ${peakMb} MB.`);
  } else print(`guard: ${options.name} ended with ${code} in ${duration(seconds)} (usually ${duration(options.limits.usualSeconds)}), holding at most ${peakMb} MB (its limit ${memoryMb} MB).`);
  return { code, ...(stopped ? { stopped } : {}), peakMb, seconds };
}
