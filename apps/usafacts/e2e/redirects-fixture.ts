// Invented content for REDIR-7: a harbor page whose text and button link to an old address, and the page that address
// will redirect to. Nothing here is from the export. "bun e2e/redirects-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `w${String(n).padStart(31, "0")}`;
// Another run may make it at the same time: an entry it made first is saved instead.
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  try {
    if (await cms.get(id(n))) await cms.save(id(n), data);
    else await cms.create(type, data, { id: id(n) });
  } catch (error) {
    if (!String(error).includes("duplicate key")) throw error;
    await cms.save(id(n), data);
  }
  await cms.publish(id(n));
};
const doc = (...content: unknown[]) => ({ type: "doc", content: [{ type: "paragraph", content }] });

await put("basic-page", 1, { title: "Tide tables", path: "/harbor/tide-tables", indexable: true, searchable: true, blocks: [] });
await put("basic-page", 2, {
  title: "The moorings",
  path: "/harbor/moorings",
  indexable: true,
  searchable: true,
  blocks: [
    {
      id: "note",
      type: "RichText",
      props: { body: doc({ type: "text", text: "Check " }, { type: "text", text: "the spring tides", marks: [{ type: "link", attrs: { href: "/harbor/old-tides/?week=2#map" } }] }, { type: "text", text: " first." }) },
    },
    { id: "tides", type: "Button", props: { title: "Read the old tides", url: "/harbor/old-tides" } },
  ],
});
// The test adds this redirect; a run before it on the same database may have left it.
await cms.redirects.remove("/harbor/old-tides");
await db.close();
