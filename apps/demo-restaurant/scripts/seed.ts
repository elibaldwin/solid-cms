import { rm } from "node:fs/promises";
import { createCms } from "@cms/core/server";
import config from "../cms.config";
import openDb from "../cms.db";
import migrations from "../migrations";
import { seedRestaurants } from "../src/seed";
import { mediaDirFor, openMediaLibrary } from "@cms/host/site";
import { url, usesPglite } from "../cms.db";

// Fills an empty database with the restaurants' content. Running it again changes nothing.
const db = await openDb();
const { rows } = await db.query("select 1 from cms_entries limit 1");
if (rows.length > 0) {
  console.log('The database already has content. "bun run db:reset" starts it over.');
} else {
  // An empty database knows of no files, so whatever is in the media folder belongs to a database that is gone.
  await rm(mediaDirFor(url, usesPglite), { recursive: true, force: true });
  const started = performance.now();
  const cms = createCms({ config, db, migrations });
  await seedRestaurants(cms, await openMediaLibrary(cms, mediaDirFor(url, usesPglite)));
  console.log(`Seeded Saltgrass Kitchen in ${((performance.now() - started) / 1000).toFixed(1)}s.`);
}
await db.close();
