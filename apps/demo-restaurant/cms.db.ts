import { createPostgresDb, LOCAL_SERVER } from "@cms/core/postgres";
import type { Db } from "@cms/core";

/** Where the restaurants' content lives. Defaults to the Postgres that `bun run db:up` starts. */
export const url = process.env.DATABASE_URL ?? `${LOCAL_SERVER}/cms_restaurant`;

/** CMS_DB=pglite runs on in-process Postgres instead, for trying the demo with nothing installed. */
export const usesPglite = process.env.CMS_DB === "pglite";

export default async function openDb(): Promise<Db> {
  if (!usesPglite) return createPostgresDb(url);
  const { createPgliteDb } = await import("@cms/core/pglite");
  return createPgliteDb(process.env.CMS_DATA_DIR);
}
