import { expect, test } from "bun:test";
import { join } from "node:path";
import { dropDatabase, LOCAL_SERVER } from "@cms/core/postgres";

// DEMO-5: `bun run demo news` prepares the database (create, migrate, seed when empty), starts the site, and lists it.
test("DEMO-5: the launcher brings up the newspaper on an empty database and lists it", async () => {
  // Named as test databases are, so `--clean-tests` drops it if this run dies; its ports move with the run (TEST-2).
  const database = `${process.env.CMS_TEST_SERVER ?? LOCAL_SERVER}/cms_test_${process.pid}_launcher`;
  await dropDatabase(database);
  // Clear of the QA tool's demos, which run 10000 ports up (M31).
  const offset = 20_000 + Number(process.env.CMS_PORT_OFFSET ?? 0);
  const launcher = Bun.spawn(["bun", "scripts/demo.ts", "news"], {
    cwd: join(import.meta.dir, "..", "..", ".."),
    env: { ...process.env, DATABASE_URL: database, DEMO_PORT_OFFSET: String(offset) },
    stdout: "ignore",
    stderr: "ignore",
  });
  const get = async (url: string) => {
    for (let attempt = 0; attempt < 300; attempt++) {
      const response = await fetch(url).catch(() => undefined);
      if (response) return response;
      await Bun.sleep(200);
    }
    throw new Error(`Nothing answered at ${url}.`);
  };
  try {
    const index = await (await get(`http://localhost:${4000 + offset}/`)).text();
    expect(index).toContain("The Harbor Ledger");
    expect(index).toContain(`http://localhost:${4200 + offset}/admin`);
    const front = await get(`http://localhost:${4200 + offset}/`);
    expect(front.status).toBe(200);
    expect(await front.text()).toContain("Top stories");
  } finally {
    launcher.kill();
    await launcher.exited;
    await dropDatabase(database);
  }
}, 180_000);
