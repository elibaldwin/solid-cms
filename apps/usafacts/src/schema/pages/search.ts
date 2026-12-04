import { codePage, f } from "@cms/core";
import { BANNER_PICTURE, CARD_PICTURE } from "../pictures";

// SEARCH-1, SEARCH-2: the site's search, /search?query=…. One query over the published answer, article, explainer,
// basic and guide pages the content marks as searchable, with its words from the address, best matches first, ten as
// the live site asks for; and the search examples, which give the page with no words its cards.
export const search = codePage("search", {
  label: "Search",
  address: "/search",
  queries: {
    results: f.queryAny(["answer-page", "article-page", "explanser-page", "basic-page", "guide-page"], {
      select: { title: true, path: true },
      selectByType: {
        "answer-page": { ...CARD_PICTURE, ...BANNER_PICTURE, updateStatus: true },
        "explanser-page": { ...CARD_PICTURE, ...BANNER_PICTURE, updateStatus: true },
        "article-page": { ...CARD_PICTURE, ...BANNER_PICTURE, publishedTimestamp: true, description: true },
        "basic-page": { ...CARD_PICTURE, description: true },
      },
      where: { $or: [{ searchable: true }, { searchable: null }] },
      search: { url: "query", needed: true },
      limit: 10,
    }),
    examples: f.query("search-examples", { select: { searchTerms: true }, orderBy: { id: "asc" }, limit: 20 }),
  },
  head: () => ({ title: "Search USAFacts" }),
});
