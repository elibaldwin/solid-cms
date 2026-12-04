import { page, f } from "@cms/core";
import { componentNames } from "../components";
import { BANNER_PICTURE, CARD_PICTURE } from "../pictures";
import { BANNER_ICONS, BANNER_COLORS } from "./shared";

export const articlePage = page("article-page", {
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
});
