// Invented content for "Keep exploring" (MORE-1): answers and explainers about reefs, with pages it lists and pages it
// leaves out. Nothing here is from the export. The pages are published in order, so the later ones are the newer.
// "bun e2e/keep-exploring-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `u${String(n).padStart(31, "0")}`;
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
const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
const text = (key: string, words: string) => ({ id: key, type: "RichText", props: { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: words }] }] } } });
const related = { id: "related", type: "RelatedPages", props: {} };

await put("category", 1, { name: "Reefs", url: "/topics/reefs/" });
await put("category", 2, { name: "Kelp", url: "/topics/kelp/" });
await put("geo-location", 3, { name: "Coral Bay", type: "County", slug: "coral-bay" });
await put("geo-location", 4, { name: "Kelp Point", type: "County", slug: "kelp-point" });
await put("geo-location", 5, { name: "United States", type: "Country", slug: "united-states" });
await put("question", 6, { shortName: "Reefs", question: "How many reefs are there?", category: id(1) });
await put("question", 7, { shortName: "Water", question: "How warm is the water?", category: id(1) });
await put("asset", 8, { url: "/svg/arrowhead--down.svg", mime: "image/svg+xml", width: 16, height: 16 });
const answer = (n: number, title: string, data: Record<string, unknown>) => put("answer-page", n, { title, path: `/answers/reefs/${slug(title)}`, question: id(7), category: id(1), ...data });
const article = (n: number, title: string, data: Record<string, unknown>) =>
  put("article-page", n, { title, path: `/articles/${slug(title)}`, image: { asset: id(8) }, publishedTimestamp: "2026-03-02T08:00:00.000Z", updatedTimestamp: "2026-03-02T08:00:00.000Z", category: id(1), ...data });
const explainer = (n: number, title: string, data: Record<string, unknown>) => put("explanser-page", n, { title, path: `/explainers/reefs/${slug(title)}`, question: id(7), category: id(2), ...data });

await explainer(10, "Kelp forests explained", {});
// Left out: the same question as the reefs answer, an answer for another place, a hidden page, a format live leaves out.
await answer(11, "Reefs in the United States", { question: id(6), geoLocation: id(5) });
await answer(12, "Water in Kelp Point", { geoLocation: id(4) });
await article(13, "A hidden reef story", { isHiddenFromKeepExploring: true });
await article(14, "Reef pictures", { contentFormat: "viz-lab-page" });
await put("basic-page", 15, { title: "Reef hub", path: "/reef-hub", category: id(1), contentFormat: "hub-page", searchable: true });
// THUMB-4: two cards with no card image stand their banner's icon in, one in a theme and one in none.
await answer(16, "Water in Coral Bay", { geoLocation: id(3), pageBanner: { pageBannerIcon: { asset: id(8) }, pageBannerTheme: "GREEN" } });
await answer(17, "Water in the United States", { geoLocation: id(5), pageBanner: { pageBannerIcon: { asset: id(8) } } });
await article(18, "A reef story", {});
// The pages read.
await answer(20, "Reefs in Coral Bay", { question: id(6), geoLocation: id(3), secondaryCategory: id(2), blocks: [text("lead", "Coral Bay has eleven reefs.")] });
await answer(21, "Reefs with their own list", { question: id(6), blocks: [text("lead", "A list of its own."), related] });
await answer(22, "Reefs with a list in columns", { question: id(6), blocks: [{ id: "columns", type: "Columns", props: {}, slots: { children: [related] } }] });
await explainer(23, "Reefs explained", { blocks: [text("lead", "What a reef is.")] });
await db.close();
