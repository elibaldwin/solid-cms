import { createCms } from "@cms/core/server";
import config from "../cms.config";
import openDb from "../cms.db";
import migrations from "../migrations";

// A first page to edit. Run by `bun run dev` when the database is empty, and by `bun run db:reset`.
const db = await openDb();
const cms = createCms({ config, db, migrations });
if ((await cms.find("page", { select: { path: true }, stage: "draft" })).length === 0) {
  const home = await cms.create("page", {
    title: "Hello",
    path: "/",
    blocks: [{ id: "intro", type: "Text", props: { text: "This page lives in Postgres. Sign in at /admin to change it." } }],
  });
  await cms.publish(home);
  console.log("Seeded the home page.");
}
await db.close();
