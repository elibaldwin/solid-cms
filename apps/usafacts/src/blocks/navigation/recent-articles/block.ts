import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { CARD_PICTURE, BANNER_PICTURE } from "../../../schema/pictures";

export const recentArticles = component(deferred(() => import("./RecentArticles")), {
  name: "RecentArticles",
  label: "Recent Articles",
  mode: "static",
  group: "Navigation",
  props: {
    numberOfArticles: f.number({
      label: "Number of Articles",
      help: "Maximum number of articles to fetch. If not defined, it will fallback to 4 articles.",
      default: 4,
    }),
    categories: f.array(f.object({ categoryData: f.ref("category", { select: { name: true, url: true } }) }), {
      label: "Categories",
      help: "With one category, the button goes to its articles; otherwise to all articles.",
    }),
    buttonText: f.text({ label: "Button text", default: "See all articles" }),
    // REL-2: the newest articles in the categories, by when they were last updated.
    articles: f.query("article-page", {
      select: { title: true, path: true, ...CARD_PICTURE, ...BANNER_PICTURE, publishedTimestamp: true, description: true },
      where: { category: { in: { prop: "categories", key: "categoryData" } } },
      orderBy: { updatedTimestamp: "desc" },
      limit: { prop: "numberOfArticles", default: 4, max: 12 },
    }),
  },
});
