import type { Fill, Fold, ImportConfig } from "@cms/import-builder";
import { keptLength } from "./scripts/import/video-length";
import { legal, paragraphsOf, social } from "./src/site";

type Menu = { menuTitle?: string; menuItems?: unknown[] } | undefined;

// SEO-3, SEO-4: the SEO metadata object, and the fields that say the same, into the SEO plugin's fields. The SEO
// value wins where both are set; the report lists each page whose two differ.
const seoFold = (more: { title?: string[]; description?: string[]; image?: string[] } = {}) => ({
  fields: {
    seoTitle: { from: ["seoMetadata.title", ...(more.title ?? [])] },
    seoDescription: { from: ["seoMetadata.description", ...(more.description ?? [])] },
    seoImage: { from: ["seoMetadata.image", ...(more.image ?? [])] },
    seoCanonical: { from: ["seoMetadata.canonicalUrl"] },
    seoJsonLd: { from: ["seoMetadata.ldSchema"], each: "ldSchemaItem" },
    seoNoindex: { from: ["indexable"], not: true },
  } satisfies Record<string, Fold>,
  // No field keeps them: counted in the report where filled (none in the export of 2026-11-20).
  counted: ["seoMetadata.openGraph.title", "seoMetadata.openGraph.description", "seoMetadata.openGraph.image", "seoMetadata.twitter.title", "seoMetadata.twitter.description", "seoMetadata.twitter.image"],
});

// DUR-1: a video's length where the block stores none, as YouTube gave it (scripts/import/video-lengths.ts keeps the answers).
const fillLength = (video: string, length: string): Fill => (values) => {
  const stored = values[length];
  if (typeof stored === "string" && stored.trim() !== "") return undefined;
  const text = keptLength(values[video]);
  return text ? { props: { ...values, [length]: text }, filled: [length] } : undefined;
};

// SPOT-3: an answer page has no description of its own, so a spotlight of one draws the copy Builder kept with the
// reference, as live's card does. An article's is read through the reference.
export const fillSpotlight: Fill = (values, options) => {
  if (typeof values.description === "string" && values.description.trim() !== "") return undefined;
  const page = options.page as { model?: unknown; value?: { data?: { description?: unknown } } } | undefined;
  const copy = page?.model === "answer-page" ? page.value?.data?.description : undefined;
  return typeof copy === "string" && copy.trim() !== "" ? { props: { ...values, description: copy.trim() }, filled: ["description"] } : undefined;
};

// The load's own settings: the schema is kept by hand (src/schema), so only what the load reads is here.
/** A component offered as Builder offers it, which no page uses yet. */
const NONE_YET = "offered as in Builder; no page uses one yet";

