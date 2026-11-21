import { mkdirSync, readFileSync, rmdirSync, statSync, unlinkSync, writeFileSync, linkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Runs of verify on one machine share the Postgres server. Each claims a slot, whose id goes into the names of the
// databases its tests make and whose number moves every port it listens on, so two runs don't meet (TEST-2).

const SLOTS = 10;
/** How far a slot moves the ports: the apps use 4000 to 4999. */
const PORT_STEP = 1000;
const locks = () => process.env.CMS_RUN_LOCKS ?? tmpdir();
const lockOf = (slot: number) => join(locks(), `cms-verify-${slot}.pid`);
/** Held while a run picks its slot, so two runs never judge one slot at the same time (GATE-1). */
const mutexOf = () => join(locks(), "cms-verify-claim.lock");
/** A claim takes milliseconds: a mutex older than this was left by a process that died holding it. */
const MUTEX_STALE_MS = 10_000;

/** Whether a process is running. */
export function alive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // It exists, under another user.
    return (error as { code?: string }).code === "EPERM";
  }
}

const holder = (slot: number) => {
  try {
    return Number(readFileSync(lockOf(slot), "utf8"));
  } catch {
    return undefined;
  }
};

function withMutex<T>(work: () => T): T {
  const path = mutexOf();
  for (let attempt = 0; ; attempt++) {
    try {
      mkdirSync(path);
      break;
    } catch {
      try {
        if (Date.now() - statSync(path).mtimeMs > MUTEX_STALE_MS) rmdirSync(path);
      } catch {}
      if (attempt > 2000) throw new Error(`Couldn't take ${path}.`);
      Bun.sleepSync(5);
    }
  }
  try {
    return work();
  } finally {
    rmdirSync(path);
  }
}

/** The pids of the runs of verify going now, other than this process. */
export function otherRuns(): number[] {
  return Array.from({ length: SLOTS }, (_, slot) => holder(slot)).filter((pid): pid is number => pid !== undefined && pid !== process.pid && alive(pid));
}

/**
 * This process's run: the one it is part of (the environment says so), or a free slot it claims until it exits.
 * Sets CMS_RUN_ID and CMS_PORT_OFFSET for everything it starts.
 */
export function claimRun(): { id: string; offset: number } {
  if (process.env.CMS_RUN_ID) return { id: process.env.CMS_RUN_ID, offset: Number(process.env.CMS_PORT_OFFSET ?? 0) };
  const slot = withMutex(() => {
    for (let slot = 0; slot < SLOTS; slot++) {
      const path = lockOf(slot);
      const held = holder(slot);
      if (held !== undefined && alive(held)) continue;
      // Written whole, then linked into place: no reader ever sees a lock without its pid.
      const pending = `${path}.${process.pid}.new`;
      writeFileSync(pending, String(process.pid));
      try {
        if (held !== undefined) unlinkSync(path);
        linkSync(pending, path);
      } catch {
        continue;
      } finally {
        unlinkSync(pending);
      }
      return slot;
    }
    return undefined;
  });
  if (slot !== undefined) {
    const path = lockOf(slot);
    process.on("exit", () => {
      if (holder(slot) === process.pid) unlinkSync(path);
    });
    const run = { id: `r${slot}`, offset: slot * PORT_STEP };
    process.env.CMS_RUN_ID = run.id;
    process.env.CMS_PORT_OFFSET = String(run.offset);
    return run;
  }
  throw new Error(`${SLOTS} runs of verify are going already.`);
}

/** The test databases `--clean-tests` may drop: those whose process is gone, and templates when no other run is going. */
export function staleTestDatabases(names: readonly string[], isAlive: (pid: number) => boolean, othersRunning: boolean): string[] {
  return names.filter((name) => {
    if (name.startsWith("cms_tpl_")) return !othersRunning;
    const pid = /^cms_test_(\d+)_/.exec(name)?.[1];
    // A name without a pid is an older run's: nothing owns it.
    return pid === undefined || !isAlive(Number(pid));
  });
}
