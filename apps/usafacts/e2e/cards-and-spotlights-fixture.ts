// Invented content for the cards, charts and lists of the basic pages (group B): button cards, a featured
// visualization, linked tiles in their section, an older chart card, a listing, an asset list, the related content by
// topic and the interactive charts. Nothing here is from the export.
// "bun e2e/cards-and-spotlights-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `p${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
// Each top block's anchor is its id, so the tests find it by it.
const page = (n: number, title: string, path: string, blocks: ({ id: string } & Record<string, unknown>)[] = []) =>
  put("basic-page", n, { title, path, searchable: true, blocks: blocks.map((block) => ({ ...block, anchor: block.id })) });

await put("asset", 1, { url: "/svg/arrowhead--down.svg", mime: "image/svg+xml", width: 16, height: 16 });
await page(10, "Tide pools", "/shore/tide-pools");
await page(11, "Kelp forests", "/shore/kelp-forests");
await page(12, "Sea otters", "/shore/sea-otters");

await page(20, "Shore kit", "/shore/kit", [
  {
    id: "one-button",
    type: "ButtonCard",
    props: {
      title: doc("Pool worksheet"),
      description: doc("Questions to answer at low tide."),
      background: "White",
      button1: { title: "Open the worksheet", url: "/shore/tide-pools", color: "Light grey", fill: true },
      button2: { title: "", url: "" },
    },
  },
  {
    id: "two-buttons",
    type: "ButtonCard",
    props: {
      title: doc("Otter worksheet"),
      button1: { title: "Read about otters", url: "/shore/sea-otters", color: "Black" },
      button2: { title: "Read about kelp", url: "/shore/kelp-forests", fill: false, openInNewWindow: true },
    },
  },
  { id: "featured", type: "FeaturedVisualization", props: { url: "/shore/kelp-forests", image: { asset: id(1) }, buttonText: "Explore", accessibleLabel: "Kelp cover by bay" } },
  // IMP-9: one given a title and a description, as the export's of 2026-12-02 are.
  { id: "featured-titled", type: "FeaturedVisualization", props: { url: "/shore/tide-pools", image: { asset: id(1) }, title: "Tide pools by month", description: "How many pools each bay holds at low tide.", accessibleLabel: "Tide pools by bay" } },
  {
    id: "tiles",
    type: "LinkedTilesSection",
    props: {},
    slots: { children: [{ id: "otter-tile", type: "LinkedTile", props: { title: "Otters at rest", description: "Where otters float.", url: "/shore/sea-otters" }, slots: { children: [{ id: "otter-image", type: "Image", props: { image: { asset: id(1) } } }] } }] },
  },
  { id: "old-card", type: "ChartCard", props: { title: "Title", subtitle: "Subtitle" }, slots: { children: [{ id: "old-card-text", type: "RichText", props: { body: doc("A chart drawn as an image") } }] } },
  { id: "listing", type: "ArticleListing", props: { title: "Tide pools", subtitle: "What lives where the sea goes out.", url: "/shore/tide-pools", openLinkInNewTab: true } },
  {
    id: "assets",
    type: "AssetList",
    props: {
      number: 3,
      title: "Why do tides turn?",
      titleUrl: "abcdefghijk",
      thumbnail: { asset: id(1) },
      thumbnailUrl: "/shore/tide-pools",
      buttons: [
        { label: "Kelp page", variant: "Single", destinationType: "URL", url: "/shore/kelp-forests" },
        {
          label: "Worksheets",
          variant: "Dropdown",
          options: [
            { label: "Download the sheet", destinationType: "Document", document: "/files/tide-sheet.pdf", url: "" },
            { label: "Open the otter page", destinationType: "URL", url: "/shore/sea-otters", openInNewWindow: true },
          ],
        },
      ],
    },
  },
  {
    id: "by-topic",
    type: "GeoRelevantRelatedContent",
    props: {
      prePickerTitle: "Shore facts in",
      tabs: [
        { tabLabel: "Pools", cards: [{ url: "https://example.org/shore/tide-pools/", updatedCadenceOverride: doc("Updates weekly") }, { url: "/shore/nowhere" }] },
        { tabLabel: "Forests", cards: [{ url: "/shore/kelp-forests" }, { url: "/shore/sea-otters/" }] },
      ],
    },
  },
  {
    id: "steps",
    type: "InteractiveChartWrapper",
    props: {
      title: "Pools by year",
      experienceType: "paginated",
      flourishIds: [{ id: "1111111" }, { id: "2222222" }],
      paginatorItems: [{ description: "Pools first counted." }, { description: "Pools counted again." }],
      sources: [{ agencyName: "Shore Survey Office" }],
    },
  },
  { id: "picker", type: "InteractiveChartWrapper", props: { title: "Pools", experienceType: "picker", prePickerTitle: "Pools counted in {location, select, US {the } other {}}", flourishIds: [{ id: "3333333" }, { id: "4444444" }] } },
]);
// IMP-9: a featured visualization that picked a chart, drawn live in place of its image; on a page of its own, so the
// editor's test of the kit asks no chart host.
await page(21, "Kelp chart", "/shore/kelp-chart", [
  {
    id: "featured-chart",
    type: "FeaturedVisualization",
    props: {
      url: "/shore/kelp-forests",
      image: { asset: id(1) },
      accessibleLabel: "Kelp depth by bay",
      chart: { kind: "datawrapper", title: "Kelp depth", embedScript: '<div style="min-height:340px" id="datawrapper-vis-FvTall"><script type="text/javascript" defer src="https://datawrapper.dwcdn.net/FvTall/embed.js" charset="utf-8" data-target="#datawrapper-vis-FvTall"></script><noscript><img src="https://datawrapper.dwcdn.net/FvTall/full.png" alt="Kelp depth" /></noscript></div>' },
    },
  },
]);
// SPOT-1: spotlight cards that picked each kind of chart, one with a picture as well, and one with only a picture; the
// Datawrapper one sets its own display from lg up, as a block's style can. MARK-1: a heading whose highlighted words
// carry a size of their own, with the plain highlight Quill writes beside a theme's. WRAP-1: a header with a picture.
const dataScript = (chart: string) =>
  `<div style="min-height:340px" id="datawrapper-vis-${chart}"><script type="text/javascript" defer src="https://datawrapper.dwcdn.net/${chart}/embed.js" charset="utf-8" data-target="#datawrapper-vis-${chart}"></script><noscript><img src="https://datawrapper.dwcdn.net/${chart}/full.png" alt="Tide gauges" /></noscript></div>`;