export default {
  // LINK-3: the site's hosts, and Builder's preview hosts, whose links an editor left by mistake.
  site: { hosts: ["usafacts.org", "www.usafacts.org"], previewHosts: ["builder.usafacts.org", "builder.qa.usafacts.org"], redirects: "redirects.csv" },
  // SEO-1, UMODEL-1: models that are only a group of fields, kept as an object on the page types (live's
  // PageCardDataSchema, "formerly AnswerCardDataSchema", is the answer page's answerCard).
  fieldGroups: ["seo-metadata", "answer-card"],
  // UMODEL-2: models with no entries that nothing here draws. An export that holds an entry of one stops the import.
  leaveOut: {
    banner: "live's sticky banner (sticky-banner.tsx); none is published and this site doesn't draw one",
    "search-experience-contact": "the partner contact box on live's search page; its model has no fields, so live shows its built-in text",
    "page-tags": "nothing in live's source or its Builder plugin reads it; a page's tags come from its category",
    "insights-dashboard": "nothing in live's source or its Builder plugin names it",
  },
  // UMODEL-6: the scale process's templates, out of scope: discarded, and every reference to one dropped.
  discard: {
    "scale-content-template": "the scale process's templates, which only its own editor preview drew; the owner discards them for now",
    // AUDIT-4: Builder's own default model; its one entry (a test page holding the only Counter block) isn't the site's.
    page: "Builder's default page model, which the site doesn't route to; its one entry is a test page",
  },
  // UMODEL-4: the header and footer models fill the layout's regions, as their one entry each has them (SHELL-1).
  regions: {
    header: {
      model: "header",
      props: (header) => {
        const mobile = header.primaryMenuItemsMobile as Menu;
        return {
          topics: header.primaryMenuItemsDesktop ?? [],
          more: header.secondaryMenuItemsDesktop ?? [],
          newsletterText: header.newsletterText,
          newsletterSecondaryText: typeof header.newsletterSecondaryText === "string" ? paragraphsOf(header.newsletterSecondaryText) : undefined,
          mobileTopicsTitle: mobile?.menuTitle ?? "Topics",
          mobileTopics: mobile?.menuItems ?? [],
          mobileMore: header.secondaryMenuItemsMobile ?? [],
        };
      },
    },
    footer: {
      model: "footer",
      props: (footer) => {
        const button = footer.button as { buttonTitle?: string; buttonUrl?: string } | undefined;
        const browse = footer.primaryMenuItems as Menu;
        const more = footer.secondaryMenuItems as Menu;
        return {
          statement: footer.footerText,
          button: { title: button?.buttonTitle, url: button?.buttonUrl },
          newsletterText: footer.newsletterText,
          browseTitle: browse?.menuTitle ?? "Browse",
          browse: browse?.menuItems ?? [],
          moreTitle: more?.menuTitle ?? "More",
          more: more?.menuItems ?? [],
          social,
          legal,
        };
      },
    },
  },
  fold: {
    "answer-page": seoFold(),
    // THUMB-3: an article's Builder image is its share image where its SEO metadata names none.
    "article-page": seoFold({ image: ["image"] }),
    "basic-page": seoFold({ description: ["shareDescription"], image: ["shareImage"] }),
    "explanser-page": seoFold(),
    "guide-page": seoFold({ title: ["browserTitle"] }),
    "tag-index-page": seoFold(),
  },
  // IMP-7: a metro area the export holds twice (two delineations, one slug) is one place: the one most answers use
  // is kept, with the other's names to be found by, and the other's answers point at it.
  merge: {
    "geo-location": {
      key: (geo) => (typeof geo.slug === "string" && geo.slug.trim() !== "" ? `${String(geo.type)} ${geo.slug.trim()}` : undefined),
      alternate: "alternateNames",
      names: (geo) => [geo.name, geo.displayName, geo.displayNameAbbreviated, ...(Array.isArray(geo.alternateNames) ? geo.alternateNames : [])],
    },
  },
  // IMP-8: the third copy of the metro areas, with no slug, which nothing refers to (the owner: "they can be dropped").
  dropUnreferenced: { "geo-location": (geo) => geo.type === "Metropolitan Statistical Area" && (typeof geo.slug !== "string" || geo.slug.trim() === "") },
  // Issue 58: live no longer registers it, so Builder draws the blocks inside whatever its flags say.
  unwrap: { BrandRefreshWrapper: "live no longer registers the wrapper, so it draws the blocks inside whatever the wrapper's flags say" },
  fill: {
    FeaturedVideo: fillLength("youtubeUrlOrId", "duration"),
    VideoBanner: fillLength("videoUrl", "videoDuration"),
    SpotlightArticle: fillSpotlight,
  },
  // REL-1: an answer's or explainer's update status, which its lists show ("Updates monthly"), lives in a block.
  fromBlocks: {
    // GRID-6: the title block's banner and picker are the page's fields, and the block is left out.
    "answer-page": { updateStatus: { component: "DataUpdateStatus", prop: "dataUpdateStatusKey" }, pageBanner: { component: "GeoPickerTitle", prop: "pageBanner", lift: true } },
    "explanser-page": {
      updateStatus: { component: "DataUpdateStatus", prop: "dataUpdateStatusKey" },
      pageBanner: { component: ["AgencyPickerTitle", "AnyPickerTitle"], prop: "pageBanner", lift: true },
      titlePicker: { component: ["AgencyPickerTitle", "AnyPickerTitle"], prop: "$component", values: { AgencyPickerTitle: "agency", AnyPickerTitle: "any" }, lift: true },
      pickerType: { component: "AnyPickerTitle", prop: "pickerType", lift: true },
    },
  },
  // AUDIT-2: what the audit finds that is so on purpose, each with its reason. The closing report counts the rest.
  // Live's own script renames the analyst notes' old format (scripts/migrate-analyst-notes-content-format.script.ts).
  renamedValues: { "ask-an-analyst-page": "analyst-notes-page" },
  accept: {
    // Inputs this schema keeps in another kind, on purpose.
    "input:Columns.columns": "Builder's columns are the Columns block's own: here a count, with each column's blocks in a slot",
    "input:FlourishLive.remoteJsonUrl": "the address of a chart's options, kept as a link the server reads (CHART-8)",
    "input:LinkedGuideTile.guideUrl": "the guide's address, kept as a reference to the guide so its title and color follow it (SHELL-5)",
    "input:answer-page.answerCard": "Builder's model picker holds the card's data; here it is the card's own fields",
    // Choices beyond Builder's, which the content or live's code uses.
    "choices:BasicCard.numberColor": "Magenta 500 is stored on 7 of its 18 blocks, and live draws it (AUDIT-3)",
    "choices:*.contentFormats": "visualization-page and article-visualization-page are content formats of basic and article pages, stored on 61 blocks; Builder's input no longer lists them (AUDIT-3)",
    "refused:source": "two sources in Builder have no agency, which a source requires; refused before M56 too",
    "refused:dataset": "four datasets cite those two sources; refused before M56 too",
    "offer:fragment:-ScaleContent*": "they draw a scale template's data, and the scale templates are discarded",
    "choices:ContactForm.background": "live's contact form has a magenta background (contact-form.constants.ts) that Builder's input doesn't list",
    "choices:ContactFormArticle.background": "live's contact form has a magenta background (contact-form.constants.ts) that Builder's input doesn't list",
    // LEGACY-1, LEGACY-3: undeclared keys, dropped where live's code doesn't read them.
    "undeclared:*.state": "Builder's own state of a page or a block; nothing in live's code reads it (LEGACY-3)",
    "undeclared:*.url": "the page's address in Builder, which is its path: the import reads the path from it (LEGACY-3)",
    "undeclared:*.themeId": "nothing in live's code reads it (no file names it): dropped (LEGACY-3)",
    "undeclared:*.inputs": "Builder's own inputs of a page made from a template; nothing in live's code reads them (LEGACY-3)",
    "undeclared:*.cssCode": "Builder's own page setting, which Builder's renderer applies itself; listed for the owner",
    "undeclared:*.jsCode": "Builder's own page setting: code, which this site never runs (QUIET-2)",
    "undeclared:*.tsCode": "Builder's own page setting: code, which this site never runs (QUIET-2)",
    "undeclared:*.httpRequests": "Builder's own page setting: data requests, which this site never makes (QUIET-2)",
    "undeclared:*.customFonts": "Builder's own page setting; the site's fonts are its own (.data/fonts)",
    "undeclared:authors-list.authorsList": "nothing in live's code reads it (no file names it): dropped (LEGACY-3)",
    "undeclared:newsletter-configuration.educator": "nothing in live's code reads it (inline-newsletter/newsletter-list.types.ts): dropped (LEGACY-3)",
    "undeclared:newsletter-configuration.flagship": "nothing in live's code reads it (inline-newsletter/newsletter-list.types.ts): dropped (LEGACY-3)",
    "undeclared:newsletter-configuration.policy": "nothing in live's code reads it (inline-newsletter/newsletter-list.types.ts): dropped (LEGACY-3)",
    "undeclared:interactive-video-configuration.isLightboxHidden": "nothing in live's code reads it (video/video.tsx): dropped (LEGACY-3)",
    "undeclared:guide-page.secondaryThumbnail": "nothing in live's code reads it (guide-tile/guide-tile.fetch.tsx): dropped (LEGACY-3)",
    "undeclared:guide-page.sections": "nothing in live's code reads it (guide-tile/guide-tile.fetch.tsx): dropped (LEGACY-3)",
    "undeclared:guide-page.showNewLayout": "nothing in live's code reads it (app/guides/[slug]/_types/guide-page.ts): dropped (LEGACY-3)",
    "undeclared:snapshot-guide-page.subTitle": "nothing in live's code reads it (app/reports/[slug]/_types/snapshot-page.ts): dropped (LEGACY-3)",
    "undeclared:basic-page.tags": "live reads tags on article pages only (articles client-page.tsx); a basic page's come from its category",
    "undeclared:answer-page.author": "only live's analytics page view reads it (answers client-page.tsx), which isn't sent here (QUIET-2)",
    "undeclared:article-page.pageBannerTheme": "live reads a banner's theme inside pageBanner, on answers and explainers only (client-page.tsx)",
    "undeclared:Answer Card.isInCarousel": "nothing in live's code reads it (answer-card/answer-card.tsx): dropped (LEGACY-3)",
    "undeclared:ArticleNewsletterAsk.summary": "nothing in live's code reads it (inline-newsletter/article-newsletter-ask.tsx): dropped (LEGACY-3)",
    "undeclared:BasicHeader.summary": "nothing in live's code reads it (basic-header/basic-header.tsx): dropped (LEGACY-3)",
    "undeclared:BigNumberGroup.multipleSourcesExplanation": "nothing in live's code reads it (big-number-group/big-number-group.tsx): dropped (LEGACY-3)",
    "undeclared:Chart wrapper.topSpacing": "nothing in live's code reads it (charts/chart-wrapper/chart-wrapper.tsx): dropped (LEGACY-3)",
    "undeclared:Chart wrapper.multipleSourcesExplanation": "nothing in live's code reads it (charts/chart-wrapper/chart-wrapper.tsx): dropped (LEGACY-3)",
    "undeclared:Chart wrapper.skeletonHeight": "nothing in live's code reads it (charts/chart-wrapper/chart-wrapper.tsx): dropped (LEGACY-3)",
    "undeclared:DataUpdateStatus.dataUpdateStatusDisplayOverride": "live copies it into card data and never shows it (data-update-status/utils.ts, page-list-metadata.tsx): dropped, listed for the owner",
    "undeclared:FlourishLive.shouldHideAiDisclaimer": "only the chart wrapper's own value hides the AI line (flourish-live.types.ts): dropped (LEGACY-3)",
    "undeclared:FlourishLive.topSpacing": "nothing in live's code reads it (flourish-live/flourish-live.tsx): dropped (LEGACY-3)",
    "undeclared:GeoPickerCard.promptText": "nothing in live's code reads it (geo-picker/geo-picker.builder.ts): dropped (LEGACY-3)",
    "undeclared:InlineNewsletter.*": "nothing in live's code reads it (inline-newsletter/inline-newsletter.tsx): dropped (LEGACY-3)",
    "undeclared:PhotoBanner.summary": "nothing in live's code reads it (photo-banner/photo-banner.tsx): dropped (LEGACY-3)",
    "undeclared:RelatedPages.numberOfItems": "nothing in live's code reads it (related-pages/related-pages.tsx): dropped (LEGACY-3)",
    "undeclared:RelatedPages.showFiltersOnMobile": "nothing in live's code reads it (related-pages/related-pages.tsx): dropped (LEGACY-3)",
    "undeclared:Spacer.text": "nothing in live's code reads it (layout/spacer/spacer.tsx): dropped (LEGACY-3)",
    "undeclared:VideoPlayerModal.autoplay": "live reads shouldAutoplay, not this (video-player-modal.tsx): dropped (LEGACY-3)",
    "undeclared:Image.*": "Builder's own options of its image block, for its own renderer",
    "undeclared:RawHtml.*": "Builder's own options of its code block, which this site never runs (QUIET-2)",
    "undeclared:RichText.id": "Builder's own option of its text block",
    // OFFER-2: what Insert offers, against Builder.
    "offer:*:-Core:Button": "Builder's own component: of Builder's own, only Raw HTML stays offered (OFFER-2)",
    "offer:*:-Form:*": "Builder's own component: of Builder's own, only Raw HTML stays offered (OFFER-2)",
    "offer:*:-PersonalizationContainer": "Builder's own component: of Builder's own, only Raw HTML stays offered (OFFER-2)",
    "offer:*:-Slot": "Builder's own component: of Builder's own, only Raw HTML stays offered (OFFER-2)",
    "offer:*:-Video": "Builder's own component: of Builder's own, only Raw HTML stays offered (OFFER-2)",
    "offer:*:-*PickerTitle": "a page's title is its fields here, not a block (GRID-6)",
    "offer:*:+Wide Callout Card": "in live's insert menu (builder-registry.ts), registered by live's code, though the export's registry doesn't list it",
    // Components no block uses.
    "unused:Builder:*": "Builder's own component, which the export's registry lists; not offered",
    "unused:Core:*": "Builder's own component, which the export's registry lists; not offered",
    "unused:Form:*": "Builder's own component, which the export's registry lists; not offered",
    "unused:PersonalizationContainer": "Builder's own component, which the export's registry lists; not offered",
    "unused:Slot": "Builder's own component, which the export's registry lists; not offered",
    "unused:Missing symbol": "stands where a symbol the export doesn't have is placed; since DRAFT-3 loads the one draft symbol a page places, none is, but a later export may need it again",
    "unused:Video": "Builder's own component, which the export's registry lists; not offered",
    "unused:Raw:Img": "Builder's own component, which the export's registry lists; not offered",
    "unused:*PickerTitle": "the import lifts these blocks into the page's fields (GRID-6)",
    "unused:Counter": "its one block was on Builder's default page, which isn't imported (AUDIT-4)",
    "unused:AgencyPickerCard": NONE_YET,
    "unused:CTACarousel": NONE_YET,
    "unused:CTACarouselTile": NONE_YET,
    "unused:ChartCards": NONE_YET,
    "unused:ContactFormArticle": NONE_YET,
    "unused:DataDisclaimer": NONE_YET,
    "unused:DatePicker": NONE_YET,
    "unused:ExplanserCard": NONE_YET,
    "unused:GenericTileGrid": NONE_YET,
    "unused:GeoBasedRelatedPages": NONE_YET,
    "unused:GuidePageAnswerSentence": NONE_YET,
    "unused:HowWeCanHelpArticle": NONE_YET,
    "unused:List": NONE_YET,
    "unused:ModalTriggerButton": NONE_YET,
    "unused:NominationsLiveTable": NONE_YET,
    "unused:RecentArticles": NONE_YET,
    "unused:RecentlyAskedQuestions": NONE_YET,
    "unused:SearchCard": NONE_YET,
    "unused:StickyTabNav": NONE_YET,
    "unused:TrustModuleArticle": NONE_YET,
  },
} satisfies ImportConfig;
