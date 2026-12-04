import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { CARD_PICTURE, BANNER_PICTURE } from "../../../schema/pictures";

export const relatedPages = component(deferred(() => import("./RelatedPages")), {
  name: "RelatedPages",
  label: "Related Pages",
  mode: "static",
  group: "Navigation",
  props: {
    titleText: f.text({ label: "Title", default: "Keep exploring" }),
    count: f.number({ label: "Number of pages", default: 4, min: 1, max: 12 }),
    pageTypes: f.multiSelect(["answer-page", "article-page", "basic-page", "explanser-page"], {
      label: "Page types",
      help: "Which kinds of pages to list.",
      default: ["answer-page", "article-page", "explanser-page", "basic-page"],
    }),
    contentFormats: f.multiSelect(
      [
        "basic-page",
        "video-landing-page",
        "video-detail-page",
        "newsletter-page",
        "hub-page",
        "landing-page",
        "visualization-page",
        "article-page",
        "article-visualization-page",
        "viz-lab-page",
        "analyst-notes-page",
        "brand-content-page",
      ],
      {
        label: "Basic page formats",
        help: "Which basic pages to list. Leave it empty to list them all.",
        initial: [
          "newsletter-page",
          "video-landing-page",
          "hub-page",
          "landing-page",
          "article-page",
          "viz-lab-page",
          "analyst-notes-page",
        ],
      },
    ),
    showSearchBar: f.boolean({
      label: "Show search bar",
      help: "Not shown here: the bar searched with the live site's search service.",
      default: false,
    }),
    // REL-1: pages in this page's category, then its secondary one, newest first. The live site ranks them by meaning.
    pages: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
      select: { title: true, path: true, ...CARD_PICTURE },
      selectByType: {
        "article-page": { publishedTimestamp: true, ...BANNER_PICTURE },
        "answer-page": { updateStatus: true, ...BANNER_PICTURE, geoLocation: { name: true, displayName: true, displayNameAbbreviated: true, alternateNames: true } },
        "explanser-page": { updateStatus: true, ...BANNER_PICTURE },
      },
      where: { id: { ne: { page: "id" } }, $or: [{ isHiddenFromKeepExploring: null }, { isHiddenFromKeepExploring: false }] },
      byType: {
        // An answer page for another place isn't related: only this page's place, the country's, or none.
        "answer-page": { $or: [{ geoLocation: { page: "geoLocation" } }, { geoLocation: null }, { "geoLocation.slug": "united-states" }] },
        "article-page": { $or: [{ contentFormat: null }, { contentFormat: { ne: "glossary-page" } }] },
        "basic-page": { contentFormat: { in: { prop: "contentFormats" } }, $or: [{ contentFormat: null }, { contentFormat: { ne: "hub-page" } }] },
      },
      types: { prop: "pageTypes" },
      tiers: [
        { $or: [{ category: { page: "category" } }, { secondaryCategory: { page: "category" } }] },
        { $or: [{ category: { page: "secondaryCategory" } }, { secondaryCategory: { page: "secondaryCategory" } }] },
      ],
      orderBy: { $publishedAt: "desc" },
      limit: { prop: "count", default: 4, max: 12 },
      // FRESH-2, on the owner's word: an hour stale at most, so no page that joins, leaves or changes in it purges others.
      tolerance: "1h",
    }),
  },
});
