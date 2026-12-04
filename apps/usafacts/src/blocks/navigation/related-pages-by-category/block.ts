import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { CARD_PICTURE, BANNER_PICTURE } from "../../../schema/pictures";

export const relatedPagesByCategory = component(deferred(() => import("./RelatedPagesByCategory")), {
  name: "RelatedPagesByCategory",
  label: "Related Pages by Category",
  mode: "static",
  group: "Navigation",
  props: {
    isHeaderHidden: f.boolean({ label: "Hide header", help: "If true, the header will be hidden", default: false }),
    isFilterButtonsHidden: f.boolean({ label: "Hide filter buttons" }),
    isAlphaSort: f.boolean({ label: "Sort alphabetically" }),
    tileType: f.select(["Standard", "ArticleCard", "ArrowCard"]),
    headline: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      label: "Headline",
      help: "The list's heading. Pages are listed by category and tags, newest first.",
    }),
    subheading: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      label: "Subheading",
    }),
    headerSpacing: f.select(["Base S", "Base M", "Base L", "XXS", "XS", "S", "M", "L", "XL", "XXL"], { help: "Spacing between the header and the subheading", default: "XXS" }),
    category: f.ref("category", {
      select: { name: true, url: true, indexPageFilters: true, indexPageFilterSlugs: true },
      label: "Category",
      required: true,
    }),
    audience: f.multiSelect(["press-and-media", "tech-and-ai", "gov-partners", "educators"], {
      label: "Audience",
      help: "Optional. When set, only article pages tagged with the selected audiences are pulled. Leave empty to include every audience.",
      default: [],
    }),
    tags: f.array(f.text()),
    numberOfItems: f.number({ label: "Number of Items", help: "Maximum number of items to fetch", default: 6 }),
    isMobileCarousel: f.boolean({ label: "Use mobile carousel", default: false }),
    pageTypes: f.multiSelect(["answer-page", "article-page", "basic-page", "explanser-page"], {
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
        label: "Basic Page Content Formats",
        help: "If no content formats are selected, all basic page content formats will be pulled",
        default: [
          "newsletter-page",
          "video-landing-page",
          "hub-page",
          "landing-page",
          "article-page",
          "viz-lab-page",
          "analyst-notes-page",
          "brand-content-page",
        ],
      },
    ),
    otherCategories: f.array(f.object({ categoryData: f.ref("category", { select: { name: true, url: true, indexPageFilters: true, indexPageFilterSlugs: true }, label: "Category" }) }), {
      label: "Other Categories",
      help: "When filled, the related pages will be filtered by these categories in addition to the category selected above.",
    }),
    seeAllButton: f.object(
      {
        isButtonHidden: f.boolean({ label: "Hide button", default: false }),
        text: f.text({ label: "Text" }),
        url: f.text({ address: true, label: "URL", help: "It defaults to the category index page but can be overridden." }),
      },
      { label: "See All Button" },
    ),
    // REL-2: pages of the chosen types in the category, newest first. A content format filters only the type it
    // belongs to, and a type none of the chosen formats belong to isn't filtered by them, as on the live site.
    pages: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
      // Each page's categories, by id, for the buttons that narrow the list to one of the block's categories.
      select: { title: true, path: true, ...CARD_PICTURE, category: { name: true }, secondaryCategory: { name: true } },
      selectByType: {
        "answer-page": { categoryTags: true, updateStatus: true, ...BANNER_PICTURE, geoLocation: { name: true, displayName: true, displayNameAbbreviated: true, alternateNames: true } },
        "explanser-page": { categoryTags: true, updateStatus: true, ...BANNER_PICTURE },
        "article-page": { tags: true, contentFormat: true, publishedTimestamp: true, description: true, ...BANNER_PICTURE },
        "basic-page": { categoryTags: true, contentFormat: true, description: true },
      },
      // In the category or any of the other categories, as its category or its secondary one, as live's.
      where: {
        $or: [
          { category: { prop: "category" } },
          { secondaryCategory: { prop: "category" } },
          { category: { in: { prop: "otherCategories", key: "categoryData" } } },
          { secondaryCategory: { in: { prop: "otherCategories", key: "categoryData" } } },
        ],
      },
      byType: {
        // An answer page for one place isn't listed: the country's, or one with no place, as on the live site.
        "answer-page": { categoryTags: { hasAll: { prop: "tags" } }, $or: [{ geoLocation: null }, { "geoLocation.slug": "united-states" }] },
        "explanser-page": { categoryTags: { hasAll: { prop: "tags" } } },
        "article-page": {
          contentFormat: { in: { prop: "contentFormats", only: ["article-page", "glossary-page", "article-visualization-page", "viz-lab-page", "analyst-notes-page", "brand-content-page"] } },
          tags: { hasAll: { prop: "tags" } },
          audience: { hasAny: { prop: "audience" } },
        },
        "basic-page": {
          contentFormat: { in: { prop: "contentFormats", only: ["basic-page", "video-landing-page", "newsletter-page", "hub-page", "visualization-page", "landing-page", "video-detail-page"] } },
          categoryTags: { hasAll: { prop: "tags" } },
        },
      },
      types: { prop: "pageTypes" },
      orderBy: { $publishedAt: "desc" },
      limit: { prop: "numberOfItems", default: 6, max: 24 },
    }),
  },
});
