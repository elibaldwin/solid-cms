import type { Db } from "@cms/core";
import { createPostgresDb, LOCAL_SERVER } from "@cms/core/postgres";

/** Where the content lives: the Postgres that `bun run db:up` starts, unless DATABASE_URL says otherwise. */
export const url = process.env.DATABASE_URL ?? `${LOCAL_SERVER}/cms_usafacts`;

export default async function openDb(): Promise<Db> {
  return createPostgresDb(url);
}
