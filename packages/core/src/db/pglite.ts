import { mkdirSync } from "node:fs";
import { PGlite, type Results } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import type { Db, Queryable, QueryOptions, QueryResult } from "./types";

type PgliteLike = Pick<PGlite, "query">;

function queryable(target: PgliteLike, generic?: (sql: string, params: unknown[]) => Promise<Results<unknown>>): Queryable {
  return {
    async query<Row>(sql: string, params: readonly unknown[] = [], options: QueryOptions = {}): Promise<QueryResult<Row>> {
      const result = (options.generic && generic ? await generic(sql, [...params]) : await target.query<Row>(sql, [...params])) as Results<Row>;
      // PGlite reports zero affected rows for a select.
      return { rows: result.rows, rowCount: result.affectedRows || result.rows.length };
    },
  };
}

/** In-process Postgres. Omit `dataDir` for an in-memory database. */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
  // PGlite creates the directory itself, but not its parents.
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  // pg_trgm for the trigram indexes the editor's lists search (FILTER-7).
  const pg = await PGlite.create(dataDir, { extensions: { pg_trgm } });
  // The settings the server has: compose.yaml's planner cost, so reference lookups go through the primary key, and
  // the adapter's connection settings (see postgres.ts), the page statement's generic plan included (ONE-5).
  await pg.exec("set random_page_cost = 1.1; set jit = off");
  const generic = (sql: string, params: unknown[]) =>
    pg.transaction(async (tx) => {
      await tx.exec("set local plan_cache_mode = force_generic_plan");
      return tx.query(sql, params);
    });
  // One process holds the whole database, so a lock is a queue in it.
  const queues = new Map<number, Promise<unknown>>();
  return {
    lock(key, work) {
      const run = (queues.get(key) ?? Promise.resolve()).then(work, work);
      queues.set(key, run.catch(() => {}));
      return run;
    },
    ...queryable(pg, generic),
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
