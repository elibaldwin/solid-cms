import { codePage, f, page } from "@cms/core";
import { componentNames } from "./components";
import { BANNER_PICTURE, CARD_PICTURE } from "./pictures";

/** The page banner's icons, and the words in their file names for each theme color: green takes olive too (INPUT-4). */
const BANNER_ICONS = "Illustrated Icons/Page Banner";
const BANNER_COLORS = { GREEN: ["green", "olive"], Green: ["green", "olive"], BRAND_CONTENT: ["black"] };

/**
 * MORE-1: the "Keep exploring" live's route adds under an answer or an explainer whose blocks hold no RelatedPages block.
 * Live ranks the pages by meaning with its search service, and falls back to the newest pages of the page's own type;
 * here they are chosen as REL-1 chooses an article's: this page's category, then its secondary one, newest first. Live's
 * exclusions are kept: the page, an answer's other places, pages hidden from it, glossary and hub pages, and answers for
 * another place. Its kinds of page are live's: answers, explainers, articles and landing pages.
 */
function keepExploring(source: "answer-page" | "explanser-page") {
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

export const pages = [
  page("answer-page", {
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
  }),
  page("article-page", {
    route: "/articles/*path",
    allow: componentNames,
    fields: {
      contentFormat: f.select(
        [
          "article-page",
          "glossary-page",
          "article-visualization-page",
          "viz-lab-page",
          "analyst-notes-page",
          "brand-content-page",
        ],
        {
          help: "This setting defines how the page is treated across the site, including how it appears in search results.",
          default: "article-page",
        },
      ),
      title: f.text({
        label: "Headline",
        help: "This value will be used as the title for SEO purposes (can be overridden in the SEO metadata section)",
        required: true,
      }),
      description: f.text({
        label: "Summary",
        help: "This value will be used as the description for SEO purposes (can be overridden in the SEO metadata section)",
      }),
      // The plugin's list of audiences, stored by value and shown by name (INPUT-2).
      audience: f.multiSelect(["press-and-media", "tech-and-ai", "gov-partners", "educators"], {
        labels: { "press-and-media": "Press and media", "tech-and-ai": "AI and tech", "gov-partners": "Gov partners", educators: "Educators" },
      }),
      pageBanner: f.object({
        pageBannerIcon: f.image({ folder: BANNER_ICONS, narrow: { field: "pageBannerTheme", words: BANNER_COLORS } }),
        pageBannerTheme: f.select(["Indigo", "Green", "Purple", "Lavender", "Blue", "BRAND_CONTENT"], {
          default: "Indigo",
        }),
      }),
      vizBanner: f.object(
        {
          header: f.object({
            backgroundColor: f.select(["grey", "white"], {
              help: "If a hero viz is added, the background color will be grey",
            }),
            bottomPadding: f.object({ mobile: f.text(), desktopAndTablet: f.text({ label: "Desktop and Tablet" }) }, {
              help: "Adjust the distance between the title text and the bottom divider to refine the page.",
            }),
            bottomDivider: f.object({
              showOnMobileTablet: f.boolean({
                label: "Show on Mobile and Tablet",
                help: "Most times this should be on to separate the viz from ‘copy link’ button on these breakpoints",
              }),
              showOnDesktop: f.boolean({
                help: "Always hide when there is no hero viz. An aesthetic decision when there is a hero viz.",
              }),
              desktopWidth: f.select(["8 columns", "12 columns"], {
                help: "Match the width of the hero viz, or make an aesthetic decision. Never make narrower than the hero viz.",
                default: "12 columns",
              }),
            }),
          }),
          heroViz: f.object(
            {
              show: f.boolean({ label: "Show hero viz", help: "Enable a viz to be visible above the fold" }),
              flourishId: f.number({ label: "Flourish ID" }),
              fitEightColumnsWide: f.boolean({ help: "Recommended for tall and narrow viz", default: true }),
              title: f.text(),
              subtitle: f.text(),
              footnote: f.text(),
              sources: f.array(
                f.object({
                  agencyName: f.text({ required: true }),
                  sourceName: f.text({ required: true }),
                  sourceExplanation: f.text(),
                  datasetName: f.text(),
                  url: f.text(),
                  urlDisplayText: f.text(),
                  dateOfRetrieval: f.text(),
                }),
              ),
              insetPadding: f.boolean(),
              skeletonHeight: f.object(
                {
                  mobile: f.text({ default: "400px" }),
                  tablet: f.text({ default: "400px" }),
                  desktop: f.text({ default: "575px" }),
                },
                { label: "Chart Skeleton Height", help: "Usually this is the same height as the flourish chart." },
              ),
            },
            { label: "Hero Viz" },
          ),
        },
        {
          label: "Viz Lab Components",
          help: "Customize viz lab components, as available to the viz-lab-page content format.",
          showIf: { field: "contentFormat", equals: "viz-lab-page" },
        },
      ),
      byline: f.richText({
        headings: [1, 2, 3, 4, 5, 6],
        colors: "palette",
        highlights: "highlight",
        sizes: "text",
        tables: true,
        indent: true,
        showIf: { field: "contentFormat", in: ["analyst-notes-page", "viz-lab-page"] },
      }),
      author: f.ref("authors-list", { select: { name: true, surname: true } }),
      image: f.image({
        label: "Share Image",
        help: "Image to be used for related articles and SEO purposes",
        required: true,
      }),
      articleCardImage: f.image(),
      // LD-4: with its time, as Builder keeps it and live's structured data writes it.
      publishedTimestamp: f.datetime({
        label: "Published date",
        help: "Published date to be displayed for this article",
        required: true,
      }),
      updatedTimestamp: f.datetime({
        label: "Updated date",
        help: "Updated date to be displayed for this article instead of the published date",
        required: true,
      }),
      searchable: f.boolean({ default: true }),
      sources: f.array(
        f.object({
          agencyName: f.text({ required: true }),
          agencyLogo: f.image(),
          sourceName: f.text(),
          datasetName: f.text(),
          url: f.text(),
          openUrlInSameTab: f.boolean({ default: false }),
        }),
      ),
      relatedArticlesLimit: f.number({ default: 3 }),
      category: f.ref("category", { select: { name: true, url: true }, label: "Primary category", required: true }),
      secondaryCategory: f.ref("category", { select: { name: true, url: true } }),
      tertiaryCategory: f.ref("category", { select: { name: true, url: true } }),
      // The tags of the page's three categories, stored as slugs as the plugin stored them (INPUT-1).
      tags: f.multiSelectFrom({ refs: ["category", "secondaryCategory", "tertiaryCategory"], field: "tags", slug: true }),
      isMigrated: f.boolean({ group: "Hidden in Builder", system: true }),
      isRefreshEnabled: f.boolean({ label: "Enable Brand Refresh", default: true }),
      variant: f.select(["standard", "wide"], {
        help: "Layout variant, standard all the content is within a centered column. Wide, some content is in a rail to the right.",
        default: "standard",
      }),
      isHiddenFromKeepExploring: f.boolean({ help: "Hide from related pages section" }),
    },
    queries: {
      // SHELL-4 and REL-1: "Keep exploring" under an article, as RelatedPages lists them. The live site ranks by meaning.
      related: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
        select: { title: true, path: true, ...CARD_PICTURE },
        selectByType: { "answer-page": { updateStatus: true, ...BANNER_PICTURE }, "explanser-page": { updateStatus: true, ...BANNER_PICTURE }, "article-page": { ...BANNER_PICTURE } },
        where: { id: { ne: { page: "id" } }, $or: [{ isHiddenFromKeepExploring: null }, { isHiddenFromKeepExploring: false }] },
        byType: {
          "answer-page": { $or: [{ geoLocation: null }, { "geoLocation.slug": "united-states" }] },
          "article-page": { $or: [{ contentFormat: null }, { contentFormat: { in: ["article-page", "viz-lab-page", "analyst-notes-page"] } }] },
          "basic-page": { contentFormat: { in: ["landing-page", "newsletter-page", "video-landing-page"] } },
        },
        tiers: [
          { $or: [{ category: { page: "category" } }, { secondaryCategory: { page: "category" } }] },
          { $or: [{ category: { page: "secondaryCategory" } }, { secondaryCategory: { page: "secondaryCategory" } }] },
        ],
        orderBy: { $publishedAt: "desc" },
        limit: 4,
        // FRESH-2: as Keep exploring under an answer, an hour stale at most.
        tolerance: "1h",
      }),
    },
  }),
  page("basic-page", {
    route: "/*path",
    allow: componentNames,
    fields: {
      contentFormat: f.select(
        [
          "basic-page",
          "video-landing-page",
          "newsletter-page",
          "hub-page",
          "visualization-page",
          "landing-page",
          "video-detail-page",
        ],
        {
          help: "Defines the format of the content layout and can be used as a filter for analytics and listings",
          default: "basic-page",
        },
      ),
      title: f.text({ required: true }),
      category: f.ref("category", { select: { name: true }, help: "The primary category for the page." }),
      secondaryCategory: f.ref("category", { select: { name: true } }),
      categoryTags: f.multiSelectFrom({ refs: ["category", "secondaryCategory"], field: "tags", slug: true }, { label: "Tags" }),
      searchable: f.boolean({
        help: "Whether to include this page in site search or not",
        required: true,
        default: true,
      }),
      articleCardImage: f.image(),
      isHiddenFromKeepExploring: f.boolean({ help: "Hide from related pages section" }),
      videoUrl: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      description: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      byline: f.array(f.object({ avatar: f.image(), text: f.text() }), {
        showIf: { field: "contentFormat", equals: "video-detail-page" },
      }),
      episodeNumber: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      currentPage: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      currentPageUrl: f.text({ address: true, showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      jumpLinkText: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      jumpLinkAnchorId: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      breadcrumbPages: f.array(f.object({ title: f.text(), url: f.text() }), {
        showIf: { field: "contentFormat", equals: "video-detail-page" },
      }),
      videoThumbnail: f.image(),
    },
  }),
  page("explanser-page", {
    label: "Explainer page",
    route: "/explainers/*path",
    allow: componentNames,
    fields: {
      title: f.text({
        label: "Title/Name",
        help: "Specific title for this explanser page. This will also be the Name of the page on Builder",
        required: true,
      }),
      titleHtml: f.text(),
      // GRID-6: the banner above the page, which its title block held.
      pageBanner: f.object(
        {
          // From the banner icons, narrowed to the theme's color by the file's name as the plugin did (INPUT-3, INPUT-4).
          pageBannerIcon: f.image({ label: "Page Icon", folder: BANNER_ICONS, narrow: { field: "pageBannerTheme", words: BANNER_COLORS } }),
          pageBannerTheme: f.select(["INDIGO", "GREEN", "PURPLE", "LAVENDER", "BLUE", "DARK_MAGENTA", "BRAND_CONTENT"], { label: "Page Color Theme", default: "INDIGO" }),
        },
        { label: "Page banner" },
      ),
      titlePicker: f.select(["agency", "any"], {
        label: "Title picker",
        help: "Agency lists the other agencies the question is answered for. Any lists the question's other explainers.",
      }),
      pickerType: f.text({ label: "What the list is of", help: "As readers see it, such as Visa or Amendments." }),
      articleCardImage: f.image(),
      question: f.ref("question", {
        select: {},
        help: "The canonical Question that this page answers. This will be used to group answer/explanser pages by the question they answer. For instance, answer/explanser pages for each region that answer a question.",
        required: true,
      }),
      readingTime: f.number({ help: "Estimated time needed to read this page, in minutes", default: 5 }),
      category: f.ref("category", { select: { name: true, url: true }, required: true }),
      secondaryCategory: f.ref("category", { select: { name: true, url: true } }),
      categoryTags: f.multiSelectFrom({ refs: ["category", "secondaryCategory"], field: "tags", slug: true }, { label: "Tags" }),
      // REL-1: how often its data is updated, as the page's lists show it ("Updates monthly"), from its update status block.
      updateStatus: f.text({ label: "Update status", help: "Filled from the page's Data update status block when it is imported." }),
      highlightColor: f.ref("theme-color", { select: { name: true }, help: "Accent color for page styling" }),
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
      methodology: f.multiline(),
      hasLlmGeneratedContent: f.boolean(),
      searchable: f.boolean({ default: true }),
      agencyJson: f.json({ group: "Hidden in Builder", system: true }),
      customUpdatedTimestamp: f.date({
        help: "Updated date that will be used to calculate the page relevance in search",
      }),
      isHiddenFromKeepExploring: f.boolean({ help: "Hide this page from related pages sections" }),
      disableInterlinking: f.boolean({ help: "Prevents the interlinking service from adding links to this page" }),
      // LEGACY-3: what an Explanser Card that picks this page shows (live's explanser-card.tsx), as an answer's answerCard.
      explanserCard: f.object(
        { title: f.text(), preHeading: f.text(), sources: f.array(f.text()), chart: f.json(), image: f.text() },
        { label: "Card", help: "What an Explanser Card that picks this page shows.", group: "Card" },
      ),
      // LEGACY-2: how the question's other explainers list this one in their title picker (options.ts).
      pickerJson: f.json({ label: "Picker option", help: "How this explainer is listed in the title picker of the explainers that answer its question: its name and the value it filters by.", group: "Picker" }),
    },
    queries: {
      keepExploring: keepExploring("explanser-page"),
      pickerOptions: f.query("explanser-page", {
        select: { path: true, seoNoindex: true, agencyJson: true, pickerJson: true },
        where: { question: { page: "question" } },
        orderBy: { path: "asc" },
        limit: 500,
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
  }),
  page("guide-page", {
    route: "/guides/*path",
    allow: componentNames,
    fields: {
      title: f.text({
        label: "Title/Name",
        help: "Headline text to be displayed on the page. This will be also the name for this page on Builder",
      }),
      shortTitle: f.text({ help: "Appears in the Answer page breadcrumb" }),
      preTitle: f.text({ help: "Text displayed above the headline", default: "A data-driven guide to" }),
      description: f.multiline({ required: true, default: " " }),
      cardImage: f.image({
        help: "Background image for the header section. This image is also used in the cards for the RelatedGuides and ParentGuides components.",
      }),
      relatedGuides: f.array(
        f.object({
          guide: f.ref("guide-page", {
            select: {
              title: true,
              path: true,
              seoNoindex: true,
              cardImage: true,
              answerBlocks: { $count: { components: ["Answer Card", "GuidePageAnswerSentence"] } },
            },
            help: "Deprecated use url instead ",
          }),
          url: f.text({ address: true, help: "Url of related guide page " }),
        }),
        { help: "Related guide pages to be displayed as links at the bottom of the page" },
      ),
      category: f.ref("category", { select: { name: true, url: true }, help: "The primary category for the page." }),
      secondaryCategory: f.ref("category", {
        select: { name: true, url: true },
        help: "Taxonomical secondary category for this page",
      }),
      categoryTags: f.multiSelectFrom({ refs: ["category", "secondaryCategory"], field: "tags", slug: true }, { label: "Tags" }),
      includeNewsletter: f.boolean({
        help: "Whether to display an Inline Newsletter Collapsed component in the Guide header ",
      }),
      newsletterFields: f.object(
        {
          variant: f.select(["Scaled Guide"]),
          toggleText: f.text({ default: "Subscribe for data-driven insights on this topic" }),
          modalTitle: f.text({ default: "Subscribe to get the data behind the headlines" }),
          modalDescription: f.text({
            default: "We’ll send you emails breaking down recent stories on government spending, including in-depth coverage of the Department of Government Efficiency.",
          }),
          subscribeDisclaimer: f.text({
            default: "You’ll only hear from us when it’s pressing and relevant—never more than a few times a week.",
          }),
          successMessage: f.text({ default: "Thank you! You’re now signed up for government spending email updates." }),
          listId: f.text({ label: "List ID", default: "RQCPX9" }),
          analyticsTag: f.text({ default: "guide_inline" }),
        },
        { showIf: { field: "includeNewsletter", equals: true } },
      ),
      searchable: f.boolean({ default: true }),
      // LEGACY-2: a guide tile takes this color when it sets none (LinkedGuideTile), and the guide is shared with its thumbnail.
      highlightColor: f.ref("theme-color", { select: { name: true }, label: "Highlight color", help: "The color of a guide tile that leads here, when the tile doesn't set one.", group: "Tiles" }),
      thumbnail: f.image({ label: "Thumbnail", help: "Shown where the guide is shared.", group: "Sharing" }),
    },
    queries: {
      // SHELL-5: the guides a related guide's address is looked up in. There are a handful, so all of them are read.
      guides: f.query("guide-page", {
        select: {
          title: true,
          path: true,
          cardImage: true,
          answerBlocks: { $count: { components: ["Answer Card", "GuidePageAnswerSentence"] } },
        },
        where: { id: { ne: { page: "id" } } },
        orderBy: { title: "asc" },
        limit: 100,
      }),
    },
  }),
  page("snapshot-guide-page", {
    route: "/reports/*path",
    allow: componentNames,
    fields: {
      title: f.text({
        label: "Title/Name",
        help: "Specific title for this snapshot guide page. This will also be the Name of the page on Builder",
        required: true,
      }),
      description: f.text({
        label: "Subtitle",
        help: "Short description for this snapshot guide page. It will be placed under the title on the page hero. This will also be the Name of the page on Builder",
        required: true,
      }),
      image: f.image({ help: "Background image to display on the page hero", required: true }),
      mobileImage: f.image({
        help: "Background image to display on the page hero on mobile devices. If not specified, the main image will be used both on desktop and mobile devices",
      }),
      category: f.ref("category", {
        select: { name: true },
        help: "\"Internal Only\" category by default so we can add tags for internal classification. The category won’t be used for any user-facing feature",
      }),
      categoryTags: f.multiSelectFrom({ refs: ["category"], field: "tags", slug: true }),
      searchable: f.boolean({ default: true }),
    },
  }),
  page("tag-index-page", {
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
  }),
];

/** Live's words for a topic listing whose category has no description of its own. */
const CATEGORY_INDEX_DESCRIPTION = "Fact-based answers to the questions we've all been asking and in depth analysis of trending topics";
const INTERNAL = "_internal_use_only_";

// ROUTE-3: the pages the live site builds in its app, with nothing in them to edit, are code (ROUTE-1): no entry, no type.
export const codePages = [
  // SEARCH-1, SEARCH-2: the site's search, /search?query=…. One query over the published answer, article, explainer,
  // basic and guide pages the content marks as searchable, with its words from the address, best matches first, ten as
  // the live site asks for; and the search examples, which give the page with no words its cards.
  codePage("search", {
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
  }),
  // LIST-1: a topic's listing, /<category>/index, there for each category whose address is one segment (/crime/), as
  // live's, and for no other. Its list is a query on the published pages of the topic, narrowed by a tag in the address
  // (?filter=), twenty to a page.
  codePage("topic-listing", {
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
  }),
];
