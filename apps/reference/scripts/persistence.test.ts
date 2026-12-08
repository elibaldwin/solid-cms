import { afterAll, beforeAll, expect, test } from "bun:test";
import { createTestDb, type TestDb } from "@cms/core/testing";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// PG-4: the app keeps its content in the database DATABASE_URL names, and starting it never seeds.
let database: TestDb;
let media: string;
const app = join(import.meta.dir, "..");

async function run(...command: string[]) {
  return runFor(undefined, ...command);
}
async function runFor(ms: number | undefined, ...command: string[]) {
  const child = Bun.spawn(command, { cwd: app, env: { ...process.env, DATABASE_URL: database.url, CMS_MEDIA_DIR: media }, stdout: "pipe", stderr: "pipe" });
  if (ms !== undefined) setTimeout(() => child.kill(), ms);
  const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  return { out, err, code };
}
const probe = async (...args: string[]) => {
  const result = await run("bun", "scripts/probe.ts", ...args);
  if (result.code !== 0) throw new Error(result.err);
  return JSON.parse(result.out.trim().split("\n").at(-1)!) as { entries: number; name: string | null };
};

beforeAll(async () => {
  database = await createTestDb();
  media = await mkdtemp(join(tmpdir(), "cms-media-"));
});
afterAll(async () => {
  await database.close();
  await rm(media, { recursive: true, force: true });
});

test("PG-4: content persists across restarts, and only db:seed seeds", async () => {
  // A database that was never migrated isn't set up behind the host's back: the app waits for "cms migrate" (SHIP-4).
  const unprepared = await runFor(3000, "bun", "scripts/probe.ts");
  expect(unprepared.code).not.toBe(0);
  expect(unprepared.err).toContain("The database lacks migrations this build has");
  expect((await database.query("select to_regclass('cms_entries')::text as name")).rows[0]).toEqual({ name: null });

  expect((await run("bun", "run", "db:migrate")).code).toBe(0);
  expect((await probe()).entries).toBe(0);

  expect((await run("bun", "run", "db:seed")).out).toContain("Seeded");
  const seeded = (await probe()).entries;
  expect(seeded).toBeGreaterThan(20);
  expect((await run("bun", "run", "db:seed")).out).toContain("already has content");

  expect(await probe("write", "cat-kept")).toEqual({ entries: seeded + 1, name: "Kept across restarts" });
  // A second process is a restart: the entry is still there and nothing was reseeded.
  expect(await probe("read", "cat-kept")).toEqual({ entries: seeded + 1, name: "Kept across restarts" });
}, 120_000);
