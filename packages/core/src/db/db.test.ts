import { afterAll, beforeAll, expect, test } from "bun:test";
import { instrument, type Db } from "../index";
import { createPgliteDb } from "./pglite";

let db: Db;
beforeAll(async () => {
  db = await createPgliteDb();
  await db.exec(`
    create table parent (id int primary key);
    create table child (id int primary key, parent_id int not null references parent (id));
    insert into parent values (1);
    insert into child values (1, 1);
  `);
});
afterAll(() => db.close());

test("the database is PostgreSQL 16 or newer", async () => {
  const { rows } = await db.query<{ v: string }>("select current_setting('server_version_num') as v");
  expect(Number(rows[0]?.v)).toBeGreaterThanOrEqual(160000);
});

test("foreign keys are enforced by the database", async () => {
  expect(db.query("delete from parent where id = $1", [1])).rejects.toThrow(/foreign key/);
});

test("a failed transaction rolls back", async () => {
  const attempt = db.transaction(async (tx) => {
    await tx.query("insert into parent values (2)");
    await tx.query("insert into child values (2, 99)");
  });
  expect(attempt).rejects.toThrow(/foreign key/);
  await attempt.catch(() => {});
  const { rows } = await db.query("select id from parent where id = 2");
  expect(rows).toEqual([]);
});

test("instrument counts one round trip per statement", async () => {
  const { db: counted, log } = instrument(db);
  await counted.query("select 1");
  await counted.transaction((tx) => tx.query("select 2"));
  expect(log.count).toBe(2);
  log.reset();
  expect(log.count).toBe(0);
});
