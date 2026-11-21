import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { staleTestDatabases } from "../../../scripts/run";

const scripts = join(import.meta.dir, "..", "..", "..", "scripts");

test("TEST-2: --clean-tests drops only test databases whose process is gone, and templates only when no other run is going", () => {
  const names = ["cms_test_100_r0_0_abc", "cms_test_200_solo_3_def", "cms_test_300_lifecycle", "cms_test_old_name", "cms_tpl_123"];
  const alive = (pid: number) => pid === 100;
  expect(staleTestDatabases(names, alive, true)).toEqual(["cms_test_200_solo_3_def", "cms_test_300_lifecycle", "cms_test_old_name"]);
  expect(staleTestDatabases(names, alive, false)).toEqual(["cms_test_200_solo_3_def", "cms_test_300_lifecycle", "cms_test_old_name", "cms_tpl_123"]);
});

test("TEST-2, GATE-1: runs started at once never share a run id, a dead run's slot is taken over, and a lock always names its run", async () => {
  const locks = mkdtempSync(join(tmpdir(), "cms-run-locks-"));
  const claim = () =>
    Bun.spawn(["bun", "-e", `const { claimRun } = await import(${JSON.stringify(join(scripts, "run.ts"))}); console.log(JSON.stringify(claimRun())); await Bun.sleep(400);`], {
      env: { ...process.env, CMS_RUN_ID: "", CMS_PORT_OFFSET: "", CMS_RUN_LOCKS: locks },
      stdout: "pipe",
    });
  const read = async (child: ReturnType<typeof claim>) => JSON.parse((await new Response(child.stdout).text()).trim()) as { id: string; offset: number };
  try {
    for (let round = 0; round < 5; round++) {
      // Slot 0 is held by a process that has gone.
      writeFileSync(join(locks, "cms-verify-0.pid"), "999999");
      const runs = await Promise.all(Array.from({ length: 6 }, () => read(claim())));
      expect(new Set(runs.map((run) => run.id)).size).toBe(6);
      expect(new Set(runs.map((run) => run.offset)).size).toBe(6);
      expect(runs.map((run) => run.id)).toContain("r0");
      expect(runs.every((run) => run.offset % 1000 === 0)).toBe(true);
    }
  } finally {
    rmSync(locks, { recursive: true, force: true });
  }
}, 60_000);
