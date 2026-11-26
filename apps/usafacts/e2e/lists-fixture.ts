// Invented content for the related lists (REL-2), the tag index (SHELL-7) and the inflation calculator (QUIET-4): pages
// about tides with topics, brand content, a page with the lists and the calculator, a tag's index with more pages than
// one page of it holds, and a short price index. Nothing here is from the export. The pages are published in order,
// so the later ones are the newer. "bun e2e/lists-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";
import { makeListings, makeSearchPage } from "../scripts/site-pages";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `k${String(n).padStart(31, "0")}`;
// A page already published as written is left alone, so a second run (another spec's, at the same time) doesn't make
// an earlier page the newer one while the first is read.
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  const published = await cms.get(id(n), "published");
  if (published && Object.entries(data).every(([key, value]) => JSON.stringify(published.data[key]) === JSON.stringify(value))) return;
  try {
    if (await cms.get(id(n))) await cms.save(id(n), data);
    else await cms.create(type, data, { id: id(n) });
  } catch (error) {
    // The other run made it first.
    if (!String(error).includes("duplicate key")) throw error;
    await cms.save(id(n), data);
  }
  await cms.publish(id(n));
};
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

await put("category", 1, { name: "Tides", url: "/topics/tides/", indexPageFilters: ["Moon", "Storms", "Currents"], indexPageFilterSlugs: ["moon", "storms", "currents"] });
await put("category", 2, { name: "Deserts", url: "/topics/deserts/" });
await put("geo-location", 3, { name: "Gull Bay", type: "State", slug: "gull-bay" });
await put("question", 4, { shortName: "Tide", question: "Why do tides turn?", category: id(1) });
await put("asset", 5, { url: "/svg/arrowhead--down.svg", mime: "image/svg+xml", width: 16, height: 16 });
const answer = (n: number, title: string, data: Record<string, unknown>) =>
  put("answer-page", n, { title, path: `/answers/tides/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, question: id(4), category: id(1), indexable: true, ...data });
const article = (n: number, title: string, data: Record<string, unknown>) =>
  put("article-page", n, {
    title,
    path: `/articles/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    image: { asset: id(5) },
    publishedTimestamp: "2026-03-02",
    updatedTimestamp: "2026-03-02",
    seoMetadata: {},
    indexable: true,
    category: id(1),
    ...data,
  });
await answer(10, "The moon pulls the sea", { categoryTags: ["moon"] });
await answer(11, "Storm surges", { categoryTags: ["storms"] });
await answer(12, "Tides in Gull Bay", { categoryTags: ["moon"], geoLocation: id(3) });
await answer(13, "Sand and the tide", { category: id(2), secondaryCategory: id(1), categoryTags: ["moon", "storms"] });
await article(14, "A storm diary", { tags: ["storms"] });
await article(15, "Tide words", { tags: ["moon"], contentFormat: "glossary-page" });
await article(16, "Our tide brief", { contentFormat: "brand-content-page", audience: ["gov-partners"], description: "What we learned about tides." });
await article(17, "Our second tide brief", { contentFormat: "brand-content-page", audience: ["gov-partners"], description: "More on tides.", publishedTimestamp: "2026-04-01" });
// More pages with the moon's tag than one page of its index holds.
for (let n = 0; n < 21; n++) await answer(30 + n, `Moon fact ${String(n + 1).padStart(2, "0")}`, { category: id(2), categoryTags: ["moon"] });
await put("tag-index-page", 60, { path: "/tags/moon/index", categoryTag: ["moon"], category: id(1), indexable: true, description: "Everything about the moon and the sea." });

for (const [n, year, month, cpiValue] of [[70, "2000", "01", 100], [71, "2020", "01", 150], [72, "2026", "08", 200]] as const) await put("gold-cpi-table", n, { year, month, cpiValue });
for (const [n, name, year, month, cpi] of [[80, "Eggs", "2000", "01", 50], [81, "Eggs", "2020", "01", 100], [82, "Eggs", "2026", "08", 120], [83, "Dollar", "2026", "08", 200]] as const) await put("item-cpi-table", n, { name, year, month, cpi });

await put("basic-page", 90, {
  title: "All about tides",
  path: "/all-about-tides",
  indexable: true,
  searchable: true,
  blocks: [
    {
      id: "by-category",
      type: "RelatedPagesByCategory",
      props: {
        category: id(1),
        headline: doc("More about tides"),
        pageTypes: ["answer-page", "article-page"],
        contentFormats: ["video-landing-page", "article-page"],
        numberOfItems: 9,
        seeAllButton: { text: "See all tides" },
      },
    },
    { id: "brand", type: "RelatedPagesBrandArticles", props: { headline: "Our briefs", audience: ["gov-partners"], numberOfCards: 1, featuredUrl: "/articles/our-tide-brief/", seeAllButton: { text: "See every brief" } } },
    { id: "picked", type: "ManualRelatedCards", props: { title: "Picked for you", cards: [{ url: "https://usafacts.org/articles/a-storm-diary/" }, { url: "/answers/none/" }, { url: "/answers/tides/storm-surges" }] } },
    { id: "calculator", type: "Interactive Inflation Calculator", props: { title: "What is it worth?", submitButtonText: "Work it out" } },
  ],
});
// LIST-1: a topic with more pages than a page of its listing holds, and pages its listing leaves out.
await put("category", 7, { name: "Harbors", url: "/harbors/", indexPageFilters: ["Boats", "Docks"], indexPageFilterSlugs: ["boats", "docks"] });
await put("category", 8, { name: "Lagoons", url: "/topics/lagoons" });
for (let n = 0; n < 22; n++) await put("answer-page", 100 + n, { title: `Boat fact ${String(n + 1).padStart(2, "0")}`, path: `/answers/harbors/boat-fact-${n + 1}`, question: id(4), category: id(7), categoryTags: ["boats"], indexable: true, ...(n === 0 ? { updateStatus: "UPDATING_MONTHLY" } : {}) });
await put("answer-page", 122, { title: "Boats in Gull Bay", path: "/answers/harbors/gull-bay", question: id(4), category: id(7), categoryTags: ["boats"], geoLocation: id(3), indexable: true });
await article(123, "A dock at dawn", { category: id(2), secondaryCategory: id(7), tags: ["docks"] });
await put("basic-page", 124, { title: "Harbor landing", path: "/harbor-landing", category: id(7), contentFormat: "landing-page", indexable: true, searchable: true });
await put("basic-page", 125, { title: "Harbor notes", path: "/harbor-notes", category: id(7), contentFormat: "basic-page", indexable: true, searchable: true });
// SEARCH-1: the examples the search page offers with no words, or when nothing matches.
await put("search-examples", 126, { searchTerms: [{ searchTerm: "moon" }, { searchTerm: "storm surges" }, { searchTerm: "Moon" }, { searchTerm: "harbor" }, { searchTerm: "boats" }] });
await makeListings(cms);
await makeSearchPage(cms);
await db.close();
