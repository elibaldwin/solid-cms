import { page, f } from "@cms/core";
import { componentNames } from "../components";
import { BANNER_ICONS, BANNER_COLORS, keepExploring } from "./shared";

export const explanserPage = page("explanser-page", {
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
});
