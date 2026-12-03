// Invented content for the article page's shell (SHELL-4) and what articles draw (CHART-5, CHART-6, REL-3): analyst notes
// in a green banner with a byline, quotes, a Datawrapper chart, two Flourish ones, a guide tile and a jump list; a
// second article in its category; a viz lab page; brand content. Nothing here is from the export.
// "bun e2e/article-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `a${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const doc = (...content: unknown[]) => ({ type: "doc", content });
const para = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const heading = (level: number, text: string) => ({ type: "heading", attrs: { level }, content: [{ type: "text", text }] });
const article = (data: Record<string, unknown>) => ({
  category: id(1),
  image: { url: "https://cdn.usafacts.org/invented/lighthouse.png" },
  publishedTimestamp: "2026-02-01T08:00:00.000Z",
  updatedTimestamp: "2026-03-02T08:00:00.000Z",
  ...data,
});
const datawrapper = (chart: string, alt: string) =>
  `<div style="min-height:340px" id="datawrapper-vis-${chart}"><script type="text/javascript" defer src="https://datawrapper.dwcdn.net/${chart}/embed.js" charset="utf-8" data-target="#datawrapper-vis-${chart}"></script><noscript><img src="https://datawrapper.dwcdn.net/${chart}/full.png" alt="${alt}" /></noscript></div>`;

await put("category", 1, { name: "Lighthouses", url: "/topics/lighthouses" });
await put("authors-list", 2, { name: "Ada", surname: "Lantern" });
await put("theme-color", 3, { name: "Purple", "500": { token: "palette.purple.500" }, "600": { token: "palette.purple.600" } });
await put("guide-page", 4, { title: "A guide to lighthouses", shortTitle: "Lighthouses", description: "Beacons, keepers and coasts.", path: "/guides/lighthouses", blocks: [] });
await put(
  "article-page",
  5,
  article({
    title: "How many lighthouses still shine?",
    description: "Most of the coast's beacons are automated now.",
    path: "/articles/analyst-notes/lighthouses",
    contentFormat: "analyst-notes-page",
    pageBanner: { pageBannerTheme: "Green" },
    author: id(2),
    sources: [
      { agencyName: "Coast Light Board", sourceName: "Beacon logs", url: "https://lights.example.org" },
      { agencyName: "Coast Light Board", sourceName: "Keeper rolls", url: "https://lights.example.org" },
    ],
    blocks: [
      { id: "jump", type: "JumpToButton", props: { includeH2: true, includeH3: false } },
      { id: "intro", type: "RichText", props: { body: doc(para("There were once a thousand keepers."), heading(2, "Beacons today"), para("Most shine on their own.")) } },
      { id: "quote", type: "HighlightQuote", props: { quote: "The last keeper left in 1990." } },
      { id: "quote-purple", type: "HighlightQuote", props: { quote: "A light every twenty miles.", color: id(3) } },
      { id: "dw", type: "Datawrapper", props: { embedScript: datawrapper("Lt7Hs", "Lighthouses by decade"), hideLogo: true } },
      { id: "dw-quiet", type: "Datawrapper", props: { embedScript: datawrapper("Qq9Zz", "Keepers by decade") } },
      { id: "flourish", type: "Flourish", props: { idInput: 1234567 } },
      { id: "story", type: "Flourish Embed", props: { flourishId: "7654321", flourishType: "story" } },
      { id: "tile", type: "LinkedGuideTile", props: { size: "3/3", guideUrl: id(4) } },
      { id: "outro", type: "RichText", props: { body: doc(heading(2, "Keepers"), para("A few remain as guides.")) } },
    ],
  }),
);
await put("article-page", 6, article({ title: "Which lighthouse is the tallest?", path: "/articles/analyst-notes/tallest-lighthouse", contentFormat: "analyst-notes-page", publishedTimestamp: "2026-01-10T08:00:00.000Z", updatedTimestamp: "2026-01-10T08:00:00.000Z", blocks: [] }));
const beam = (n: number) => ({ id: `beam-${n}`, type: "RichText", props: { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Each lighthouse throws its beam across the bay, and the keepers log how far it reaches on a clear night. ".repeat(12) }] }] } } });
await put("article-page", 7, article({ title: "Where the beams reach", description: "Every beam on one map.", path: "/articles/the-viz-lab/beams", contentFormat: "viz-lab-page", vizBanner: { header: { backgroundColor: "grey" } }, blocks: [1, 2, 3, 4, 5, 6].map(beam) }));
await put("article-page", 8, article({ title: "Lights we sponsor", path: "/articles/lights-we-sponsor", contentFormat: "brand-content-page", pageBanner: { pageBannerTheme: "Blue" }, blocks: [] }));
await db.close();
