import { f } from "@cms/core";
import type { ImportConfig, QueryNeed } from "@cms/import-builder";

/**
 * This site's choices for the Builder import, kept by hand: the generated files under src/generated are rewritten by
 * "cms import builder generate", and say so. Fields are keyed "model.field" or "Component.input".
 *
 * The data needs are docs/usafacts-data-needs.md, encoded (NEEDS-1): what each page type and component reads beyond
 * its own values, as projections, page-level queries and query props.
 */

const geo = { name: true, displayName: true, displayNameAbbreviated: true, displaySubtitle: true, type: true, typeDisplayName: true, alternateNames: true } as const;
const dataset = { name: true, lastRetrieved: true, agency: { name: true, image: true, url: true }, source: { name: true } } as const;
const answerBlocks = ["Answer Card", "GuidePageAnswerSentence"];
const color = { name: true, 500: true, 600: true } as const;

// The site's top locations: ten metro areas by slug and ten counties by name (components/geo-picker/geo-picker-v2.fetch.ts).
const TOP_METROS = ["san-francisco-ca", "new-york-ny", "las-vegas-nv", "los-angeles-ca", "houston-tx", "denver-co", "dallas-tx", "chicago-il", "atlanta-ga", "seattle-wa"];
const TOP_COUNTIES = ["Los Angeles County, CA", "Cook County, IL", "Harris County, TX", "Maricopa County, AZ", "San Diego County, CA", "Orange County, CA", "Miami-Dade County, FL", "Dallas County, TX", "Kings County, NY", "Riverside County, CA"];

/** Guides with an answer block for a page of this page's question: a reverse lookup two hops out, with a count of their answer blocks. */
const parents: QueryNeed = {
  target: "guide-page",
  select: { title: true, shortTitle: true, path: true, indexable: true, cardImage: true, answerBlocks: { $count: { components: answerBlocks } } },
  where: { $references: { type: "answer-page", components: answerBlocks, where: { question: { page: "question" } } } },
  orderBy: { title: "asc" },
  limit: 20,
};

/**
 * MAP-7: values that stood for references are references, each converted from the pointer, the copy of a page's fields,
 * or the path Builder stored. Real fields (SAFE-11), which the generated config imports: the data needs below are added
 * to the references in them.
 */
const newsletterList = f.object({
  listKey: f.text(),
  reference: f.ref("newsletter-configuration", { select: { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true } }),
});
export const fields = {
  "Answer Card.answerPage": { field: f.ref("answer-page", { select: { title: true, path: true, answerCard: true, question: {} } }) },
  "Callout.articlePage": { field: f.ref("article-page", { select: { title: true, path: true } }) },
  "SpotlightArticle.page": { field: f.ref("article-page", { select: { title: true, path: true, description: true } }) },
  ...Object.fromEntries(
    ["InlineNewsletter", "InlineNewsletterCollapsed", "InlineNewsletterHighlight", "BasicInlineNewsletter", "ArticleNewsletterAsk"].map((name) => [`${name}.emailList`, { field: newsletterList }]),
  ),
} satisfies ImportConfig["fields"];

