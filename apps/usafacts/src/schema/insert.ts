import type { InsertGroup } from "@cms/core";

/**
 * The Insert panel's groups (INSERT-1, INSERT-4). The first five are the live site's insert menu (its
 * src/builder-registry.ts), group by group and item by item in its order, under the names components have here: Builder's
 * Text is RichText, its Section and Box are Box. Live also lists FlourishLiveStory, MostAskedQuestions and ModalPaginator,
 * which aren't registered anywhere in the export, and AnswerCard, which no component is called (Answer Card is the
 * one there is), so the menu on live shows none of them. Every other component is in a group that says what it is, and
 * those groups, with Newsletter, start folded.
 */
export const insertGroups: readonly InsertGroup[] = [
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
    components: ["ExplanserCard", "Breadcrumb", "LinkedTile", "LinkedGuideTile", "CustomGuideTile", "Callout", "Wide Callout Card", "ArticleListing", "RecentArticles", "Button", "GeoPickerCard", "GeoPickerTitle", "AgencyPickerCard", "AgencyPickerTitle", "AnyPickerTitle", "RecentlyAskedQuestions", "JumpToButton", "StickyTabNav", "StickyButton", "RelatedPages", "RelatedPagesByCategory", "RelatedPagesBrandArticles", "GeoRelevantRelatedContent"],
  },
  {
    name: "Content",
    components: ["RichText", "UpdatedDate", "Archive", "DataUpdateStatus", "CustomStyledText", "Image", "FeaturetteV2", "Featurette", "FeaturedVideo", "SpotlightArticle", "IconTitle", "ABTestWrapper", "Quiz", "BasicCard", "ButtonCard", "SearchCard", "FancyCard", "MediaMentionCard", "AssetList", "CTACarouselTile", "DataDisclaimer", "HighlightQuote", "ContactForm", "NominationsLiveTable"],
  },
  {
    name: "Newsletter",
    folded: true,
    components: ["ArticleNewsletterAsk", "BasicPageNewsletterAsk"],
  },
  {
    name: "Not in the live menu",
    folded: true,
    components: ["AnalyticsVideo", "AnchorScrollButton", "Answer Card", "ContactFormArticle", "DatePicker", "GeoBasedRelatedPages", "HowWeCanHelpArticle", "Interactive Inflation Calculator", "ManualRelatedCards", "ModalTriggerButton", "PCMEntry", "SwooshyHeader", "TrustModuleArticle", "VideoPlayerCTA", "VideoPlayerModal", "VideoSeriesArticle"],
  },
  {
    name: "Hidden in Builder",
    folded: true,
    components: ["BasicInlineNewsletter", "InlineNewsletter", "InlineNewsletterCollapsed", "InlineNewsletterHighlight"],
  },
  {
    name: "Builder",
    folded: true,
    components: ["RawHtml", "Builder:Mutation", "Builder:RawText", "Builder:StateProvider", "Core:Button", "Core:Fragment", "Core:Router", "Form:Form", "Form:Input", "Form:Label", "Form:Select", "Form:SubmitButton", "Form:TextArea", "PersonalizationContainer", "Raw:Img", "Slot", "Video", "Missing symbol"],
  },
  {
    name: "Not registered",
    folded: true,
    components: ["BrandRefreshWrapper", "ChartCard", "Counter", "DividerBlock", "LinkedTilesSection"],
  },
];
