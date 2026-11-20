import { defineImport, type QueryNeed } from "@cms/import-builder";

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

export default defineImport({
  // Keys most entries carry that the schema doesn't declare become fields in a "Legacy" group.
  legacyShare: 0.05,
  // MAP-7: values that stood for references are references. Each is converted from the pointer, the copy of a page's
  // fields, or the path Builder stored.
  fields: {
    "Answer Card.answerPage": { code: 'f.ref("answer-page", { select: { title: true, path: true, answerCard: true, question: {} } })' },
    "Callout.articlePage": { code: 'f.ref("article-page", { select: { title: true, path: true } })' },
    "SpotlightArticle.page": { code: 'f.ref("article-page", { select: { title: true, path: true, description: true } })' },
    ...Object.fromEntries(
      ["InlineNewsletter", "InlineNewsletterCollapsed", "InlineNewsletterHighlight", "BasicInlineNewsletter", "ArticleNewsletterAsk"].map((name) => [
        `${name}.emailList`,
        { code: 'f.object({ listKey: f.text(), reference: f.ref("newsletter-configuration", { select: { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true } }) })' },
      ]),
    ),
  },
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
});
