// Invented content for the answer page's shell (SHELL-2) and its location picker (PICK-1): an answer page with a banner,
// an update status beside it and datasets from one agency, the same question for a second place, and a guide that
// includes the first. Nothing here is from the export.
// "bun e2e/shell-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `s${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
await put("category", 1, { name: "Tides", url: "/topics/tides" });
await put("question", 2, { shortName: "Tide", question: "How high is the tide?", category: id(1) });
await put("agency", 3, { name: "Bureau of Tides", url: "https://tides.example.org" });
await put("source", 4, { name: "Harbor gauges", agency: id(3) });
await put("dataset", 5, { pyriteId: "t-1", name: "Daily tide heights", lastRetrieved: "2026-03-01T00:00:00Z", agency: id(3), source: id(4) });
await put("geo-location", 8, { name: "Port Wren", type: "State", slug: "port-wren" });
await put("geo-location", 9, { name: "Gull Bay", type: "State", slug: "gull-bay" });
await put("answer-page", 10, { title: "How high is the tide in Gull Bay?", path: "/answers/tide/gull-bay", question: id(2), category: id(1), geoLocation: id(9), blocks: [] });
await put("answer-page", 6, {
  title: "How high is the tide in Port Wren?",
  titleHtml: "How high is the tide in <span id='page-selector'>Port Wren</span>?",
  path: "/answers/tide/port-wren",
  geoLocation: id(8),
  question: id(2),
  category: id(1),
  datasets: [{ dataset: id(5) }],
  methodology: "Gauge readings, averaged by day.",
  pageBanner: { pageBannerTheme: "GREEN" },
  blocks: [
    { id: "status", type: "DataUpdateStatus", props: { dataUpdateStatusKey: "UPDATING_WEEKLY", dateUpdated: "2026-03-02T12:00:00Z" } },
    { id: "gap", type: "Spacer", props: { size: "XL" } },
    { id: "number", type: "BigNumber", props: { value: "4.2", unit: "m", sentence: "the highest tide this year (March 2026)" } },
  ],
});
await put("guide-page", 7, {
  title: "A guide to the coast",
  shortTitle: "The coast",
  description: "Tides, waves and shores.",
  path: "/guides/coast",
  blocks: [{ id: "card", type: "Answer Card", props: { answerPage: id(6) } }],
});
// SLINK-1: the header's Subscribe sheet, with a link in its description.
const archive = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Read past issues in the " }, { type: "text", text: "tide letter archive", marks: [{ type: "link", attrs: { href: "/guides/coast" } }] }, { type: "text", text: "." }] }] };
const header = (await cms.get("region-header", "draft"))?.data as { name: string; blocks: { id: string; type: string; props: Record<string, unknown> }[]; params: unknown[] } | undefined;
if (header) {
  await cms.save("region-header", { ...header, blocks: header.blocks.map((block) => (block.type === "SiteHeader" ? { ...block, props: { ...block.props, newsletterText: "Get the tide letter", newsletterSecondaryText: archive } } : block)) });
  await cms.publish("region-header");
}
// PROTO-4: a fragment to preview on its own, in a box and among the made-up page's cards.
await put("fragment", 30, {
  name: "Tide tile",
  blocks: [
    {
      id: "tile",
      type: "Box",
      props: {},
      styles: { "": { padding: { token: "spacing.S" }, "border-radius": { token: "radius.md" }, "background-color": { token: "palette.grey.20" } } },
      slots: { children: [{ id: "tile-number", type: "BigNumber", props: { value: "4.2", unit: "m", sentence: "the highest tide this year" } }] },
    },
  ],
});
await db.close();
