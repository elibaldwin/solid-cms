import { rm } from "node:fs/promises";
import { createCms } from "@cms/core/server";
import config from "../cms.config";
import openDb from "../cms.db";
import migrations from "../migrations";
import { seedDemo } from "../src/seed/demo";
import { createLibrary, mediaDir } from "../src/server/media";

// Fills an empty database with the demo content. Running it again changes nothing.
const db = await openDb();
const { rows } = await db.query("select 1 from cms_entries limit 1");
if (rows.length > 0) {
  console.log('The database already has content. "bun run db:reset" starts it over.');
} else {
  // An empty database knows of no files, so whatever is in the media folder belongs to a database that is gone.
  await rm(mediaDir, { recursive: true, force: true });
  const cms = createCms({ config, db, migrations });
  await seedDemo(cms, createLibrary(cms));
  console.log("Seeded the demo content.");
}
await db.close();
