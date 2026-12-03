// Invented content for the basic page's shell and its components (SHELL-5, HOME-1, HOME-3, REL-3, QUIET-3): a lagoon's
// topic page with its trail and header, a grid of two halves, the carousels, a spotlight on an article, fast facts
// from two answer pages, a section menu and a video that opens over the page. Nothing here is from the export.
// "bun e2e/home-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `m${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const heading = (text: string) => ({ type: "doc", content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] }] });
const text = (key: string, words: string) => ({ id: key, type: "RichText", props: { body: doc(words) } });
const card = (n: number) => ({ id: `card-${n}`, type: "BasicCard", props: { type: "Small", title: doc(`Lagoon fact ${n}`), url: `/lagoon/fact-${n}` } });

await put("category", 6, { name: "Coasts", url: "/topics/coasts" });
await put("question", 1, { shortName: "Depth", question: "How deep is the lagoon?", category: id(6) });
await put("answer-page", 2, { title: "Lagoon depth", path: "/answers/lagoon/depth", question: id(1), category: id(6), answerCard: { title: "The lagoon is 12 meters deep at its center." } });
await put("answer-page", 3, { title: "Lagoon salt", path: "/answers/lagoon/salt", question: id(1), category: id(6), answerCard: { title: "The lagoon's water is half as salty as the sea." } });
await put("article-page", 4, {
  title: "Why lagoons silt up",
  path: "/articles/lagoons-silt",
  description: "Rivers carry sand in faster than the tide takes it out.",
  category: id(6),
  image: { url: "https://cdn.usafacts.org/invented/silt.png" },
  publishedTimestamp: "2026-04-01T07:00:00.000Z",
  updatedTimestamp: "2026-04-02T07:00:00.000Z",
  blocks: [],
});
await put("basic-page", 5, {
  title: "Lagoons",
  path: "/lagoon",
  searchable: true,
  blocks: [
    { id: "trail", type: "Breadcrumb", props: { currentPage: "Lagoons", hideCurrentPage: false, breadcrumbPages: [{ title: "Coasts", url: "/coasts" }] } },
    { id: "header", type: "BasicHeader", props: { title: "Lagoons", description: "Shallow water behind a reef or a bar of sand." } },
    {
      id: "halves",
      type: "LayoutGrid",
      props: {},
      slots: {
        children: [
          { id: "left", type: "GridItem", props: { desktop: { col: "1 / 7" } }, slots: { children: [text("left-text", "The left half")] } },
          { id: "right", type: "GridItem", props: { desktop: { col: "7 / 13" } }, slots: { children: [text("right-text", "The right half")] } },
        ],
      },
    },
    {
      id: "sections",
      type: "LayoutGrid",
      props: {},
      slots: {
        children: [
          {
            id: "sections-item",
            type: "GridItem",
            props: {},
            slots: {
              children: [
                { id: "jump", type: "JumpToButton", props: { includeH2: true } },
                { id: "currents", type: "RichText", props: { body: heading("Currents") } },
                { id: "facts", type: "ArrowCarousel", props: { buttonLocation: "bottom" }, slots: { children: [1, 2, 3, 4, 5].map(card) } },
                { id: "tides", type: "RichText", props: { body: heading("Tides") } },
              ],
            },
          },
        ],
      },
    },
    { id: "dots", type: "DotCarousel", props: {}, slots: { children: [text("dot-1", "First slide"), text("dot-2", "Second slide"), text("dot-3", "Third slide")] } },
    { id: "auto", type: "AutoplayCarousel", props: { autoplayIntervalSeconds: 1 }, slots: { children: [text("auto-1", "Morning"), text("auto-2", "Noon"), text("auto-3", "Night")] } },
    { id: "spotlight", type: "SpotlightArticle", props: { page: id(4), chart: { kind: "datawrapper", title: "Silt by year" } } },
    { id: "facts-carousel", type: "AnswerCarousel", props: { heading: "Lagoon facts", answerPages: [{ answerPage: id(2) }, { answerPage: id(3), ctaCopy: "Read about salt" }, { answerPage: id(2), customTitle: "The lagoon has three inlets." }, { answerPage: id(3), customTitle: "Its tide turns twice a day." }] } },
    {
      id: "film",
      type: "VideoPlayerModal",
      props: { youtubeId: "https://www.youtube.com/watch?v=abcdefghijk", heading: "A lagoon in a minute", subheading: "How the water moves." },
      slots: { children: [{ id: "film-button", type: "VideoPlayerCTA", props: { buttonText: "Watch the lagoon", image: { url: "https://cdn.usafacts.org/invented/lagoon.png" } } }] },
    },
  ],
});
await db.close();
