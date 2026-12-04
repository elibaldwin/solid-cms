// Invented content for WIDE-1: a question answered for 640 made-up counties, and one of its pages with the title's
// picker, the location card, a table that links its rows to the places, and a chart with 640 rows of data. Nothing here
// is from the export. "bun e2e/derived-once-fixture.ts <database url>" makes it and prints the page's id.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 8 });
const cms = createCms({ config, db });
const id = (n: number) => `v${String(n).padStart(31, "0")}`;
const COUNT = 640;
const Q = "/answers/how-far-is-the-lake";
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const name = (at: number) => `Lake ${at + 1} County, MN`;
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

await put("category", 1, { name: "Lakes", url: "/topics/lakes" });
await put("question", 2, { shortName: "Lakes", question: "How far is the lake?", category: id(1) });
const rows = Array.from({ length: COUNT }, (_, at) => ({ county: name(at), miles: at % 37, year: 2000 + (at % 20), rank: at + 1 }));
const blocks = [
  { id: "card", type: "GeoPickerCard", props: {} },
  { id: "table", type: "Table", props: { tableContent: { title: "Miles to the lake", tabs: [{ tabTitle: "All", rows: rows.map((row) => ({ title: row.county, value: row.miles })) }] } } },
  { id: "small", type: "Table", props: { tableContent: { title: "Three lakes", tabs: [{ tabTitle: "All", rows: rows.slice(0, 3).map((row) => ({ title: row.county, value: row.miles })) }] } } },
  { id: "chart", type: "FlourishLive", props: { json: { template: "@flourish/line-bar-pie", version: "1", data: { data: rows }, state: {} } } },
];
const first = 10;
for (let start = 0; start < COUNT; start += 16) {
  await Promise.all(
    Array.from({ length: Math.min(16, COUNT - start) }, async (_, offset) => {
      const at = start + offset;
      const geo = first + at * 2;
      await put("geo-location", geo, { name: name(at), displayName: name(at), type: "County", typeDisplayName: "county", slug: slug(name(at)) });
      await put("answer-page", geo + 1, {
        title: `How far is the lake in ${name(at)}?`,
        titleHtml: `How far is the lake in <span id='page-selector'>${name(at)}</span>?`,
        path: `${Q}/county/${slug(name(at))}`,
        question: id(2),
        category: id(1),
        geoLocation: id(geo),
        blocks: at === 0 ? blocks : [],
      });
    }),
  );
}
console.log(id(first + 1));
await db.close();
