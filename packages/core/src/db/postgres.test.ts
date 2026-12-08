import { afterAll, beforeAll, expect, test } from "bun:test";
import { createTestDb, usingPglite, type TestDb } from "../test/db";
import { createDatabase, createPostgresDb, databaseExists, databaseOf, dropDatabase } from "./postgres";

// PG-1: what the server adapter adds over the in-process one. The rest of the suite runs on it too.
let db: TestDb;
beforeAll(async () => {
  db = await createTestDb();
});
afterAll(() => db.close());

test.skipIf(usingPglite)("the suite is talking to a PostgreSQL server over a pool of connections", async () => {
  const { rows } = await db.query<{ port: number | null }>("select inet_server_port() as port");
  expect(rows[0]?.port).toBeGreaterThan(0);
  const pids = await Promise.all(Array.from({ length: 4 }, () => db.query<{ pid: number }>("select pg_backend_pid() as pid, pg_sleep(0.05)")));
  expect(new Set(pids.map((result) => result.rows[0]?.pid)).size).toBeGreaterThan(1);
});

test.skipIf(usingPglite)("INFRA-4: CMS_DB_POOL sets how many connections a process opens, and the page statement's pool is half of it", async () => {
  process.env.CMS_DB_POOL = "2";
  const small = createPostgresDb(db.url!);
  delete process.env.CMS_DB_POOL;
  try {
    const pids = async (generic: boolean) =>
      new Set((await Promise.all(Array.from({ length: 6 }, () => small.query<{ pid: number }>("select pg_backend_pid() as pid, pg_sleep(0.05)", [], { generic })))).map((result) => result.rows[0]?.pid)).size;
    expect(await pids(false)).toBe(2);
    expect(await pids(true)).toBe(1);
  } finally {
    await small.close();
  }
});

test("FETCH-2 and ONE-5: just-in-time compilation is off everywhere, and only the page statement keeps one plan, on both adapters", async () => {
  const database = await createTestDb();
  const setting = async (name: string, options?: { generic: boolean }) =>
    (await database.query<{ value: string }>("select current_setting($1) as value", [name], options)).rows[0]?.value;
  try {
    expect(await setting("jit")).toBe("off");
    expect(await database.transaction(async (tx) => (await tx.query<{ jit: string }>("select current_setting('jit') as jit")).rows[0]?.jit)).toBe("off");
    // Other statements are planned for their parameters: a search by a rare value or a range gets its own plan.
    expect(await setting("plan_cache_mode")).toBe("auto");
    expect(await setting("plan_cache_mode", { generic: true })).toBe("force_generic_plan");
    expect(await setting("jit", { generic: true })).toBe("off");
    // And it doesn't leak back to the others.
    expect(await setting("plan_cache_mode")).toBe("auto");
  } finally {
    await database.close();
  }
});

test("PG-1: values keep their types through both adapters", async () => {
  await db.exec("create table sample (id text primary key, doc jsonb, n float8, at timestamptz, day date, flag boolean); create table other (id int)");
  const doc = { text: 'quote " and \\ slash', list: [1, "two", null], nested: { ok: true } };
  await db.query("insert into sample values ($1, $2::jsonb, $3, $4::timestamptz, $5::date, $6)", ["a", JSON.stringify(doc), 1.5, "2026-01-02T03:04:05.000Z", "2026-01-02", true]);
  await db.query("insert into sample (id, doc) values ($1, $2::jsonb)", ["b", JSON.stringify("just a string")]);
  const { rows, rowCount } = await db.query<{ row: Record<string, unknown>; doc: unknown; n: number; total: number }>(
    "select to_jsonb(s) as row, s.doc, s.n, (select count(*) from sample) as total from sample s where s.id = any($1::text[]) order by s.id",
    [["a", "b"]],
  );
  expect(rowCount).toBe(2);
  expect(rows[0]).toMatchObject({ doc, n: 1.5, total: 2, row: { doc, day: "2026-01-02", flag: true } });
  expect(rows[1]?.doc).toBe("just a string");
});

test("a transaction's statements share one connection and commit together", async () => {
  await db.exec("create table counter (n int)");
  await Promise.all(
    Array.from({ length: 5 }, (_unused, index) =>
      db.transaction(async (tx) => {
        await tx.query("insert into counter values ($1)", [index]);
        await tx.query("insert into counter values ($1)", [index + 100]);
      }),
    ),
  );
  expect((await db.query<{ total: number }>("select count(*)::int as total from counter")).rows[0]?.total).toBe(10);
});

test.skipIf(usingPglite)("databases are created, found and dropped by URL, and content outlives a connection", async () => {
  const url = `${databaseOf(db.url!).admin.replace(/\/postgres$/, "")}/cms_test_${process.pid}_lifecycle`;
  expect(await createDatabase(url)).toBe(true);
  expect(await createDatabase(url)).toBe(false);
  const first = createPostgresDb(url);
  await first.exec("create table kept (v text); insert into kept values ('still here')");
  await first.close();
  const second = createPostgresDb(url);
  expect((await second.query("select v from kept")).rows).toEqual([{ v: "still here" }]);
  await second.close();
  await dropDatabase(url);
  expect(await databaseExists(url)).toBe(false);
});
