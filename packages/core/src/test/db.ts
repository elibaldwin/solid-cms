import { createDatabase, createPostgresDb, dropDatabase, LOCAL_SERVER, withServerLock } from "../db/postgres";
import type { Db } from "../db/types";
export { instrument, PAGE_READ_STEPS, type RoundTripLog } from "../db/instrument";

/** Set CMS_TEST_DB=pglite to run a suite on the in-process adapter instead of the Postgres server. */
export const usingPglite = process.env.CMS_TEST_DB === "pglite";
const server = process.env.CMS_TEST_SERVER ?? LOCAL_SERVER;

export interface TestDb extends Db {
  /** The connection URL, for handing to another process. Undefined on PGlite. */
  readonly url: string | undefined;
}

export interface TestDbOptions {
  /**
   * A starting state shared by every database with the same key: built once into a template database,
   * then copied with `CREATE DATABASE … TEMPLATE`, which is far cheaper than building it per test file.
   */
  template?: { key: string; build(db: Db): Promise<void> };
}

const hash = (text: string) => new Bun.CryptoHasher("sha1").update(text).digest("hex").slice(0, 16);
let counter = 0;

async function ensureTemplate(template: NonNullable<TestDbOptions["template"]>): Promise<string> {
  const name = `cms_tpl_${hash(template.key)}`;
  const url = `${server}/${name}`;
  // The lock keeps two test processes from building the same template at once.
  await withServerLock(url, 7_240_011, async () => {
    if (!(await createDatabase(url))) return;
    const db = createPostgresDb(url, { max: 1 });
    try {
      await template.build(db);
      await db.close();
    } catch (error) {
      await db.close().catch(() => {});
      await dropDatabase(url);
      throw error;
    }
  });
  return name;
}

/** A database of its own for one test file. Closing it drops it. */
export async function createTestDb(options: TestDbOptions = {}): Promise<TestDb> {
  if (usingPglite) {
    const { createPgliteDb } = await import("../db/pglite");
    const db = await createPgliteDb();
    await options.template?.build(db);
    return { ...db, url: undefined };
  }
  const template = options.template ? await ensureTemplate(options.template) : undefined;
  // The pid first, so `--clean-tests` knows whether its owner is still running; then the run of verify (TEST-2).
  const url = `${server}/cms_test_${process.pid}_${process.env.CMS_RUN_ID ?? "solo"}_${counter++}_${hash(`${performance.now()}${Math.random()}`).slice(0, 6)}`;
  await createDatabase(url, { template });
  const db = createPostgresDb(url, { max: 4 });
  return {
    ...db,
    url,
    async close() {
      await db.close();
      await dropDatabase(url);
    },
  };
}