await put("category", 14, { name: "Shores", url: "/topics/shores" });
await put("article-page", 13, {
  title: "Why tides run high",
  path: "/articles/tides-high",
  description: "The moon and the wind together.",
  category: id(14),
  image: { url: "https://cdn.usafacts.org/invented/tides.png" },
  publishedTimestamp: "2026-04-01T07:00:00.000Z",
  updatedTimestamp: "2026-04-02T07:00:00.000Z",
  blocks: [],
});
// SPOT-3: an answer a spotlight can point at, with the description the import fills from Builder's copy.
await put("question", 15, { shortName: "Tide height", question: "How high do the tides run?", category: id(14) });
await put("answer-page", 16, { title: "How high do the tides run in Port Wren?", path: "/answers/tides/port-wren", question: id(15), category: id(14), answerCard: { title: "Four meters at the spring tide." } });
const spotlight = (key: string, props: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ id: key, type: "SpotlightArticle", props: { page: id(13), ...props }, ...extra });
await page(22, "Spotlights", "/shore/spotlights", [
  // WRAP-1: a title long enough to fill its column beside the picture.
  { id: "wrap-header", type: "BasicHeader", props: { title: "Tide heights, tide tables and tide gauges along the whole shore", description: "Where the sea stands.", image: { asset: id(1) } } },
  {
    id: "mark-heading",
    type: "RichText",
    props: {
      body: {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "text", text: "Data about " },
              { type: "text", text: "the tides", marks: [{ type: "highlight", attrs: { token: "highlight.default" } }, { type: "highlightTheme", attrs: { theme: "MAGENTA" } }, { type: "textSize", attrs: { token: "text.display-1" } }] },
            ],
          },
        ],
      },
    },
  },
  spotlight("spot-flourish", { chart: { kind: "flourish", id: 5555555, title: "Tide heights" } }),
  spotlight("spot-embed", { chart: { kind: "flourish-embed", flourishId: "6666666", flourishType: "visualisation", title: "Tide tables" } }),
  spotlight("spot-datawrapper", { chart: { kind: "datawrapper", embedScript: dataScript("SpDw1"), title: "Tide gauges" }, chartImage: { asset: id(1) } }, { styles: { lg: { display: { raw: "flex" } } } }),
  spotlight("spot-image", { chartTitle: "Tide charts", chartImage: { asset: id(1) } }),
  spotlight("spot-answer", { page: id(16), description: "Spring tides run highest.", chartImage: { asset: id(1) } }),
]);
// NEST-2: a card that is a link, whose words hold a link of their own.
await page(24, "A card with a link", "/shore/card-with-link", [
  {
    id: "linked-card",
    type: "BasicCard",
    props: {
      type: "Large",
      url: "/shore/tide-pools",
      title: doc("Wondering how the tides turned?"),
      description: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "We charted every pool, and " }, { type: "text", text: "kept the kelp counts here.", marks: [{ type: "link", attrs: { href: "/shore/kelp-forests" } }] }] }] },
    },
  },
]);
// SPOT-2: a spotlight that picked a chart by its data address, on a page of its own: its test keeps the data first, so
// the server never asks the remote host for it.
await page(23, "Spotlight by address", "/shore/spotlight-remote", [
  spotlight("spot-remote", { chart: { kind: "flourish", remoteJsonUrl: "https://staticweb.usafacts.org/flourish/invented-tide heights-us_chart_1.json", sourceBlockId: "abc", title: "Tide heights" } }),
]);
await db.close();
