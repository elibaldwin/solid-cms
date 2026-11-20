import { closeSync, openSync, readFileSync, renameSync, unlinkSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Runs of verify on one machine share the Postgres server. Each claims a slot, whose id goes into the names of the
// databases its tests make and whose number moves every port it listens on, so two runs don't meet (TEST-2).

const SLOTS = 10;
/** How far a slot moves the ports: the apps use 4000 to 4999. */
const PORT_STEP = 1000;
const lockOf = (slot: number) => join(tmpdir(), `cms-verify-${slot}.pid`);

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
  for (let slot = 0; slot < SLOTS; slot++) {
    const path = lockOf(slot);
    const held = holder(slot);
    // A slot whose process is gone is free: moved aside (one taker wins the rename), then claimed as a new one.
    if (held !== undefined && !alive(held)) {
      try {
        renameSync(path, `${path}.${process.pid}.stale`);
        unlinkSync(`${path}.${process.pid}.stale`);
      } catch {}
    }
    try {
      const fd = openSync(path, "wx");
      writeSync(fd, String(process.pid));
      closeSync(fd);
    } catch {
      continue;
    }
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
