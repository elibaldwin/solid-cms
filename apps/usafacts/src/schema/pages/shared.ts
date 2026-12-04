import { f } from "@cms/core";
import { BANNER_PICTURE, CARD_PICTURE } from "../pictures";

/** The page banner's icons, and the words in their file names for each theme color: green takes olive too (INPUT-4). */
export const BANNER_ICONS = "Illustrated Icons/Page Banner";
export const BANNER_COLORS = { GREEN: ["green", "olive"], Green: ["green", "olive"], BRAND_CONTENT: ["black"] };

/**
 * MORE-1: the "Keep exploring" live's route adds under an answer or an explainer whose blocks hold no RelatedPages block.
 * Live ranks the pages by meaning with its search service, and falls back to the newest pages of the page's own type;
 * here they are chosen as REL-1 chooses an article's: this page's category, then its secondary one, newest first. Live's
 * exclusions are kept: the page, an answer's other places, pages hidden from it, glossary and hub pages, and answers for
 * another place. Its kinds of page are live's: answers, explainers, articles and landing pages.
 */
export function keepExploring(source: "answer-page" | "explanser-page") {
  const places = source === "answer-page" ? [{ geoLocation: { page: "geoLocation" } }, { geoLocation: null }, { "geoLocation.slug": "united-states" }] : [{ geoLocation: null }, { "geoLocation.slug": "united-states" }];
  return f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
    select: { title: true, path: true, ...CARD_PICTURE },
    selectByType: {
      "article-page": { publishedTimestamp: true, ...BANNER_PICTURE },
      "answer-page": { updateStatus: true, ...BANNER_PICTURE, geoLocation: { name: true, displayName: true, displayNameAbbreviated: true, alternateNames: true } },
      "explanser-page": { updateStatus: true, ...BANNER_PICTURE },
    },
    where: { id: { ne: { page: "id" } }, $or: [{ isHiddenFromKeepExploring: null }, { isHiddenFromKeepExploring: false }] },
    byType: {
      "answer-page": { $or: places, ...(source === "answer-page" ? { question: { ne: { page: "question" } } } : {}) },
      "article-page": { $or: [{ contentFormat: null }, { contentFormat: { in: ["article-page"] } }] },
      "basic-page": { contentFormat: { in: ["landing-page"] } },
    },
    tiers: [
      { $or: [{ category: { page: "category" } }, { secondaryCategory: { page: "category" } }] },
      { $or: [{ category: { page: "secondaryCategory" } }, { secondaryCategory: { page: "secondaryCategory" } }] },
    ],
    orderBy: { $publishedAt: "desc" },
    limit: 4,
    // FRESH-2, on the owner's word: an hour stale at most, so no page that joins, leaves or changes in it purges others.
    tolerance: "1h",
  });
}
