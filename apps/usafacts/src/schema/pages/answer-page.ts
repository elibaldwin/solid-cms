import { page, f } from "@cms/core";
import { componentNames } from "../components";
import { BANNER_ICONS, BANNER_COLORS, keepExploring } from "./shared";

export const answerPage = page("answer-page", {
  route: "/answers/*path",
  // Named by its title, with its address second: its title as markup is never shown as text (CHOOSE-4).
  summary: { label: "title", detail: "path" },
  allow: componentNames,
  fields: {
    title: f.text({
      label: "Title/Name",
      help: "Specific title for this answer page. This will also be the Name of the page on Builder",
      required: true,
    }),
    titleHtml: f.text({ group: "Hidden in Builder", system: true }),
    // GRID-6: the banner above the page, which its title block held.
    pageBanner: f.object(
      {
        // From the banner icons, narrowed to the theme's color by the file's name as the plugin did (INPUT-3, INPUT-4).
        pageBannerIcon: f.image({ label: "Page Icon", folder: BANNER_ICONS, narrow: { field: "pageBannerTheme", words: BANNER_COLORS } }),
        pageBannerTheme: f.select(["INDIGO", "GREEN", "PURPLE", "LAVENDER", "BLUE", "DARK_MAGENTA", "BRAND_CONTENT"], { label: "Page Color Theme", default: "INDIGO" }),
      },
      { label: "Page banner" },
    ),
    articleCardImage: f.image({ help: "This image is displayed on related pages article cards" }),
    question: f.ref("question", {
      select: { question: true },
      help: "The canonical Question that this page answers. This will be used to group answer pages by the question they answer. For instance, answer pages for each region that answer a question.",
      required: true,
    }),
    readingTime: f.number({ help: "Estimated time needed to read this page, in minutes", default: 5 }),
    category: f.ref("category", {
      select: { name: true, url: true },
      help: "Primary category for this page",
      required: true,
    }),
    secondaryCategory: f.ref("category", {
      select: { name: true, url: true },
      help: "Taxonomical secondary category for this page",
    }),
    categoryTags: f.multiSelectFrom({ refs: ["category", "secondaryCategory"], field: "tags", slug: true }, { label: "Tags" }),
    // REL-1: how often its data is updated, as the page's lists show it ("Updates monthly"), from its update status block.
    updateStatus: f.text({ label: "Update status", help: "Filled from the page's Data update status block when it is imported." }),
    highlightColor: f.ref("theme-color", { select: { name: true }, help: "Accent color for page styling" }),
    geoLocation: f.ref("geo-location", {
      select: {
        name: true,
        displayName: true,
        displayNameAbbreviated: true,
        displaySubtitle: true,
        type: true,
        typeDisplayName: true,
        alternateNames: true,
      },
      help: "Geographical location that applies for this answer page. This is useful to group all answers for a particular location. It also allows the page to know which location should be selected on the GeoPicker",
    }),
    datasets: f.array(
      f.object({
        dataset: f.ref("dataset", {
          select: {
            name: true,
            lastRetrieved: true,
            agency: { name: true, image: true, url: true },
            source: { name: true },
          },
          help: "Reference to a Dataset model that has been used as source for the information displayed on this page",
          required: true,
        }),
      }),
      { help: "List of all the sources from which the data displayed on this page has been extracted. " },
    ),
    searchable: f.boolean({ default: true }),
    methodology: f.multiline(),
    hasLlmGeneratedContent: f.boolean(),
    answerCard: f.object({
      title: f.text(),
      preHeading: f.text(),
      sources: f.array(f.text()),
      chart: f.json(),
      image: f.text(),
    }),
    customUpdatedTimestamp: f.date({
      help: "Updated date that will be used to calculate the page relevance in search",
    }),
    isHiddenFromKeepExploring: f.boolean({ help: "Hide this page from related pages sections" }),
    disableInterlinking: f.boolean({ help: "Prevents the interlinking service from adding links to this page" }),
  },
  queries: {
    keepExploring: keepExploring("answer-page"),
    // PICK-1, PLACES: every place that answers the question (3,733 at most), with what the picker shows and searches and a table's row links show.
    siblings: f.query("answer-page", {
      select: {
        path: true,
        geoLocation: { name: true, displayName: true, displayNameAbbreviated: true, displaySubtitle: true, alternateNames: true, type: true, typeDisplayName: true },
      },
      where: { question: { page: "question" } },
      orderBy: { path: "asc" },
      limit: 10_000,
    }),
    top: f.query("answer-page", {
      select: { path: true, geoLocation: { name: true, displayName: true, type: true } },
      where: {
        question: { page: "question" },
        $or: [
          {
            "geoLocation.type": "Metropolitan Statistical Area",
            "geoLocation.slug": {
              in: [
                "san-francisco-ca",
                "new-york-ny",
                "las-vegas-nv",
                "los-angeles-ca",
                "houston-tx",
                "denver-co",
                "dallas-tx",
                "chicago-il",
                "atlanta-ga",
                "seattle-wa",
              ],
            },
          },
          {
            "geoLocation.type": "County",
            "geoLocation.name": {
              in: [
                "Los Angeles County, CA",
                "Cook County, IL",
                "Harris County, TX",
                "Maricopa County, AZ",
                "San Diego County, CA",
                "Orange County, CA",
                "Miami-Dade County, FL",
                "Dallas County, TX",
                "Kings County, NY",
                "Riverside County, CA",
              ],
            },
          },
        ],
      },
      orderBy: { path: "asc" },
      limit: 20,
    }),
    parents: f.query("guide-page", {
      select: {
        title: true,
        shortTitle: true,
        path: true,
        seoNoindex: true,
        cardImage: true,
        answerBlocks: { $count: { components: ["Answer Card", "GuidePageAnswerSentence"] } },
      },
      where: {
        $references: {
          type: "answer-page",
          components: ["Answer Card", "GuidePageAnswerSentence"],
          where: { question: { page: "question" } },
        },
      },
      orderBy: { title: "asc" },
      limit: 20,
    }),
  },
});
