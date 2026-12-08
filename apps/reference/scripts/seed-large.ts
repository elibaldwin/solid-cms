import { migrate } from "@cms/core/migrate";
import { createCms } from "@cms/core/server";
import config from "../cms.config";
import migrations from "../migrations";
import { seedDemo } from "../src/seed/demo";
import { FULL_SCALE, seedLarge } from "../src/seed/large";
import { openMediaLibrary } from "@cms/host/site";
import { target } from "./target";

// Builds the measurement database: the demo content plus the large generated dataset.
//   bun scripts/seed-large.ts                      (Docker Postgres, database cms_reference_large)
//   MEASURE_DB=pglite bun scripts/seed-large.ts    (PGlite, .data/large)
await target.recreate();
const db = await target.open();
await migrate(db, config, migrations);
const cms = createCms({ config, db, migrations });

const started = performance.now();
await seedDemo(cms, await openMediaLibrary(cms, target.mediaDir));
const created = await seedLarge(cms, FULL_SCALE);
await db.query("analyze");
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(JSON.stringify({ database: target.label, created, seconds: Number(seconds), scale: FULL_SCALE }));
await db.close();
