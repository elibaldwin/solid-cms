import { expect, test } from "bun:test";
import { join } from "node:path";
import { staleTestDatabases } from "../../../scripts/run";

const scripts = join(import.meta.dir, "..", "..", "..", "scripts");

test("TEST-2: --clean-tests drops only test databases whose process is gone, and templates only when no other run is going", () => {
  const names = ["cms_test_100_r0_0_abc", "cms_test_200_solo_3_def", "cms_test_300_lifecycle", "cms_test_old_name", "cms_tpl_123"];
  const alive = (pid: number) => pid === 100;
  expect(staleTestDatabases(names, alive, true)).toEqual(["cms_test_200_solo_3_def", "cms_test_300_lifecycle", "cms_test_old_name"]);
  expect(staleTestDatabases(names, alive, false)).toEqual(["cms_test_200_solo_3_def", "cms_test_300_lifecycle", "cms_test_old_name", "cms_tpl_123"]);
});

test("TEST-2: two runs going at once get different run ids and port offsets", async () => {
  const claim = () =>
    Bun.spawn(["bun", "-e", `const { claimRun } = await import(${JSON.stringify(join(scripts, "run.ts"))}); console.log(JSON.stringify(claimRun())); await Bun.sleep(1500);`], {
      env: { ...process.env, CMS_RUN_ID: "", CMS_PORT_OFFSET: "" },
      stdout: "pipe",
    });
  const first = claim();
  const second = claim();
  const read = async (child: ReturnType<typeof claim>) => JSON.parse((await new Response(child.stdout).text()).trim()) as { id: string; offset: number };
  const [a, b] = await Promise.all([read(first), read(second)]);
  expect(a.id).not.toBe(b.id);
  expect(a.offset).not.toBe(b.offset);
  expect([a.offset % 1000, b.offset % 1000]).toEqual([0, 0]);
}, 20_000);
