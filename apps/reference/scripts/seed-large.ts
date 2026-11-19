import { migrate } from "@cms/core/migrate";
import { createPgliteDb } from "@cms/core/pglite";
import { createCms } from "@cms/core/server";
import { rm } from "node:fs/promises";
import config from "../cms.config";
import migrations from "../migrations";
import { seedDemo } from "../src/seed/demo";
import { FULL_SCALE, seedLarge } from "../src/seed/large";

// Builds the measurement database on disk: the demo content plus the large generated dataset.
//   bun scripts/seed-large.ts [dir]      (default .data/large)
const dir = process.argv[2] ?? ".data/large";
await rm(dir, { recursive: true, force: true });
const db = await createPgliteDb(dir);
await migrate(db, config, migrations);
const cms = createCms({ config, db, migrations });

const started = performance.now();
await seedDemo(cms);
const created = await seedLarge(cms, FULL_SCALE);
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(JSON.stringify({ dir, created, seconds: Number(seconds), scale: FULL_SCALE }));
await db.close();
