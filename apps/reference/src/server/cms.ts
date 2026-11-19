import { createPgliteDb } from "@cms/core/pglite";
import { createCms, type Cms } from "@cms/core/server";
import { syncSchema } from "@cms/core/sync";
import config from "../../cms.config";
import { seedDemo } from "../seed/demo";

async function start(): Promise<Cms> {
  // No CMS_DATA_DIR means an in-memory database, seeded with the demo content on every start.
  const db = await createPgliteDb(process.env.CMS_DATA_DIR);
  await syncSchema(db, config);
  const cms = createCms({ config, db });
  const { rows } = await db.query("select 1 from cms_entries limit 1");
  if (rows.length === 0) await seedDemo(cms);
  return cms;
}

// Held on globalThis so a dev-server module reload keeps the one database connection.
const holder = globalThis as { __cms?: Promise<Cms> };
export const cms: Promise<Cms> = (holder.__cms ??= start());
