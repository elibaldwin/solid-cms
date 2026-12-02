// Invented content for the icons (ICON-2 to ICON-4): buttons and icon titles that name icons of the set, and names it
// lacks, and the rotating headline, whose icons change once it has loaded. Nothing here is from the export.
// "bun e2e/icons-fixture.ts <database url>" makes it.
import { createCms, quote, tableName } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `i${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const heading = (text: string) => ({ type: "doc", content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] }] });
const headline = (topic: string) => ({ line1Prefix: "How deep is", line1Highlight: topic, line2Prefix: "and how", line2Highlight: "cold?", highlightColor: "blue", ctaUrl: "/harbor" });

await put("basic-page", 1, {
  title: "The harbor's signals",
  path: "/harbor/signals",
  searchable: true,
  blocks: [
    { id: "rotation", type: "AnimatedHeadlineRotation", props: { groups: [{ headlines: [headline("the harbor"), headline("the bay"), headline("the cove")] }] } },
    { id: "tap", type: "IconTitle", props: { text: heading("Tap a buoy"), icon: "library", iconName: "hand-tap-64" } },
    { id: "lighthouse", type: "IconTitle", props: { text: heading("Find the lighthouse"), icon: "library", iconName: "map-64" } },
    { id: "table", type: "Button", props: { title: "Get the tide table", url: "/harbor/tides", size: "Small", iconPosition: "Right", iconName: "download" } },
    { id: "chart", type: "Button", props: { title: "Open the sea chart", url: "https://charts.example.org", iconPosition: "Left", iconName: "external" } },
    { id: "kelp", type: "Button", props: { title: "Count the kelp", url: "/harbor/kelp", iconPosition: "Alone", iconName: "search" } },
  ],
});
// Names the set lacks, as content stored before these fields had choices holds them: a save refuses them now.
const lacking: Record<string, string> = { lighthouse: "lighthouse-64", kelp: "kelp" };
const table = quote(tableName("basic-page"));
const { rows } = await db.query<{ stage: string; blocks: { id: string; props: Record<string, unknown> }[] }>(`select stage, blocks from ${table} where entry_id = $1`, [id(1)]);
for (const row of rows) {
  const blocks = row.blocks.map((block) => (lacking[block.id] ? { ...block, props: { ...block.props, iconName: lacking[block.id] } } : block));
  await db.query(`update ${table} set blocks = $1::jsonb where entry_id = $2 and stage = $3`, [JSON.stringify(blocks), id(1), row.stage]);
}
await db.close();
