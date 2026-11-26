import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

// One shared way for a long run over a known number of items (the fidelity run, the sweep, the import, the redirect
// finder, verify's jobs) to show how far it is: a plain line every few seconds, and a small file another terminal or a
// status line can read, kept current while it runs. "bun run progress" in apps/usafacts prints it once.

const root = resolve(import.meta.dir, "../../..");
/** The file a run keeps current (untracked, in .data): the one place the owner's status line reads. */
export const PROGRESS_FILE = process.env.CMS_PROGRESS_FILE ?? join(root, "apps/usafacts/.data/progress.json");
/** How long each kind of run took the last time it finished. */
const historyFile = () => join(dirname(PROGRESS_FILE), "progress-history.json");

export interface ProgressState {
  /** The kind of run, as its usual time is kept: "sweep", "fidelity quick full run". */
  name: string;
  done: number;
  total: number;
  startedAt: string;
  updatedAt: string;
  /** What the last finished run of the same kind took. */
  usualSeconds?: number;
  phase?: string;
  state: "running" | "done" | "failed";
  pid: number;
}

/** Seconds left at the rate so far, or undefined before there is a rate. */
export function secondsLeft(done: number, total: number, elapsedSeconds: number): number | undefined {
  if (done <= 0 || elapsedSeconds <= 0) return undefined;
  return Math.max(0, ((total - done) * elapsedSeconds) / done);
}

/** 75 s as "1m15s", 3,700 s as "1h01m". */
export function duration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
}

/** The times of a state: so far, left at the present rate, and what the last run took. */
export function timesOf(state: ProgressState, now = Date.now()): string {
  const elapsed = (now - Date.parse(state.startedAt)) / 1000;
  const left = state.state === "running" ? secondsLeft(state.done, state.total, elapsed) : undefined;
  return [
    `${duration(elapsed)} so far`,
    ...(left === undefined ? [] : [`about ${duration(left)} left`]),
    state.usualSeconds === undefined ? "no earlier run" : `the last one took ${duration(state.usualSeconds)}`,
  ].join(", ");
}

/** One plain line: "sweep: 250 of 386 (65%), 3m30s so far, about 1m53s left, the last one took 4m46s". */
export function progressLine(state: ProgressState, now = Date.now()): string {
  const share = state.total > 0 ? Math.floor((state.done / state.total) * 100) : 0;
  const phase = state.phase ? ` [${state.phase}]` : "";
  return `${state.name}${phase}: ${state.done} of ${state.total} (${share}%), ${timesOf(state, now)}`;
}

/** The same as a bar, for "bun run progress". */
export function progressBar(state: ProgressState, now = Date.now(), width = 30): string {
  const filled = state.total > 0 ? Math.min(width, Math.round((state.done / state.total) * width)) : 0;
  return `[${"#".repeat(filled)}${"-".repeat(width - filled)}] ${progressLine(state, now)}`;
}

const readJson = <T>(path: string): T | undefined => {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return undefined;
  }
};

/**
 * Tracks one run. tick() or set() as items finish; finish() at the end, which marks the file done or failed. A run that
 * ends without finish() (a thrown error, an exit, Ctrl-C) is marked failed, so nothing stale is shown.
 */
export class Progress {
  private readonly started = Date.now();
  private readonly state: ProgressState;
  private lastPrint = 0;
  private lastWrite = 0;
  private ended = false;
  private readonly onExit = () => this.end("failed");
  private readonly onSignal = (signal: NodeJS.Signals) => {
    this.end("failed");
    process.kill(process.pid, signal);
  };

  constructor(
    name: string,
    total: number,
    private readonly options: { everyMs?: number; print?: (line: string) => void } = {},
  ) {
    const usual = readJson<Record<string, number>>(historyFile())?.[name];
    const at = new Date(this.started).toISOString();
    this.state = { name, done: 0, total, startedAt: at, updatedAt: at, ...(usual === undefined ? {} : { usualSeconds: usual }), state: "running", pid: process.pid };
    process.once("exit", this.onExit);
    process.once("SIGINT", this.onSignal);
    process.once("SIGTERM", this.onSignal);
    this.write(true);
  }

  tick(by = 1): void {
    this.set(this.state.done + by);
  }

  set(done: number, total = this.state.total): void {
    this.state.done = Math.min(done, total);
    this.state.total = total;
    this.update();
  }

  phase(phase: string, total?: number): void {
    this.state.phase = phase;
    if (total !== undefined) {
      this.state.total = total;
      this.state.done = 0;
    }
    this.write(true);
  }

  /** The last line, with the total, and the file marked; a finished run's time becomes its kind's usual one. */
  finish(ok = true): void {
    if (this.ended) return;
    if (ok) this.state.done = this.state.total;
    this.end(ok ? "done" : "failed");
    const seconds = Math.round((Date.now() - this.started) / 1000);
    (this.options.print ?? console.error)(`${this.state.name}: ${ok ? "done" : "failed"}, ${this.state.done} of ${this.state.total} in ${duration(seconds)}${this.state.usualSeconds === undefined ? "" : ` (the last one took ${duration(this.state.usualSeconds)})`}`);
    if (ok) {
      const history = readJson<Record<string, number>>(historyFile()) ?? {};
      writeAtomic(historyFile(), `${JSON.stringify({ ...history, [this.state.name]: seconds }, null, 1)}\n`);
    }
  }

  private update(force = false): void {
    const now = Date.now();
    this.write(force);
    if (force || now - this.lastPrint >= (this.options.everyMs ?? 5000)) {
      this.lastPrint = now;
      (this.options.print ?? console.error)(progressLine(this.state, now));
    }
  }

  private write(force: boolean): void {
    const now = Date.now();
    if (!force && now - this.lastWrite < 1000) return;
    this.lastWrite = now;
    this.state.updatedAt = new Date(now).toISOString();
    writeAtomic(PROGRESS_FILE, `${JSON.stringify(this.state, null, 1)}\n`);
  }

  private end(state: "done" | "failed"): void {
    if (this.ended) return;
    this.ended = true;
    this.state.state = state;
    process.off("exit", this.onExit);
    process.off("SIGINT", this.onSignal);
    process.off("SIGTERM", this.onSignal);
    this.write(true);
  }
}

function writeAtomic(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, text);
  renameSync(temporary, path);
}

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** What "bun run progress" prints: the bar of the run going now, or "nothing running". */
export function describe(state: ProgressState | undefined, now = Date.now(), isAlive = alive): string {
  if (!state || state.state !== "running") return state ? `nothing running (the last, ${state.name}, ${state.state === "done" ? "finished" : "failed"} at ${state.updatedAt})` : "nothing running";
  if (!isAlive(state.pid)) return `nothing running (${state.name} stopped at ${state.done} of ${state.total} without finishing)`;
  return progressBar(state, now);
}

/** What "bun run progress" prints now. */
export const current = (): string => describe(existsSync(PROGRESS_FILE) ? readJson<ProgressState>(PROGRESS_FILE) : undefined);
