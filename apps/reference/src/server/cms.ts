import type { AssetLibrary } from "@cms/core/assets";
import { assertInSync, migrate } from "@cms/core/migrate";
import { createCms, type Cms } from "@cms/core/server";
import config from "../../cms.config";
import openDb, { usesPglite } from "../../cms.db";
import migrations from "../../migrations";
import { seedDemo } from "../seed/demo";
import { createLibrary } from "./media";
import { pageCache } from "./page-cache";

async function start(): Promise<{ cms: Cms; assets: AssetLibrary }> {
  const db = await openDb();
  // Startup never migrates or seeds a database that persists: that is `db:migrate` and `db:seed`, and startup only
  // checks they were run. The one exception is the zero-setup trial on in-memory PGlite, which starts empty every time.
  const throwaway = usesPglite && !process.env.CMS_DATA_DIR;
  if (throwaway) await migrate(db, config, migrations);
  await assertInSync(db, config, migrations);
  const cms = createCms({ config, db, migrations });
  const assets = createLibrary(cms);
  // Publishing or unpublishing an entry drops every cached page that was built from it, directly or through references.
  cms.onInvalidate((event) => void pageCache.invalidate(event.tags));
  if (throwaway) await seedDemo(cms, assets);
  return { cms, assets };
}

// Held on globalThis so a dev-server module reload keeps the one database connection.
const holder = globalThis as { __cmsSite?: Promise<{ cms: Cms; assets: AssetLibrary }> };
const site = (holder.__cmsSite ??= start());
export const cms: Promise<Cms> = site.then((started) => started.cms);
/** Uploaded files: the library that stores them and the route that serves them. */
export const assets: Promise<AssetLibrary> = site.then((started) => started.assets);
