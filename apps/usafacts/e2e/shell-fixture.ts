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
await put("answer-page", 10, { title: "How high is the tide in Gull Bay?", path: "/answers/tide/gull-bay", question: id(2), category: id(1), geoLocation: id(9), indexable: true, blocks: [] });
await put("answer-page", 6, {
  title: "How high is the tide in Port Wren?",
  titleHtml: "How high is the tide in <span id='page-selector'>Port Wren</span>?",
  path: "/answers/tide/port-wren",
  geoLocation: id(8),
  question: id(2),
  category: id(1),
  indexable: true,
  datasets: [{ dataset: id(5) }],
  methodology: "Gauge readings, averaged by day.",
  blocks: [
    { id: "banner", type: "GeoPickerTitle", props: { pageBanner: { pageBannerTheme: "GREEN" } } },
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
await db.close();
