import { page, f } from "@cms/core";
import { componentNames } from "../components";
import { BANNER_PICTURE, CARD_PICTURE } from "../pictures";

export const tagIndexPage = page("tag-index-page", {
  route: "/tags/*path",
  allow: componentNames,
  fields: {
    description: f.text(),
    category: f.ref("category", { select: { name: true, url: true }, required: true }),
    categoryTag: f.array(f.text(), { label: "Tag", help: "Please choose only 1 category", required: true }),
    // LEGACY-2: the page's title, which its head reads before its tag's.
    title: f.text({ label: "Title", help: "The page's title in search results and where it is shared." }),
  },
  queries: {
    // SHELL-7: the pages tagged with this page's tag, newest first, a page of them at a time.
    tagged: f.queryAny(["article-page", "answer-page", "explanser-page", "basic-page"], {
      select: { title: true, path: true, ...CARD_PICTURE },
      selectByType: { "article-page": { publishedTimestamp: true, description: true, ...BANNER_PICTURE }, "basic-page": { description: true }, "answer-page": { updateStatus: true, ...BANNER_PICTURE }, "explanser-page": { updateStatus: true, ...BANNER_PICTURE } },
      byType: {
        "article-page": { tags: { hasAny: { page: "categoryTag" } } },
        "answer-page": { categoryTags: { hasAny: { page: "categoryTag" } } },
        "explanser-page": { categoryTags: { hasAny: { page: "categoryTag" } } },
        "basic-page": { categoryTags: { hasAny: { page: "categoryTag" } } },
      },
      orderBy: { $publishedAt: "desc" },
      limit: 20,
      page: { url: "page", more: true },
    }),
  },
});
