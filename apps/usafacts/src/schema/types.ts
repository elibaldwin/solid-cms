import { f, fragmentType, type } from "@cms/core";

export const types = [
  fragmentType(),
  type("agency", {
    pyriteId: f.text({
      label: "[DO NOT EDIT] Pyrite ID",
      help: "This is the ID of the item on the Databricks Pyrite schema",
    }),
    name: f.text({ help: "This is the name of the agency", required: true }),
    url: f.text({
      help: "This is the URL of the agency. By clicking this you should be redirected to the agency's official website",
    }),
    image: f.image({ help: "This should be the logo or a representative image of the agency" }),
  }),
  type("answer-card", {
    title: f.text(),
    preHeading: f.text(),
    sources: f.array(f.text()),
    chart: f.json(),
    image: f.text(),
  }),
  type("authors-list", {
    name: f.text(),
    surname: f.text(),
    email: f.text(),
    authorsList: f.json({ group: "Legacy" }),
  }),
  type("banner", {
    url: f.text({ required: true }),
    text: f.text(),
  }),
  type("category", {
    name: f.text({ help: "Canonical name for this category", required: true }),
    url: f.text({ help: "Url for this category", required: true }),
    tags: f.array(f.text()),
    description: f.text({
      help: "Category description that will be displayed for users to better undertsand the description, such as on Article Category Index pages.",
    }),
    image: f.image({
      help: "Image that represents the category. For instance, will be displayed as the Article Category Index page banner.",
    }),
    mobileImage: f.image({
      label: "Image (mobile)",
      help: "Image that represents the category that will be displayed on mobile devices. For instance, this will be the banner on Article Category Index pages on mobile devices.",
    }),
    indexPageFilters: f.array(f.text()),
    indexPageFilterSlugs: f.array(f.text(), { help: "Auto generated do not edit" }),
  }),
  type("dataset", {
    pyriteId: f.text({ label: "Pyrite ID", help: "ID of this item on Databricks Pyrite", required: true }),
    source: f.ref("source", {
      select: { name: true },
      help: "Reference to the Source Model on Builder that provides this dataset",
      required: true,
    }),
    agency: f.ref("agency", {
      select: { name: true },
      help: "Reference to the Agency Model on Builder that provides this dataset",
      required: true,
    }),
    name: f.text({ help: "Display name of the dataset", required: true }),
    lastRetrieved: f.text({
      help: "ISO Date when this dataset has been retrieved, e.g. 2024-05-22T06:49:23.941Z",
      required: true,
    }),
  }),
  type("document", {
    title: f.text({ help: "Title of document", required: true }),
    url: f.text({ help: "Source URL of the document", required: true }),
    description: f.multiline({
      help: "Brief description of document; this text will appear in the user-facing search results",
    }),
    category: f.ref("category", { select: { name: true }, help: "Category to assign to document", required: true }),
    date: f.date({
      help: "The date when this document was published or last updated. If unknown, set an approximate value. It will be releveant when searching content by recency",
      required: true,
    }),
  }),
  type("featured-content", {
    title: f.text({ required: true, default: "Featured" }),
    content: f.array(
      f.object({
        url: f.text({
          help: "Content URL, e.g. /answers/how-many-immigrants-are-in-the-us/country/united-states/",
          required: true,
        }),
        model: f.select(["Answer", "Article", "Basic", "Explanser", "Guide", "Snapshot Guide"], {
          label: "Page Model",
          help: "Builder page type for the provided URL. This allows us to correctly display the page data",
          required: true,
        }),
        localized: f.boolean(),
      }),
      {
        help: "Featured items to be displayed. Each should represent a published page on Builder. Only the first 4 items will be displayed",
        required: true,
      },
    ),
    pcmQuestion: f.text(),
  }),
  type("footer", {
    primaryMenuItems: f.object({
      menuTitle: f.text(),
      menuItems: f.array(f.object({ title: f.text(), url: f.text() })),
    }),
    secondaryMenuItems: f.object({
      menuTitle: f.text(),
      menuItems: f.array(f.object({ title: f.text(), url: f.text() })),
    }),
    newsletterText: f.text(),
    footerText: f.text(),
    button: f.object({ buttonTitle: f.text(), buttonUrl: f.text() }),
  }),
  type("geo-location", {
    name: f.text({
      help: "The display name of this geographic location on the app. This will also be the name of the item in Builder",
      required: true,
    }),
    displayName: f.text({ help: "Name to display for this GeoLocation when representing it on a page" }),
    displayNameAbbreviated: f.text({ help: "A shorter representational name for this GeoLocation" }),
    displaySubtitle: f.multiline(),
    slug: f.text({ help: "URL representation to use for this GeoLocation (e.g. \"seattle-wa\" for \"Seattle, WA\")" }),
    type: f.text({
      help: "Type of geographical location, e.g. \"state\", \"Metropolitan Statistical Area\" ",
      required: true,
    }),
    typeDisplayName: f.text({ help: "Display name for the location type" }),
    typeSlug: f.text({ help: "URL slug value corresponding to the \"type\" field" }),
    alternateNames: f.array(f.text(), {
      help: "Alternate names or spellings that can be used to find this GeoLocation using search",
    }),
  }),
  type("gold-cpi-table", {
    year: f.text({ label: "Year", required: true }),
    month: f.text({ label: "Month", required: true }),
    cpiValue: f.number({ label: "CPI Value", required: true }),
  }),
  type("header", {
    newsletterText: f.text(),
    primaryMenuItemsMobile: f.object({
      menuTitle: f.text(),
      menuItems: f.array(f.object({ title: f.text(), url: f.text() })),
    }),
    secondaryMenuItemsMobile: f.array(f.object({ title: f.text(), url: f.text() })),
    primaryMenuItemsDesktop: f.array(f.object({ title: f.text(), url: f.text() })),
    secondaryMenuItemsDesktop: f.array(f.object({ title: f.text(), url: f.text() })),
    beta: f.boolean({ group: "Legacy" }),
    newsletterSecondaryText: f.text({ group: "Legacy" }),
  }),
  type("insights-dashboard", {
    blocks: f.blocks(),
    type: f.text({ default: "global" }),
  }),
  type("interactive-video-configuration", {
    videoId: f.text({ label: "YouTube video ID", required: true }),
    desktopVideoId: f.text({
      label: "YouTube video ID (desktop version)",
      help: "The youtube ID of the video that will be shown on tablet/desktop screens. If not provided, the video ID will be used instead ",
    }),
    splashScreen: f.object({
      isCustom: f.boolean({ required: true, default: false }),
      imageUrl: f.text(),
      imageAlt: f.text({ label: "Alt tag for the splash screen image" }),
      playButtonColor: f.color("palette"),
    }),
    source: f.object({
      url: f.text(),
      label: f.text({
        help: "Label to display instead of the \"Transcript & sources\"",
        default: "Transcript & sources",
      }),
    }),
    areAnnotationTriggersEnabled: f.boolean({ default: false }),
    areDismissedAnnotationsRemembered: f.boolean({
      help: "Toggle whether annotations come back when they are dismissed",
    }),
    annotations: f.array(
      f.object({
        triggerText: f.text({ help: "Text to display in the trigger button of the annotation" }),
        dynamicTriggerText: f.text({
          label: "Dynamic Trigger Text",
          help: "Provide text that has a dynamic placeholder, e.g., \"View the data for {value}\". Current limit is one dynamic value and the phrase \"{value}\" must be used",
        }),
        startTime: f.text({
          label: "Time in the video the annotation should display",
          help: "Format is \"hh:mm:ss\"",
          required: true,
        }),
        duration: f.text({ label: "Duration of the annotation", help: "Format is \"hh:mm:ss\"", required: true }),
        content: f.ref("video-annotation", { select: { name: true } }),
        altTitle: f.text({
          label: "Alternative Title (Screen reader)",
          help: "The title that will be provided to screen readers. Should be a descriptive text of the annotation.",
        }),
        altDescription: f.text({
          label: "Alternative Description (Screen readers)",
          help: "The description that will be provided to screen readers. Should be a longer explanation text of the annotation.",
        }),
      }),
    ),
    youtubePlayerOptions: f.json(),
    videoTitle: f.text({ label: "video title used for analytics" }),
    pauseEnabled: f.boolean({
      help: "Pauses video when annotations appear. Resumes playing after pause duration",
      default: true,
    }),
    pauseDuration: f.number({
      help: "Durration to pause video one each annotation in milliseconds. Minimum value is 1000 ms",
      default: 2000,
    }),
    isLightboxHidden: f.boolean({ group: "Legacy" }),
  }),
  type("item-cpi-table", {
    year: f.text({ required: true }),
    month: f.text({ required: true }),
    cpi: f.number(),
    name: f.text({ required: true }),
  }),
  type("newsletter-configuration", {
    name: f.text({ label: "Name" }),
    title: f.text({ label: "Title", required: true }),
    description: f.text({ label: "Description" }),
    confirmationMessage: f.text({ label: "Confirmation Message", default: "educator" }),
    klaviyoIdForThatEmailList: f.text({ label: "Klaviyo ID for that email list" }),
    listOfDefaultTextToCome: f.text({ label: "List of default text to come" }),
    listKey: f.text({ required: true, default: "flagship" }),
    educator: f.text({ group: "Legacy" }),
    flagship: f.text({ group: "Legacy" }),
    policy: f.text({ group: "Legacy" }),
  }),
  type("page-tags", {
    name: f.text({ help: "The name of the tag", required: true }),
    slug: f.text({
      help: "The slugified version of the tag. This is useful when creating tag index pages",
      required: true,
    }),
  }),
  type("question", {
    shortName: f.text({
      label: "Name",
      help: "Short descriptive name for this Question on Builder. This is an internal field, it will not be used by the application as an ID or exposed as content",
      required: true,
    }),
    question: f.text({
      help: "Full question text. This will be the actual content to be displayed as question.",
      required: true,
    }),
    relatedQuestions: f.array(f.object({ item: f.ref("question", { select: { question: true } }) }), {
      help: "Reference to the main answer page for this question. Used on guide pages as the default link to answer a question, for instance.",
    }),
    defaultAnswerPage: f.ref("answer-page", {
      select: { title: true, path: true },
      help: "A question that is answered by one or more answer pages. This is commonly used to group answers.",
    }),
    category: f.ref("category", {
      select: { name: true },
      help: "Primary category for this question, and all children answer pages",
      required: true,
    }),
    secondaryCategory: f.ref("category", {
      select: { name: true },
      help: "Taxonomical secondary category for this question and all children answer pages",
    }),
  }),
  type("search-examples", {
    searchTerms: f.array(f.object({ searchTerm: f.text() })),
  }),
  type("search-experience-contact", {}),
  type("seo-metadata", {
    title: f.text({
      label: "Custom Title Tag (appears in the browser tab)",
      help: "The <title> tag for this page. This will override any title set automatically for this page type.",
    }),
    description: f.multiline({ label: "Meta Description" }),
    image: f.image({
      label: "Share Image",
      help: "The image to be used for search engine listing previews, social media share previews, and more.",
    }),
    openGraph: f.object(
      {
        title: f.text({
          help: "Open graph title, for use facebook share previews and elsewhere. If left blank, this defaults to using the value from the top-level \"title\" field",
        }),
        description: f.multiline(),
        image: f.image(),
      },
      {
        help: "Open Graph metadata, which is the standard started by Facebook to specify data used in social media share previews",
        group: "Hidden in Builder",
      },
    ),
    twitter: f.object(
      {
        title: f.text({
          help: "Title for display in Twitter share previews. If left blank, this will default to the value from the top-level \"title\" field.",
        }),
        card: f.text({ default: "summary_large_image" }),
        description: f.multiline(),
        image: f.image({
          help: "Image for display in Twitter share previews. If left blank, this will default to the image from the top-level \"image\" field.",
        }),
      },
      {
        help: "Twitter's tag format for social media previews. These provide the ability to specify different title/image/description values specific to Twitter link previews.",
        group: "Hidden in Builder",
      },
    ),
    ldSchema: f.array(f.object({ ldSchemaItem: f.json() }), { help: "List of LD Schema items to apply to page" }),
    canonicalUrl: f.text({ help: "Override the default canonical URL slug with this value" }),
  }),
  type("source", {
    pyriteId: f.text({ label: "Pyrite ID", help: "ID of this item on the Databricks Pyrite schema" }),
    agency: f.ref("agency", {
      select: { name: true },
      help: "Builder Reference to the agency that provides this source",
      required: true,
    }),
    name: f.text({ help: "Name of the source", required: true }),
    url: f.text({ help: "URL to the website where this source is provided" }),
    explanation: f.multiline({ help: "Explanation to be displayed on why this source is relevant" }),
  }),
  type("theme-color", {
    name: f.text({ help: "Canonical name for this theme color", required: true }),
    "20": f.color("palette"),
    "50": f.color("palette"),
    "100": f.color("palette"),
    "200": f.color("palette"),
    "300": f.color("palette"),
    "400": f.color("palette"),
    "500": f.color("palette"),
    "600": f.color("palette"),
    "700": f.color("palette"),
    "800": f.color("palette"),
    "900": f.color("palette"),
    "1000": f.color("palette"),
  }),
  type("video-annotation", {
    blocks: f.blocks({ required: true }),
    name: f.text({ help: "Identifying name of the annotation" }),
    inputs: f.json({ group: "Legacy" }),
    state: f.json({ group: "Legacy" }),
  }),
];
