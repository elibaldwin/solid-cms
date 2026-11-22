// Invented content for the guide and report shells (SHELL-5) and the guide tiles: two guides about coasts, one listing
// the other as related, a report, and a page of tiles. Nothing here is from the export.
// "bun e2e/guides-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `g${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const card = (key: string, page: number) => ({ id: key, type: "Answer Card", props: { answerPage: id(page), size: "large", openInSameWindow: true } });
const section = (key: string, title: string, description: string, cards: unknown[]) => ({ id: key, type: "GuideSectionWrapper", props: { title, description }, slots: { children: cards } });

await put("category", 1, { name: "Coasts", url: "/topics/coasts/" });
await put("category", 2, { name: "Weather systems", url: "/topics/weather/" });
await put("question", 3, { shortName: "Tide", question: "How high do tides rise?", category: id(1) });
await put("answer-page", 4, { title: "How high do tides rise?", path: "/answers/coast/tides", question: id(3), category: id(1), indexable: true });
await put("answer-page", 5, { title: "How tall do waves get?", path: "/answers/coast/waves", question: id(3), category: id(1), indexable: true });
await put("guide-page", 6, {
  title: "Harbors and their boats",
  shortTitle: "Harbors",
  description: "Where boats shelter.",
  path: "/guides/harbors",
  blocks: [section("boats", "Boats", "What is moored.", [card("one", 4), card("two", 5)])],
});
await put("guide-page", 7, {
  title: "Coasts and their tides",
  shortTitle: "Coasts",
  preTitle: "A data-driven guide to",
  description: "How the sea meets the land, in numbers.",
  path: "/guides/coasts",
  category: id(1),
  secondaryCategory: id(2),
  relatedGuides: [{ url: "https://usafacts.org/guides/harbors/" }, { url: "/guides/no-such-guide/" }],
  blocks: [section("tides", "Tides", "The rise and fall of the sea.", [card("tide", 4)]), { id: "gap", type: "Spacer", props: { size: "XL" } }, section("waves", "Waves and wind", "What the wind does to the water.", [card("wave", 5)])],
});
await put("asset", 10, { url: "/svg/arrowhead--down.svg", mime: "image/svg+xml", width: 16, height: 16 });
await put("snapshot-guide-page", 8, {
  title: "The coast in 2026: In numbers",
  description: "A look at the coast this year.",
  path: "/reports/coast-2026",
  image: { asset: id(10) },
  blocks: [{ id: "body", type: "RichText", props: { body: doc("The report begins here.") } }],
});
await put("basic-page", 9, {
  title: "Coast guides",
  path: "/coast-guides",
  indexable: true,
  searchable: true,
  blocks: [
    {
      id: "tiles",
      type: "GuideTileGrid",
      props: { useHorizontalMobileLayout: false },
      slots: {
        children: [
          {
            id: "tile",
            type: "CustomGuideTile",
            props: { size: "3/3", variant: "outline", title: "Ask about the coast", description: "Questions about tides, answered.", buttonText: "See the data", url: "/guides/coasts", primaryCategory: id(1), secondaryCategory: id(2) },
          },
        ],
      },
    },
  ],
});
await db.close();
