import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { CARD_PICTURE, BANNER_PICTURE } from "../../../schema/pictures";

export const recentlyAskedQuestions = component(deferred(() => import("./RecentlyAskedQuestions")), {
  name: "RecentlyAskedQuestions",
  label: "Recently Asked Questions",
  mode: "static",
  group: "Navigation",
  props: {
    numberOfArticles: f.number({
      label: "Number of Articles",
      help: "Maximum number of articles to fetch at once",
      default: 4,
    }),
    categories: f.array(f.object({ categoryData: f.ref("category", { select: { name: true } }) }), {
      label: "Categories",
    }),
    // REL-2: questions in the categories, newest first, each by its default answer page.
    questions: f.query("question", {
      select: { defaultAnswerPage: { title: true, path: true, ...CARD_PICTURE, ...BANNER_PICTURE } },
      where: {
        defaultAnswerPage: { ne: null },
        $or: [{ category: { in: { prop: "categories", key: "categoryData" } } }, { secondaryCategory: { in: { prop: "categories", key: "categoryData" } } }],
      },
      orderBy: { $publishedAt: "desc" },
      limit: { prop: "numberOfArticles", default: 4, max: 12 },
    }),
  },
});
