import type { Db } from "@cms/core";

/**
 * Where the large dataset and the measurements live. Docker Postgres by default;
 * MEASURE_DB=pglite takes the same measurements on in-process PGlite, for comparison.
 * The adapters are imported on use, so Playwright's config can read the rest under Node.
 */
const pglite = process.env.MEASURE_DB === "pglite";
const DATA_DIR = ".data/large";
const MEDIA_DIR = ".data/media/large";
const url = "postgres://cms:cms@localhost:54329/cms_reference_large";

export const target = {
  name: pglite ? "pglite" : "postgres",
  label: pglite ? "PGlite on disk, in process" : "PostgreSQL 17 in Docker (OrbStack), over TCP on localhost",
  /** The environment that points the app's server at this database. */
  env: { CMS_MEDIA_DIR: MEDIA_DIR, ...(pglite ? { CMS_DB: "pglite", CMS_DATA_DIR: DATA_DIR } : { DATABASE_URL: url }) } as Record<string, string>,
  /** Where this database's uploaded files go. */
  mediaDir: MEDIA_DIR,
  async open(): Promise<Db> {
    if (pglite) return (await import("@cms/core/pglite")).createPgliteDb(DATA_DIR);
    return (await import("@cms/core/postgres")).createPostgresDb(url);
  },
  /** Starts from nothing. */
  async recreate(): Promise<void> {
    const { rm } = await import("node:fs/promises");
    await rm(MEDIA_DIR, { recursive: true, force: true });
    if (pglite) {
      await rm(DATA_DIR, { recursive: true, force: true });
      return;
    }
    const { createDatabase, dropDatabase } = await import("@cms/core/postgres");
    await dropDatabase(url);
    await createDatabase(url);
  },
};
