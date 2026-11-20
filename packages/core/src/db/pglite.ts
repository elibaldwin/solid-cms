import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { Db, Queryable, QueryResult } from "./types";

type PgliteLike = Pick<PGlite, "query">;

function queryable(target: PgliteLike): Queryable {
  return {
    async query<Row>(sql: string, params: readonly unknown[] = []): Promise<QueryResult<Row>> {
      const result = await target.query<Row>(sql, [...params]);
      // PGlite reports zero affected rows for a select.
      return { rows: result.rows, rowCount: result.affectedRows || result.rows.length };
    },
  };
}

/** In-process Postgres. Omit `dataDir` for an in-memory database. */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
  // PGlite creates the directory itself, but not its parents.
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  const pg = await PGlite.create(dataDir);
  // The same planner setting compose.yaml gives the server: reference lookups go through the primary key.
  await pg.exec("set random_page_cost = 1.1");
  // One process holds the whole database, so a lock is a queue in it.
  const queues = new Map<number, Promise<unknown>>();
  return {
    lock(key, work) {
      const run = (queues.get(key) ?? Promise.resolve()).then(work, work);
      queues.set(key, run.catch(() => {}));
      return run;
    },
    ...queryable(pg),
    async exec(sql) {
      await pg.exec(sql);
    },
    transaction: (fn) => pg.transaction((tx) => fn(queryable(tx))),
    async listen(channel, onMessage) {
      const stop = await pg.listen(channel, onMessage);
      return () => stop();
    },
    close: () => pg.close(),
  };
}