export default {
  // Keys most entries carry that the schema doesn't declare become fields in a "Legacy" group.
  legacyShare: 0.05,
  fields,
  needs: {
    pages: {
      "answer-page": {
        select: { question: { question: true }, geoLocation: geo, category: { name: true, url: true }, secondaryCategory: { name: true, url: true }, "datasets.dataset": dataset },
        queries: {
          // Answer pages of the same question: the locations a reader can switch to.
          siblings: { target: "answer-page", select: { path: true, indexable: true, geoLocation: geo }, where: { question: { page: "question" } }, orderBy: { path: "asc" }, limit: 500 },
          // Of those, the top metro areas and counties.
          top: {
            target: "answer-page",
            select: { path: true, geoLocation: { name: true, displayName: true, type: true } },
            where: {
              question: { page: "question" },
              $or: [
                { "geoLocation.type": "Metropolitan Statistical Area", "geoLocation.slug": { in: TOP_METROS } },
                { "geoLocation.type": "County", "geoLocation.name": { in: TOP_COUNTIES } },
              ],
            },
            orderBy: { path: "asc" },
            limit: 20,
          },
          parents,
        },
      },
      "explanser-page": {
        select: { category: { name: true }, secondaryCategory: { name: true }, "datasets.dataset": dataset, question: {} },
        queries: {
          pickerOptions: { target: "explanser-page", select: { path: true, indexable: true, agencyJson: true, pickerJson: true }, where: { question: { page: "question" } }, orderBy: { path: "asc" }, limit: 500 },
          parents,
        },
      },
      "article-page": {
        select: { category: { name: true, url: true }, secondaryCategory: { name: true, url: true }, tertiaryCategory: { name: true, url: true }, author: { name: true, surname: true } },
      },
      "guide-page": {
        select: {
          category: { name: true, url: true },
          secondaryCategory: { name: true },
          "relatedGuides.guide": { title: true, path: true, indexable: true, cardImage: true, answerBlocks: { $count: { components: answerBlocks } } },
        },
      },
      "basic-page": { select: { category: { name: true }, secondaryCategory: { name: true } } },
      "tag-index-page": { select: { category: { name: true, url: true } } },
    },
    components: {
      ...Object.fromEntries(
        ["InlineNewsletter", "InlineNewsletterCollapsed", "InlineNewsletterHighlight", "BasicInlineNewsletter", "ArticleNewsletterAsk"].map((name) => [
          name,
          { select: { "emailList.reference": { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true } } },
        ]),
      ),
      GeoPickerTitle: { pageQueries: { siblings: "siblings", top: "top" } },
      GeoPickerCard: { pageQueries: { siblings: "siblings" } },
      Table: { pageQueries: { siblings: "siblings" } },
      AgencyPickerTitle: { pageQueries: { options: "pickerOptions" } },
      AnyPickerTitle: { pageQueries: { options: "pickerOptions" } },
      AnalyticsVideo: {
        select: {
          videoConfig: {
            videoId: true,
            desktopVideoId: true,
            videoTitle: true,
            pauseEnabled: true,
            pauseDuration: true,
            splashScreen: true,
            source: true,
            areAnnotationTriggersEnabled: true,
            areDismissedAnnotationsRemembered: true,
            youtubePlayerOptions: true,
            annotations: true,
          },
        },
      },
      HighlightQuote: { select: { color } },
      Featurette: { select: { color: { 500: true, 600: true } } },
      LinkedGuideTile: {
        select: {
          guide: { title: true, description: true, path: true, indexable: true, cardImage: true, thumbnail: true, highlightColor: true, answerBlocks: { $count: { components: answerBlocks } } },
          color,
          primaryCategory: { name: true },
          secondaryCategory: { name: true },
        },
      },
      CustomGuideTile: { select: { color, primaryCategory: { name: true }, secondaryCategory: { name: true } } },
      AnswerCarousel: { select: { "answerPages.answerPage": { title: true, path: true, answerCard: true } } },
      RelatedPagesByCategory: {
        select: { category: { name: true, url: true, indexPageFilters: true, indexPageFilterSlugs: true } },
        queries: {
          // The keyword half of what an Azure index serves today: by category on either field, every tag, any audience.
          related: {
            target: "article-page",
            select: { title: true, path: true, publishedTimestamp: true },
            where: { $or: [{ category: { prop: "category" } }, { secondaryCategory: { prop: "category" } }], tags: { hasAll: { prop: "tags" } }, audience: { hasAny: { prop: "audience" } } },
            orderBy: { publishedTimestamp: "desc" },
            limit: 24,
          },
        },
      },
    },
  },
  // OWN-4: the site's previous palette (the live site's style-mappings.ts, read as data), each shade to the new
  // palette one step down: grey 800, #54555b, is grey 700, the "secondary" text color. Blue is indigo now and cyan is
  // blue. A 1000 goes to 900. Orange is the same in both palettes, so its shades are tokens already.
  colorAliases: {
    // grey → grey
    "#f7f7f7": "palette.grey.20", // grey 100
    "#e9e9ea": "palette.grey.100", // grey 200
    "#d1d1d3": "palette.grey.200", // grey 300
    "#b6b6b9": "palette.grey.300", // grey 400
    "#8c8d91": "palette.grey.400", // grey 500
    "#6c6e75": "palette.grey.500", // grey 600
    "#616269": "palette.grey.600", // grey 700
    "#54555b": "palette.grey.700", // grey 800
    "#44464a": "palette.grey.800", // grey 900
    "#303134": "palette.grey.900", // grey 1000
    // red → red
    "#ffeceb": "palette.red.50", // red 100
    "#ffc5bf": "palette.red.100", // red 200
    "#ffaaa3": "palette.red.200", // red 300
    "#ff8c82": "palette.red.300", // red 400
    "#fc6353": "palette.red.400", // red 500
    "#fa3205": "palette.red.500", // red 600
    "#e02d04": "palette.red.600", // red 700
    "#c92904": "palette.red.700", // red 800
    "#a12003": "palette.red.800", // red 900
    "#731602": "palette.red.900", // red 1000
    // magenta → magenta
    "#fce5f2": "palette.magenta.50", // magenta 100
    "#f9cce5": "palette.magenta.100", // magenta 200
    "#f499cb": "palette.magenta.200", // magenta 300
    "#ee66b1": "palette.magenta.300", // magenta 400
    "#e93397": "palette.magenta.400", // magenta 500
    "#e3007d": "palette.magenta.500", // magenta 600
    "#cc0070": "palette.magenta.600", // magenta 700
    "#b60064": "palette.magenta.700", // magenta 800
    "#9f0057": "palette.magenta.800", // magenta 900
    "#72003f": "palette.magenta.900", // magenta 1000
    // purple → purple
    "#f0eaf9": "palette.purple.50", // purple 100
    "#e1d4f3": "palette.purple.100", // purple 200
    "#c3a9e7": "palette.purple.200", // purple 300
    "#a57fdc": "palette.purple.300", // purple 400
    "#8754d0": "palette.purple.400", // purple 500
    "#6929c4": "palette.purple.500", // purple 600
    "#5e25b0": "palette.purple.600", // purple 700
    "#54219d": "palette.purple.700", // purple 800
    "#491d89": "palette.purple.800", // purple 900
    "#3f1976": "palette.purple.900", // purple 1000
    // blue → indigo
    "#e6eef4": "palette.indigo.50", // blue 100
    "#ccdce9": "palette.indigo.100", // blue 200
    "#99b9d4": "palette.indigo.200", // blue 300
    "#6797be": "palette.indigo.300", // blue 400
    "#3474a9": "palette.indigo.400", // blue 500
    "#015193": "palette.indigo.500", // blue 600
    "#014984": "palette.indigo.600", // blue 700
    "#014176": "palette.indigo.700", // blue 800
    "#013967": "palette.indigo.800", // blue 900
    "#013158": "palette.indigo.900", // blue 1000
    // cyan → blue
    "#e5f5fc": "palette.blue.50", // cyan 100
    "#ccebfa": "palette.blue.100", // cyan 200
    "#99d8f4": "palette.blue.200", // cyan 300
    "#66c4ef": "palette.blue.300", // cyan 400
    "#33b1e9": "palette.blue.400", // cyan 500
    "#249edc": "palette.blue.500", // cyan 600
    "#208ec6": "palette.blue.600", // cyan 700
    "#1d7eb0": "palette.blue.700", // cyan 800
    "#196f9a": "palette.blue.800", // cyan 900
    "#165f84": "palette.blue.900", // cyan 1000
    // green → green
    "#e5f4f0": "palette.green.50", // green 100
    "#cce9e2": "palette.green.100", // green 200
    "#99d3c5": "palette.green.200", // green 300
    "#66bca8": "palette.green.300", // green 400
    "#33a68b": "palette.green.400", // green 500
    "#00906e": "palette.green.500", // green 600
    "#008263": "palette.green.600", // green 700
    "#007358": "palette.green.700", // green 800
    "#00654d": "palette.green.800", // green 900
    "#005642": "palette.green.900", // green 1000
    // yellow → yellow
    "#fffef4": "palette.yellow.300", // yellow 100
    "#fffde9": "palette.yellow.300", // yellow 200
    "#fffad3": "palette.yellow.300", // yellow 300
    "#fff8be": "palette.yellow.300", // yellow 400
    "#fff5a8": "palette.yellow.300", // yellow 500
    "#fff392": "palette.yellow.300", // yellow 600
  },
} satisfies ImportConfig;
