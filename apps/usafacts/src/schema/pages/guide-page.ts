import { page, f } from "@cms/core";
import { componentNames } from "../components";

export const guidePage = page("guide-page", {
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
});
