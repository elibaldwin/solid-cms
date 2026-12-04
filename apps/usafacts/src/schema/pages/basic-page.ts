import { page, f } from "@cms/core";
import { componentNames } from "../components";

export const basicPage = page("basic-page", {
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
});
