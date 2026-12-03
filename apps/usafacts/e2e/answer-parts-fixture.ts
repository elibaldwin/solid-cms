// Invented content for the answer page's drawn parts (REL-1, QUIET-3): pages in two categories and three places, a
// newsletter's configuration, and an answer page with related pages, two newsletter asks and a video. Nothing here is
// from the export. "bun e2e/answer-parts-fixture.ts <database url>" makes it. The pages are published in order, so
// the later ones are the newer.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `r${String(n).padStart(31, "0")}`;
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
await put("category", 1, { name: "Rivers", url: "/topics/rivers" });
await put("category", 2, { name: "Lakes", url: "/topics/lakes" });
await put("category", 3, { name: "Deserts", url: "/topics/deserts" });
await put("geo-location", 4, { name: "United States", type: "Country", slug: "united-states" });
await put("geo-location", 5, { name: "Ashford County", type: "County", slug: "ashford" });
await put("geo-location", 6, { name: "Bellmoor County", type: "County", slug: "bellmoor" });
await put("question", 7, { shortName: "Flow", question: "How fast do rivers flow?", category: id(1) });
await put("newsletter-configuration", 8, { title: "The river letter", description: "Rivers, weekly.", listKey: "rivers" });
await put("interactive-video-configuration", 9, { videoId: "riversource", source: { url: "https://example.com/rivers-sources", label: "Rivers' sources" } });
const answer = (n: number, path: string, title: string, data: Record<string, unknown>) => put("answer-page", n, { title, path, question: id(7), ...data });
await answer(10, "/answers/flow/ashford", "Flow in Ashford", { category: id(1), geoLocation: id(5), answerCard: { title: "The river in Ashford runs at 3 knots.", preHeading: "Flow", sources: ["River Office"] } });
await answer(11, "/answers/flow/bellmoor", "Flow in Bellmoor", { category: id(1), geoLocation: id(6) });
await answer(12, "/answers/flow/us", "Flow in the US", { category: id(1), geoLocation: id(4) });
await put("explanser-page", 13, { title: "Rivers explained", path: "/explainers/rivers", question: id(7), category: id(2), secondaryCategory: id(1) });
const basic = (n: number, path: string, title: string, data: Record<string, unknown>) => put("basic-page", n, { title, path, searchable: true, ...data });
await basic(14, "/lake-levels", "Lake levels", { category: id(2), contentFormat: "landing-page" });
await basic(15, "/rivers-hub", "Rivers hub", { category: id(1), contentFormat: "hub-page" });
await basic(16, "/dunes", "Dunes", { category: id(3) });
// DEF-1: a basic page in a format the related list's starting value leaves out.
await basic(17, "/river-charts", "River charts", { category: id(2), contentFormat: "visualization-page" });
await answer(20, "/answers/flow/ashford-today", "How fast is the river in Ashford today?", {
  category: id(1),
  secondaryCategory: id(2),
  geoLocation: id(5),
  blocks: [
    { id: "ask", type: "InlineNewsletter", props: { emailList: { listKey: "rivers", reference: id(8) } } },
    { id: "collapsed", type: "InlineNewsletterCollapsed", props: { variant: "Fill", toggleText: "Get the river letter", listId: "rivers" } },
    { id: "video", type: "AnalyticsVideo", props: { url: "https://www.youtube.com/watch?v=abcdefghijk", title: "Rivers in a minute", isLightboxHidden: true } },
    { id: "video-box", type: "AnalyticsVideo", props: { url: "https://vimeo.com/123456", title: "Rivers at length" } },
    { id: "video-sourced", type: "AnalyticsVideo", props: { title: "Rivers with sources", videoConfig: id(9) } },
    { id: "card", type: "Answer Card", props: { answerPage: id(10), size: "small", openInSameWindow: true } },
    { id: "related", type: "RelatedPages", props: { titleText: "Keep exploring", pageTypes: ["answer-page", "article-page", "basic-page", "explanser-page"] } },
  ],
});
// DEF-1: blocks stored without values whose registration gives a new block one; each is drawn as live draws it.
await answer(21, "/answers/flow/defaults", "Flow, as stored", {
  category: id(2),
  isHiddenFromKeepExploring: true,
  blocks: [
    { id: "highlight", type: "InlineNewsletterHighlight", props: {} },
    { id: "trail", type: "Breadcrumb", props: { currentPage: "Flow", hideCurrentPage: false, breadcrumbPages: [{ title: "Rivers", url: "/rivers" }] } },
    { id: "collapsed-bare", type: "InlineNewsletterCollapsed", props: { variant: "Clear", toggleText: "Open the river letter", listId: "rivers" } },
    { id: "related-all", type: "RelatedPages", props: { titleText: "More on rivers", pageTypes: ["basic-page"] } },
  ],
});
await db.close();
