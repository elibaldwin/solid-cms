import { f, page } from "@cms/core";
import { componentNames } from "./components";

export const pages = [
  page("answer-page", {
    route: "/answers/*path",
    allow: componentNames,
    fields: {
      title: f.text({
        label: "Title/Name",
        help: "Specific title for this answer page. This will also be the Name of the page on Builder",
        required: true,
      }),
      titleHtml: f.text({ group: "Hidden in Builder" }),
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
      categoryTags: f.array(f.text(), { label: "Tags" }),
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
      indexable: f.boolean({
        help: "Set to make this page indexable by search engines",
        required: true,
        default: true,
      }),
      searchable: f.boolean({ default: true }),
      methodology: f.multiline(),
      hasLlmGeneratedContent: f.boolean(),
      template: f.ref("scale-content-template", {
        select: { path: true },
        help: "The Scale Content Template that was used to create an answer page, if any. When empty, it means that this Answer Page has not been scaled from any template, but created manually. ",
        group: "Hidden in Builder",
      }),
      seoMetadata: f.object(
        {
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
        },
        { label: "SEO Metadata Fields", help: "Use these fields to override any SEO Metadata values." },
      ),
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
      state: f.json({ group: "Legacy" }),
      url: f.text({ group: "Legacy" }),
    },
    queries: {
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
          indexable: true,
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
      audience: f.array(f.text()),
      pageBanner: f.object({
        pageBannerIcon: f.image(),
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
      publishedTimestamp: f.date({
        label: "Published date",
        help: "Published date to be displayed for this article",
        required: true,
      }),
      updatedTimestamp: f.date({
        label: "Updated date",
        help: "Updated date to be displayed for this article instead of the published date",
        required: true,
      }),
      indexable: f.boolean({
        help: "Set to make this page indexable by search engines",
        required: true,
        default: true,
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
      tags: f.array(f.text()),
      seoMetadata: f.object(
        {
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
        },
        { label: "Custom SEO options", required: true },
      ),
      isMigrated: f.boolean({ group: "Hidden in Builder" }),
      isRefreshEnabled: f.boolean({ label: "Enable Brand Refresh", default: true }),
      variant: f.text({
        help: "Layout variant, standard all the content is within a centered column. Wide, some content is in a rail to the right.",
        default: "standard",
      }),
      isHiddenFromKeepExploring: f.boolean({ help: "Hide from related pages section" }),
      state: f.json({ group: "Legacy" }),
      themeId: f.boolean({ group: "Legacy" }),
      url: f.text({ group: "Legacy" }),
    },
    queries: {
      // SHELL-4 and REL-1: "Keep exploring" under an article, as RelatedPages lists them. The live site ranks by meaning.
      related: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
        select: { title: true, path: true, articleCardImage: true },
        selectByType: { "answer-page": { updateStatus: true }, "explanser-page": { updateStatus: true } },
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
      categoryTags: f.array(f.text(), { label: "Tags" }),
      indexable: f.boolean({
        help: "Set to make this page indexable by search engines",
        required: true,
        default: true,
      }),
      searchable: f.boolean({
        help: "Whether to include this page in site search or not",
        required: true,
        default: true,
      }),
      shareImage: f.image({
        help: "Image to show as a thumbnail on social media platforms when sharing this page",
        group: "Hidden in Builder",
      }),
      shareDescription: f.multiline({
        help: "This text will be displayed as a preview when sharing this page on social media platforms.",
        group: "Hidden in Builder",
      }),
      seoMetadata: f.object(
        {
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
        },
        { label: "Optional SEO Metadata Fields", help: "Specify SEO metadata values for this page" },
      ),
      articleCardImage: f.image(),
      isHiddenFromKeepExploring: f.boolean({ help: "Hide from related pages section" }),
      videoUrl: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      description: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      byline: f.array(f.object({ avatar: f.image(), text: f.text() }), {
        showIf: { field: "contentFormat", equals: "video-detail-page" },
      }),
      episodeNumber: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      currentPage: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      currentPageUrl: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      jumpLinkText: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      jumpLinkAnchorId: f.text({ showIf: { field: "contentFormat", equals: "video-detail-page" } }),
      breadcrumbPages: f.array(f.object({ title: f.text(), url: f.text() }), {
        showIf: { field: "contentFormat", equals: "video-detail-page" },
      }),
      videoThumbnail: f.image(),
      inputs: f.json({ group: "Legacy" }),
      state: f.json({ group: "Legacy" }),
      tags: f.json({ group: "Legacy" }),
      themeId: f.boolean({ group: "Legacy" }),
      url: f.text({ group: "Legacy" }),
    },
  }),
  page("explanser-page", {
    route: "/explainers/*path",
    allow: componentNames,
    fields: {
      title: f.text({
        label: "Title/Name",
        help: "Specific title for this explanser page. This will also be the Name of the page on Builder",
        required: true,
      }),
      titleHtml: f.text(),
      articleCardImage: f.image(),
      question: f.ref("question", {
        select: {},
        help: "The canonical Question that this page answers. This will be used to group answer/explanser pages by the question they answer. For instance, answer/explanser pages for each region that answer a question.",
        required: true,
      }),
      readingTime: f.number({ help: "Estimated time needed to read this page, in minutes", default: 5 }),
      category: f.ref("category", { select: { name: true, url: true }, required: true }),
      secondaryCategory: f.ref("category", { select: { name: true, url: true } }),
      categoryTags: f.array(f.text(), { label: "Tags" }),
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
      template: f.ref("scale-content-template", {
        select: { path: true },
        help: "The Scale Content Template that was used to create an answer page, if any. When empty, it means that this Explanser Page has not been scaled from any template, but created manually. ",
      }),
      indexable: f.boolean({
        help: "Set to make this page indexable by search engines",
        required: true,
        default: true,
      }),
      searchable: f.boolean({ default: true }),
      seoMetadata: f.object(
        {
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
        },
        { help: "Use these fields to override any SEO Metadata values." },
      ),
      agencyJson: f.json({ group: "Hidden in Builder" }),
      customUpdatedTimestamp: f.date({
        help: "Updated date that will be used to calculate the page relevance in search",
      }),
      isHiddenFromKeepExploring: f.boolean({ help: "Hide this page from related pages sections" }),
      disableInterlinking: f.boolean({ help: "Prevents the interlinking service from adding links to this page" }),
      pickerJson: f.json({ group: "Legacy" }),
      state: f.json({ group: "Legacy" }),
      url: f.text({ group: "Legacy" }),
    },
    queries: {
      pickerOptions: f.query("explanser-page", {
        select: { path: true, indexable: true, agencyJson: true, pickerJson: true },
        where: { question: { page: "question" } },
        orderBy: { path: "asc" },
        limit: 500,
      }),
      parents: f.query("guide-page", {
        select: {
          title: true,
          shortTitle: true,
          path: true,
          indexable: true,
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
      browserTitle: f.text({
        help: "This value will be displayed in the browser tab, and used as the SEO title of the page. If undefined the title/name will be used",
        group: "Hidden in Builder",
      }),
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
              indexable: true,
              cardImage: true,
              answerBlocks: { $count: { components: ["Answer Card", "GuidePageAnswerSentence"] } },
            },
            help: "Deprecated use url instead ",
          }),
          url: f.text({ help: "Url of related guide page " }),
        }),
        { help: "Related guide pages to be displayed as links at the bottom of the page" },
      ),
      category: f.ref("category", { select: { name: true, url: true }, help: "The primary category for the page." }),
      secondaryCategory: f.ref("category", {
        select: { name: true, url: true },
        help: "Taxonomical secondary category for this page",
      }),
      categoryTags: f.array(f.text(), { label: "Tags" }),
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
      indexable: f.boolean({
        help: "Set to make this page indexable by search engines",
        required: true,
        default: true,
      }),
      searchable: f.boolean({ default: true }),
      seoMetadata: f.object(
        {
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
        },
        { label: "SEO Metadata Fields", help: "Use these fields to override SEO Metadata values for this page." },
      ),
      highlightColor: f.json({ group: "Legacy" }),
      highlightColorRefs: f.refs("theme-color", {
        select: {},
        label: "References in highlightColor",
        group: "Imported references",
      }),
      secondaryThumbnail: f.text({ group: "Legacy" }),
      sections: f.json({ group: "Legacy" }),
      sectionsRefs: f.refs("question", { select: {}, label: "References in sections", group: "Imported references" }),
      showNewLayout: f.boolean({ group: "Legacy" }),
      state: f.json({ group: "Legacy" }),
      themeId: f.boolean({ group: "Legacy" }),
      thumbnail: f.text({ group: "Legacy" }),
      url: f.text({ group: "Legacy" }),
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
  page("page", {
    route: "/*path",
    allow: componentNames,
    fields: {
      title: f.text({ help: "SEO page title" }),
      description: f.multiline({ help: "SEO page description" }),
      state: f.json({ group: "Legacy" }),
      url: f.json({ group: "Legacy" }),
    },
  }),
  page("scale-content-template", {
    route: "/templates/*path",
    allow: componentNames,
    fields: {
      author: f.ref("authors-list", { select: { name: true } }),
      articleCardImage: f.image(),
      configuration: f.json({ required: true }),
      disableInterlinking: f.boolean({ help: "Prevents the interlinking service from adding links to this page" }),
      cssCode: f.text({ group: "Legacy" }),
      inputs: f.json({ group: "Legacy" }),
      searchable: f.boolean({ group: "Legacy" }),
      state: f.json({ group: "Legacy" }),
      themeId: f.boolean({ group: "Legacy" }),
      title: f.text({ group: "Legacy" }),
      url: f.text({ group: "Legacy" }),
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
      categoryTags: f.array(f.text()),
      searchable: f.boolean({ default: true }),
      state: f.json({ group: "Legacy" }),
      subTitle: f.text({ group: "Legacy" }),
      themeId: f.boolean({ group: "Legacy" }),
      url: f.text({ group: "Legacy" }),
    },
  }),
  // SEARCH-1, SEARCH-2: the site's search, /search?query=…. One query over the published answer, article, explainer,
  // basic and guide pages the content marks as searchable, with its words from the address, best matches first, ten as
  // the live site asks for; and the search examples, which give the page with no words its cards. Made by
  // "bun run site-pages".
  page("search-page", {
    label: "Search",
    route: "/*path",
    allow: [],
    fields: {
      title: f.text({ help: "The page's title in search results and the browser's tab" }),
    },
    queries: {
      results: f.queryAny(["answer-page", "article-page", "explanser-page", "basic-page", "guide-page"], {
        select: { title: true, path: true },
        selectByType: {
          "answer-page": { articleCardImage: true, updateStatus: true },
          "explanser-page": { articleCardImage: true, updateStatus: true },
          "article-page": { articleCardImage: true, publishedTimestamp: true, description: true },
          "basic-page": { articleCardImage: true, description: true },
        },
        where: { $or: [{ searchable: true }, { searchable: null }] },
        search: { url: "query", needed: true },
        limit: 10,
      }),
      examples: f.query("search-examples", { select: { searchTerms: true }, orderBy: { id: "asc" }, limit: 20 }),
    },
  }),
  // LIST-1: a topic's listing, /<category>/index, one for each category with an address. The live site builds it in its
  // app from the category entry and a search service; here it is a page that names its category, made for each one by
  // "bun run site-pages", and the category gives what it shows. Its list is a query on the published pages of the topic,
  // narrowed by a tag in the address (?filter=), twenty to a page.
  page("category-index-page", {
    label: "Topic listing",
    // Every page type's route is open-ended (GEN-1); "bun run site-pages" gives each listing its /<category>/index.
    route: "/*path",
    allow: [],
    fields: {
      title: f.text({ help: "The page's title in search results and the browser's tab" }),
      category: f.ref("category", { select: { name: true, url: true, description: true, indexPageFilters: true, indexPageFilterSlugs: true }, required: true }),
    },
    queries: {
      listed: f.queryAny(["article-page", "answer-page", "explanser-page", "basic-page"], {
        select: { title: true, path: true, articleCardImage: true },
        selectByType: { "article-page": { publishedTimestamp: true, description: true, tags: true }, "basic-page": { description: true, categoryTags: true }, "answer-page": { categoryTags: true, updateStatus: true }, "explanser-page": { categoryTags: true, updateStatus: true } },
        where: { $or: [{ category: { page: "category" } }, { secondaryCategory: { page: "category" } }] },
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
  }),
  page("tag-index-page", {
    route: "/tags/*path",
    allow: componentNames,
    fields: {
      description: f.text(),
      category: f.ref("category", { select: { name: true, url: true }, required: true }),
      categoryTag: f.array(f.text(), { label: "Tag", help: "Please choose only 1 category", required: true }),
      indexable: f.boolean({
        help: "Set to make this page indexable by search engines",
        required: true,
        default: true,
      }),
      state: f.json({ group: "Legacy" }),
      themeId: f.boolean({ group: "Legacy" }),
      title: f.text({ group: "Legacy" }),
      url: f.text({ group: "Legacy" }),
    },
    queries: {
      // SHELL-7: the pages tagged with this page's tag, newest first, a page of them at a time.
      tagged: f.queryAny(["article-page", "answer-page", "explanser-page", "basic-page"], {
        select: { title: true, path: true, articleCardImage: true },
        selectByType: { "article-page": { publishedTimestamp: true, description: true }, "basic-page": { description: true }, "answer-page": { updateStatus: true }, "explanser-page": { updateStatus: true } },
        byType: {
          "article-page": { tags: { hasAny: { page: "categoryTag" } } },
          "answer-page": { categoryTags: { hasAny: { page: "categoryTag" } } },
          "explanser-page": { categoryTags: { hasAny: { page: "categoryTag" } } },
          "basic-page": { categoryTags: { hasAny: { page: "categoryTag" } } },
        },
        orderBy: { $publishedAt: "desc" },
        limit: 20,
        page: { url: "page" },
      }),
    },
  }),
];
