import { cms as started } from "../src/server/cms";

// Boots the app's CMS the way the server does, runs one command and exits. Used by persistence.test.ts.
const cms = await started;
const [command, id] = process.argv.slice(2);
if (command === "write" && id) {
  await cms.create("category", { name: "Kept across restarts", slug: id }, { id });
  await cms.publish(id);
}
const entry = id ? await cms.get(id, "published") : undefined;
const { rows } = await cms.db.query<{ total: number }>("select count(*)::int as total from cms_entries");
console.log(JSON.stringify({ entries: rows[0]?.total, name: entry?.data.name ?? null }));
await cms.db.close();
