import type { InsertGroup } from "@cms/core";

/**
 * The Insert panel offers what Builder offers for the live site (OFFER-2). The first five groups are the live site's
 * insert menu (its src/builder-registry.ts), group by group and item by item in its order, under the names components
 * have here: Builder's Text is RichText, its Section and Box are Box. Live's menu also names AnswerCard,
 * FlourishLiveStory, MostAskedQuestions and ModalPaginator, which nothing registers, so Builder shows none of them. The
 * title blocks it lists are the answer and explainer pages' fields here (GRID-6), and aren't added to a page.
 */
const liveMenu: readonly InsertGroup[] = [
  {
    name: "Charts",
    components: ["Datawrapper", "Flourish", "FlourishLive", "Flourish Embed", "BigNumber", "BigNumberGroup", "Chart wrapper", "InteractiveChartWrapper", "ChartCards", "Table", "ScrollyTelling", "FeaturedVisualization"],
  },
  {
    name: "Layout",
    components: ["Box", "Group", "Columns", "LayoutGrid", "GridItem", "Spacer", "Divider", "Carousel", "DotCarousel", "ArrowCarousel", "AutoplayCarousel", "CTACarousel", "AnswerCarousel", "CardLockup", "Accordion List", "List", "CollapsibleSection", "GuideTileGrid", "GenericTileGrid", "WaveyContainer", "LogoContainer", "SourcesOnFooter", "AnimatedHeadlineRotation", "LandingHeader", "BasicHeader", "SectionIntro", "HowWeCanHelp", "TrustModule", "SymbolSkeleton", "GuideSectionWrapper", "GuidePageAnswerSentence", "PhotoBanner", "VideoBanner", "PeakabooCollapse", "ContentModal", "VideoSeries"],
  },
  {
    name: "Navigation",
    components: ["ExplanserCard", "Breadcrumb", "LinkedTile", "LinkedGuideTile", "CustomGuideTile", "Callout", "Wide Callout Card", "ArticleListing", "RecentArticles", "Button", "GeoPickerCard", "AgencyPickerCard", "RecentlyAskedQuestions", "JumpToButton", "StickyTabNav", "StickyButton", "RelatedPages", "RelatedPagesByCategory", "RelatedPagesBrandArticles", "GeoRelevantRelatedContent"],
  },
  {
    name: "Content",
    components: ["RichText", "UpdatedDate", "Archive", "DataUpdateStatus", "CustomStyledText", "Image", "FeaturetteV2", "Featurette", "FeaturedVideo", "SpotlightArticle", "IconTitle", "ABTestWrapper", "Quiz", "BasicCard", "ButtonCard", "SearchCard", "FancyCard", "MediaMentionCard", "AssetList", "CTACarouselTile", "DataDisclaimer", "HighlightQuote", "ContactForm", "NominationsLiveTable"],
  },
  { name: "Newsletter", folded: true, components: ["ArticleNewsletterAsk", "BasicPageNewsletterAsk"] },
];

/**
 * Builder's "Custom Components": what the site registers, doesn't hide and no menu group lists. On a basic page Builder
 * shows these twelve; the article versions of four live components show on an article page only (offeredOn).
 */
const custom: InsertGroup = {
  name: "Custom components",
  components: ["AnchorScrollButton", "Answer Card", "ModalTriggerButton", "DatePicker", "Interactive Inflation Calculator", "ManualRelatedCards", "PCMEntry", "GeoBasedRelatedPages", "SwooshyHeader", "VideoPlayerCTA", "VideoPlayerModal", "AnalyticsVideo", "ContactFormArticle", "HowWeCanHelpArticle", "TrustModuleArticle", "VideoSeriesArticle"],
};

/** Of Builder's own components, only its custom code is offered. */
const code: InsertGroup = { name: "Code", components: ["RawHtml"] };

export const insertGroups: readonly InsertGroup[] = [...liveMenu, custom, code];

/**
 * Where Builder limits a component to some models (its registration's `models`), it is offered on those page types
 * only; Builder's symbols are fragments here.
 */
export const offeredOn: Readonly<Record<string, readonly string[]>> = {
  AgencyPickerCard: ["answer-page", "explanser-page"],
  ArticleNewsletterAsk: ["article-page", "answer-page", "explanser-page", "fragment"],
  BasicPageNewsletterAsk: ["basic-page", "fragment"],
  ContactForm: ["basic-page", "fragment"],
  ContactFormArticle: ["article-page", "fragment"],
  GeoPickerCard: ["answer-page", "explanser-page"],
  HowWeCanHelp: ["basic-page", "fragment"],
  HowWeCanHelpArticle: ["article-page", "fragment"],
  SectionIntro: ["snapshot-guide-page", "fragment"],
  TrustModule: ["basic-page", "fragment"],
  TrustModuleArticle: ["article-page", "fragment"],
  UpdatedDate: ["answer-page", "explanser-page", "fragment"],
  VideoSeries: ["basic-page", "fragment"],
  VideoSeriesArticle: ["article-page", "fragment"],
};

const listed = new Set(insertGroups.flatMap((group) => group.components ?? []));

/** A component as Builder offers it (OFFER-1, OFFER-2): in a group above, on the page types it is limited to; else not at all. */
export const withOffer = <Def extends { name: string }>(def: Def): Def & { offer: boolean | readonly string[] } => ({ ...def, offer: offeredOn[def.name] ?? listed.has(def.name) });
