// Invented content for the interactive parts (COMP-2, QUIET-1, QUIET-3, CHART-7): a pledge page with a sheet that opens
// from a sticky button and from a peekaboo's Show more, and one from an inline button; a video page's banner; an article
// told in steps over two charts. Nothing here is from the export.
// A video page whose banner is in its fields (TOP-1).
// "bun e2e/interactive-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `q${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const para = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const doc = (...texts: string[]) => ({ type: "doc", content: texts.map(para) });
const text = (key: string, words: string | string[], anchor?: string) => ({ id: key, type: "RichText", props: { body: doc(...(Array.isArray(words) ? words : [words])) }, ...(anchor ? { anchor } : {}) });
const filler = (key: string, count: number) => text(key, Array.from({ length: count }, (_, n) => `The river bends again, turn ${n + 1}.`));

await put("category", 1, { name: "Rivers", url: "/topics/rivers" });
await put("basic-page", 2, {
  title: "Take the river pledge",
  path: "/river-pledge",
  searchable: true,
  blocks: [
    text("lead", "Rivers carry a third of the country's drinking water."),
    {
      id: "pledge-sheet",
      type: "ContentModal",
      props: {
        triggerLabel: "Sign the pledge",
        triggerType: "stickyButton",
        triggerStyle: "primary",
        hideAnchorId: "pledge-form",
        modalId: "pledge",
        title: "The river pledge",
        position: "right",
        jumplinks: [
          { text: "Why", targetId: "why" },
          { text: "Sign", targetId: "sign" },
        ],
      },
      slots: { blocks: [text("why-text", "Clean rivers need every town upstream.", "why"), filler("sheet-filler", 40), text("sign-text", "Sign below to join the pledge.", "sign")] },
    },
    {
      id: "numbers",
      type: "ContentModal",
      props: { triggerLabel: "See the numbers", triggerType: "inlineButton", triggerStyle: "secondary" },
      slots: { blocks: [text("numbers-text", "Forty rivers were measured.")] },
    },
    filler("page-filler", 60),
    {
      id: "peek",
      type: "PeakabooCollapse",
      props: { text: doc("The pledge, in full.", ...Array.from({ length: 30 }, (_, n) => `Promise ${n + 1}: keep the water clear.`)), contentModalId: "pledge" },
    },
    text("form", "The pledge form is here.", "pledge-form"),
    filler("after-filler", 60),
  ],
});
await put("basic-page", 3, {
  title: "River videos",
  path: "/river-videos",
  searchable: true,
  blocks: [
    {
      id: "banner",
      type: "VideoBanner",
      props: {
        title: "River videos",
        description: "Short films about where the water goes.",
        videoUrl: "https://www.youtube.com/watch?v=abcdefghijk",
        videoTitle: "Where rivers start",
        videoDuration: "9:33",
        breadcrumbPages: [{ title: "Rivers", url: "/topics/rivers" }],
        currentPage: "All videos",
        currentPageUrl: "/river-videos",
        episodeNumber: "Episode 2",
        byline: [{ text: "River Crew" }, { text: "Valley Desk" }, { text: "A third, left out" }],
        jumpLinkText: "Jump to the maps",
        jumpLinkAnchorId: "maps",
      },
    },
    filler("video-filler", 40),
    text("maps-text", "The maps of every basin.", "maps"),
    filler("video-after", 40),
  ],
});
// TOP-1: a video page as the export has them, its banner in its own fields and no banner block.
await put("basic-page", 5, {
  title: "Rivers in debate",
  path: "/river-debate",
  searchable: true,
  contentFormat: "video-detail-page",
  videoUrl: "https://www.youtube.com/watch?v=lmnopqrstuv",
  description: "Two towns argue over one river.",
  currentPage: "Debate",
  breadcrumbPages: [{ title: "Rivers", url: "/topics/rivers" }],
  blocks: [text("debate-text", "The data behind the debate.")],
});
await put("article-page", 4, {
  title: "How a river floods",
  path: "/articles/river-steps",
  description: "A flood, step by step.",
  category: id(1),
  image: { url: "https://cdn.usafacts.org/invented/river.png" },
  publishedTimestamp: "2026-05-01T07:00:00.000Z",
  updatedTimestamp: "2026-05-02T07:00:00.000Z",
  blocks: [
    text("intro", "Floods start far upstream."),
    {
      id: "steps",
      type: "ScrollyTelling",
      props: {
        steps: [
          { title: "How a flood builds", body: doc("Rain falls on the hills."), flourishId: "1111111" },
          { body: doc("The streams fill."), flourishId: "" },
          { body: doc("The river leaves its banks."), flourishId: "2222222" },
        ],
      },
    },
    text("outro", "Then the water goes down."),
  ],
});
await db.close();
