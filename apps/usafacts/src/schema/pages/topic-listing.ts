import { codePage, f } from "@cms/core";
import { BANNER_PICTURE, CARD_PICTURE } from "../pictures";

/** Live's words for a topic listing whose category has no description of its own. */
const CATEGORY_INDEX_DESCRIPTION = "Fact-based answers to the questions we've all been asking and in depth analysis of trending topics";
const INTERNAL = "_internal_use_only_";

// LIST-1: a topic's listing, /<category>/index, there for each category whose address is one segment (/crime/), as
// live's, and for no other. Its list is a query on the published pages of the topic, narrowed by a tag in the address
// (?filter=), twenty to a page.
export const topicListing = codePage("topic-listing", {
  label: "Topic listing",
  address: "/:category/index",
  fields: ({ category }) => ({ categoryUrl: `/${category}/` }),
  queries: {
    category: f.query("category", {
      select: { name: true, url: true, description: true, indexPageFilters: true, indexPageFilterSlugs: true },
      where: { url: { page: "categoryUrl" }, name: { ne: INTERNAL } },
      limit: 1,
    }),
    listed: f.queryAny(["article-page", "answer-page", "explanser-page", "basic-page"], {
      select: { title: true, path: true, ...CARD_PICTURE },
      selectByType: { "article-page": { publishedTimestamp: true, description: true, tags: true, ...BANNER_PICTURE }, "basic-page": { description: true, categoryTags: true }, "answer-page": { categoryTags: true, updateStatus: true, ...BANNER_PICTURE }, "explanser-page": { categoryTags: true, updateStatus: true, ...BANNER_PICTURE } },
      where: { $or: [{ "category.url": { page: "categoryUrl" } }, { "secondaryCategory.url": { page: "categoryUrl" } }] },
      byType: {
        // As the live listing asks its search service: articles and the video and landing pages among the basic ones,
        // and an answer only for the country or for no place.
        "article-page": { contentFormat: { in: ["article-page"] }, tags: { hasAny: { url: "filter" } } },
        "answer-page": { categoryTags: { hasAny: { url: "filter" } }, $or: [{ geoLocation: null }, { "geoLocation.slug": "united-states" }] },
        "explanser-page": { categoryTags: { hasAny: { url: "filter" } } },
        "basic-page": { contentFormat: { in: ["video-landing-page", "video-detail-page", "landing-page"] }, categoryTags: { hasAny: { url: "filter" } } },
      },
      orderBy: { $publishedAt: "desc" },
      limit: 20,
      page: { url: "page", more: true },
    }),
  },
  found: "category",
  paths: async (cms) =>
    (await cms.find("category", { select: { name: true, url: true }, limit: 1000 })).flatMap((category) => {
      const one = /^\/([^/?#]+)\/$/.exec(String(category.url ?? ""));
      return one && category.name !== INTERNAL ? [`/${one[1]}/index`] : [];
    }),
  head: ({ queries }) => {
    const category = (queries.category as { items: { name: string; description?: string }[] }).items[0];
    return { title: `US ${category?.name ?? ""} articles`, description: category?.description?.trim() || CATEGORY_INDEX_DESCRIPTION };
  },
});
