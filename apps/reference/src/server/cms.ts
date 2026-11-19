import { assertInSync, migrate } from "@cms/core/migrate";
import { createCms, type Cms } from "@cms/core/server";
import config from "../../cms.config";
import openDb from "../../cms.db";
import migrations from "../../migrations";
import { seedDemo } from "../seed/demo";
import { pageCache } from "./page-cache";

async function start(): Promise<Cms> {
  const db = await openDb();
  // An in-memory database is built from the migration files and seeded on every start.
  // A database on disk is never migrated here: that is `cms migrate`'s job, and startup only checks it was done.
  if (!process.env.CMS_DATA_DIR) await migrate(db, config, migrations);
  await assertInSync(db, config, migrations);
  const cms = createCms({ config, db, migrations });
  // Publishing or unpublishing an entry drops every cached page that was built from it, directly or through references.
  cms.onInvalidate((event) => void pageCache.invalidate(event.tags));
  const { rows } = await db.query("select 1 from cms_entries limit 1");
  if (rows.length === 0) await seedDemo(cms);
  return cms;
}

// Held on globalThis so a dev-server module reload keeps the one database connection.
const holder = globalThis as { __cms?: Promise<Cms> };
export const cms: Promise<Cms> = (holder.__cms ??= start());
