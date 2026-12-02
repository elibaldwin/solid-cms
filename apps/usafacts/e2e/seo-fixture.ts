// Invented pages for SEO-5: one of each type with only its own values, and a basic page with every SEO field set.
// Nothing here is from the export. "bun e2e/seo-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `j${String(n).padStart(31, "0")}`;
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
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const chart = (name: string) => ({ id: "chart", type: "Chart wrapper", props: { title: "Tides", image: { url: `https://cdn.usafacts.org/invented/${name}-{%screenshot_type%}.png` } } });

await put("category", 1, { name: "Coves", url: "/coves/" });
await put("question", 2, { shortName: "Cove tide", question: "How high is the tide in the cove?", category: id(1) });
await put("answer-page", 3, { title: "How high is the tide in Port Cole?", path: "/answers/cove-tide/port-cole", question: id(2), category: id(1), blocks: [{ id: "lead", type: "RichText", props: { body: doc("The tide rises three meters.") } }, chart("cove-tide")] });
await put("explanser-page", 4, { title: "What moves the cove's tides?", path: "/explainers/cove-tides", question: id(2), category: id(1), blocks: [chart("cove-moon")] });
await put("article-page", 5, { title: "Harbors at a glance", path: "/articles/harbors-at-a-glance", category: id(1), description: "Every harbor on the coast, counted.", publishedTimestamp: "2026-03-02", updatedTimestamp: "2026-03-02", image: { url: "https://cdn.usafacts.org/invented/harbors.png" }, blocks: [] });
await put("guide-page", 6, { title: "Coves: a data-driven guide", path: "/guides/coves", description: "What the coves hold.", thumbnail: { url: "https://cdn.usafacts.org/invented/coves-guide.png" }, blocks: [] });
await put("basic-page", 7, {
  title: "The quiet harbor",
  path: "/quiet-harbor",
  searchable: true,
  seoTitle: "A harbor kept quiet",
  seoDescription: "Kept out of search.",
  seoCanonical: "/harbor",
  seoNoindex: true,
  seoJsonLd: [{ "@context": "https://schema.org", "@type": "Dataset", name: "Harbor </script> tides" }],
  blocks: [],
});
await put("snapshot-guide-page", 8, { title: "The coves in numbers", path: "/reports/coves-in-numbers", description: "Every cove, by the numbers.", image: { url: "https://cdn.usafacts.org/invented/coves-report.png" }, blocks: [] });
await put("category", 9, { name: "Inlets", url: "/inlets/", description: "Where the sea comes in." });
// A tag's index named for something else, with and without a description.
await put("tag-index-page", 12, { title: "Visas", path: "/tags/sea-walls/index", categoryTag: ["sea-walls"], category: id(1), description: "Every wall that holds the sea back." });
await put("tag-index-page", 13, { title: "Visas", path: "/tags/tide-pools/index", categoryTag: ["tide-pools"], category: id(1) });
await db.close();
