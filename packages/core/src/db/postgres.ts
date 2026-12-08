import postgres, { type Sql } from "postgres";
import type { Db, Queryable, QueryOptions, QueryResult } from "./types";

/** The database `compose.yaml` runs. Apps append their own database name. */
export const LOCAL_SERVER = "postgres://cms:cms@localhost:54329";

export interface PostgresOptions {
  /** Pool size. Defaults to CMS_DB_POOL, or 10. The page statement's own pool is half of it. */
  max?: number;
}

/** A process's pool size from the environment (INFRA-4): fewer where many processes share a small server. */
export const poolSize = (env: Record<string, string | undefined> = process.env): number => {
  const size = Number(env.CMS_DB_POOL);
  return Number.isInteger(size) && size > 0 ? size : 10;
};

type Runner = Pick<Sql, "unsafe">;

function queryable(sql: Runner, generic?: () => Runner): Queryable {
  return {
    async query<Row>(text: string, params: readonly unknown[] = [], options: QueryOptions = {}): Promise<QueryResult<Row>> {
      if (options.generic && generic) return queryable(generic()).query<Row>(text, params);
      if (options.unprepared) {
        const result = await sql.unsafe(text, params as never[], { prepare: false });
        return { rows: result as unknown as Row[], rowCount: result.count ?? result.length };
      }
      // Statements with parameters are prepared by name: the planner's SQL is the same text for every read of a
      // page type, so after the first use a statement is one message out and one back.
      const result = params.length > 0 ? await sql.unsafe(text, params as never[], { prepare: true }) : await sql.unsafe(text);
      return { rows: result as unknown as Row[], rowCount: result.count ?? result.length };
    },
  };
}

function connect(url: string, options: PostgresOptions = {}, generic = false): Sql {
  return postgres(url, {
    max: options.max ?? poolSize(),
    onnotice: () => {},
    // A page is read by one large statement with hundreds of small subqueries. Its estimated cost is past the point
    // where PostgreSQL compiles a query to machine code, and compiling this one takes a thousand times longer than
    // running it: seconds, on every request. Just-in-time compilation is for analytics; this is the opposite.
    // Planning the page statement takes longer than running it too, and every row it reads is found by key, so its
    // connections keep the plan made once (ONE-5). Other statements are planned for their parameters as usual.
    connection: (generic ? { jit: "off", plan_cache_mode: "force_generic_plan" } : { jit: "off" }) as Record<string, string>,
    types: {
      // The store passes JSON already serialized (PGlite wants it that way), so strings go through untouched.
      json: {
        to: 114,
        from: [114, 3802],
        serialize: (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value)),
        parse: (value: string) => JSON.parse(value) as unknown,
      },
      // count(*) and friends, as numbers. Nothing the CMS counts comes near 2^53.
      bigint: { to: 20, from: [20], serialize: (value: number | bigint) => String(value), parse: (value: string) => Number(value) },
    },
  });
}

/** A pooled connection to a PostgreSQL server. */
export function createPostgresDb(url: string, options: PostgresOptions = {}): Db {
  const max = options.max ?? poolSize();
  const sql = connect(url, { ...options, max });
  // The page statement's connections, opened when it is first read: a few, as each read is one statement.
  let pages: Sql | undefined;
  const generic = () => (pages ??= connect(url, { max: Math.max(1, Math.ceil(max / 2)) }, true));
  return {
    ...queryable(sql, generic),
    async exec(text) {
      await sql.unsafe(text).simple();
    },
    transaction: <T>(fn: (tx: Queryable) => Promise<T>) => sql.begin((tx) => fn(queryable(tx))) as Promise<T>,
    async listen(channel, onMessage) {
      const { unlisten } = await sql.listen(channel, onMessage);
      return unlisten;
    },
    async lock(key, work) {
      // A session lock lives on one connection, so it gets one of its own for as long as the work takes.
      const held = await sql.reserve();
      try {
        await held.unsafe("select pg_advisory_lock($1::int8)", [key]);
        try {
          return await work();
        } finally {
          await held.unsafe("select pg_advisory_unlock($1::int8)", [key]);
        }
      } finally {
        held.release();
      }
    },
    close: async () => {
      await Promise.all([sql.end({ timeout: 5 }), pages?.end({ timeout: 5 })]);
    },
  };
}

const quoteName = (name: string) => `"${name.replace(/"/g, '""')}"`;

/** Splits a connection URL into the server's maintenance database and the database it names. */
export function databaseOf(url: string): { admin: string; name: string } {
  const parsed = new URL(url);
  const name = decodeURIComponent(parsed.pathname.slice(1));
  if (!name) throw new Error(`The connection URL "${url}" names no database.`);
  parsed.pathname = "/postgres";
  return { admin: parsed.href, name };
}

async function admin<T>(url: string, work: (sql: Sql, name: string) => Promise<T>): Promise<T> {
  const target = databaseOf(url);
  const sql = connect(target.admin, { max: 1 });
  try {
    return await work(sql, target.name);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export const databaseExists = (url: string): Promise<boolean> =>
  admin(url, async (sql, name) => (await sql.unsafe("select 1 from pg_database where datname = $1", [name])).length > 0);

/** Creates the database the URL names, optionally as a copy of a template. Returns false if it was already there. */
export const createDatabase = (url: string, options: { template?: string } = {}): Promise<boolean> =>
  admin(url, async (sql, name) => {
    if ((await sql.unsafe("select 1 from pg_database where datname = $1", [name])).length > 0) return false;
    await sql.unsafe(`create database ${quoteName(name)}${options.template ? ` template ${quoteName(options.template)}` : ""}`);
    return true;
  });

/** Drops the database the URL names, closing any connections to it. */
export const dropDatabase = (url: string): Promise<void> =>
  admin(url, async (sql, name) => {
    await sql.unsafe(`drop database if exists ${quoteName(name)} with (force)`);
  });

/** Lists the server's databases whose names start with a prefix. */
export const listDatabases = (url: string, prefix: string): Promise<string[]> =>
  admin(url, async (sql) => (await sql.unsafe("select datname from pg_database where starts_with(datname, $1) order by datname", [prefix])).map((row) => String(row.datname)));

/** Runs `work` while holding a server-wide advisory lock, so two processes don't build the same thing at once. */
export const withServerLock = <T>(url: string, key: number, work: () => Promise<T>): Promise<T> =>
  admin(url, async (sql) => {
    await sql.unsafe("select pg_advisory_lock($1::int8)", [key]);
    try {
      return await work();
    } finally {
      await sql.unsafe("select pg_advisory_unlock($1::int8)", [key]);
    }
  });
