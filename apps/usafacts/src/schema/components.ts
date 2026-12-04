import { rawHtmlBlock, starterBlocks } from "@cms/blocks";
import { rawHtmlHosts } from "../shared/hosts";
import { placeholderBlocks } from "../blocks/placeholders/placeholders";
import { richTextBlock } from "../blocks/text/rich-text/block";
import { abTestWrapper } from "../blocks/layout/a-b-test-wrapper/block";
import { accordionList } from "../blocks/layout/dropdown-list/block";
import { agencyPickerTitle } from "../blocks/navigation/agency-picker-title/block";
import { analyticsVideo } from "../blocks/media/video/block";
import { anchorScrollButton } from "../blocks/navigation/jump-to-section-button/block";
import { animatedHeadlineRotation } from "../blocks/headers/homepage-animated-headline-rotation/block";
import { answerCard } from "../blocks/cards/answer-card/block";
import { answerCarousel } from "../blocks/cards/answer-carousel/block";
import { anyPickerTitle } from "../blocks/navigation/any-picker-title/block";
import { archive } from "../blocks/navigation/archive/block";
import { arrowCarousel } from "../blocks/layout/arrow-carousel/block";
import { articleListing } from "../blocks/navigation/article-listing/block";
import { articleNewsletterAsk } from "../blocks/forms/article-answer-newsletter-ask/block";
import { assetList } from "../blocks/navigation/asset-list/block";
import { autoplayCarousel } from "../blocks/layout/autoplay-carousel/block";
import { basicCard } from "../blocks/cards/basic-card/block";
import { basicHeader } from "../blocks/headers/basic-header/block";
import { basicInlineNewsletter } from "../blocks/forms/basic-inline-newsletter/block";
import { basicPageNewsletterAsk } from "../blocks/forms/basic-page-newsletter-ask/block";
import { bigNumber } from "../blocks/charts/big-number/block";
import { bigNumberGroup } from "../blocks/charts/big-number-group/block";
import { breadcrumb } from "../blocks/navigation/breadcrumb/block";
import { button } from "../blocks/navigation/button/block";
import { buttonCard } from "../blocks/cards/button-card/block";
import { callout } from "../blocks/cards/callout/block";
import { cardLockup } from "../blocks/layout/card-lockup/block";
import { carousel } from "../blocks/layout/carousel/block";
import { chartWrapper } from "../blocks/charts/chart-wrapper/block";
import { collapsibleSection } from "../blocks/layout/read-more-section/block";
import { contactForm } from "../blocks/forms/contact-form/block";
import { contactFormArticle } from "../blocks/forms/contact-form-article/block";
import { contentModal } from "../blocks/layout/sheet/block";
import { customGuideTile } from "../blocks/cards/custom-guide-tile/block";
import { customStyledText } from "../blocks/text/custom-styled-text/block";
import { dataUpdateStatus } from "../blocks/text/data-update-status/block";
import { datawrapper } from "../blocks/charts/datawrapper/block";
import { divider, dividerBlock } from "../blocks/layout/horizontal-divider/block";
import { dotCarousel } from "../blocks/layout/dot-carousel/block";
import { fancyCard } from "../blocks/cards/fancy-card/block";
import { featuredVideo } from "../blocks/media/featured-video/block";
import { featuredVisualization } from "../blocks/charts/featured-visualization/block";
import { featurette } from "../blocks/cards/featurette-deprecated/block";
import { featuretteV2 } from "../blocks/cards/featurette-new/block";
import { flourish } from "../blocks/charts/flourish/block";
import { flourishEmbed } from "../blocks/charts/flourish-embed/block";
import { flourishLive } from "../blocks/charts/flourish-live/block";
import { geoPickerCard } from "../blocks/navigation/location-picker-card/block";
import { geoPickerTitle } from "../blocks/navigation/location-picker-title/block";
import { geoRelevantRelatedContent } from "../blocks/navigation/geo-relevant-related-content/block";
import { gridItem } from "../blocks/layout/grid-item/block";
import { group } from "../blocks/layout/group/block";
import { guideSectionWrapper } from "../blocks/layout/guide-section/block";
import { guideTileGrid } from "../blocks/layout/guide-tile-grid/block";
import { highlightQuote } from "../blocks/text/highlight-quote/block";
import { howWeCanHelp } from "../blocks/cards/how-we-can-help/block";
import { iconTitle } from "../blocks/text/icon-title/block";
import { inlineNewsletter } from "../blocks/forms/inline-newsletter/block";
import { inlineNewsletterCollapsed } from "../blocks/forms/inline-newsletter-collapsed-articles/block";
import { inlineNewsletterHighlight } from "../blocks/forms/inline-newsletter-highlight/block";
import { interactiveInflationCalculator } from "../blocks/forms/interactive-inflation-calculator/block";
import { interactiveChartWrapper } from "../blocks/charts/interactive-chart-wrapper/block";
import { jumpToButton } from "../blocks/navigation/jump-to-button/block";
import { landingHeader } from "../blocks/headers/landing-header/block";
import { layoutGrid } from "../blocks/layout/layout-grid/block";
import { linkedGuideTile } from "../blocks/cards/linked-guide-tile/block";
import { linkedTile } from "../blocks/cards/linked-tile/block";
import { logoContainer } from "../blocks/layout/logo-container/block";
import { manualRelatedCards } from "../blocks/navigation/manual-related-cards/block";
import { mediaMentionCard } from "../blocks/cards/media-mention-card/block";
import { pcmEntry } from "../blocks/text/pcm-entry/block";
import { peakabooCollapse } from "../blocks/layout/peakaboo-collapse/block";
import { photoBanner } from "../blocks/headers/photo-banner/block";
import { quiz } from "../blocks/forms/quiz/block";
import { recentArticles } from "../blocks/navigation/recent-articles/block";
import { recentlyAskedQuestions } from "../blocks/navigation/recently-asked-questions/block";
import { relatedPages } from "../blocks/navigation/related-pages/block";
import { relatedPagesBrandArticles } from "../blocks/navigation/related-pages-brand-articles/block";
import { relatedPagesByCategory } from "../blocks/navigation/related-pages-by-category/block";
import { scrollyTelling } from "../blocks/charts/scrolly-telling/block";
import { searchCard } from "../blocks/navigation/search-card/block";
import { sectionIntro } from "../blocks/headers/section-intro/block";
import { sourcesOnFooter } from "../blocks/text/sources-on-footer/block";
import { spacer } from "../blocks/layout/spacer/block";
import { spotlightArticle } from "../blocks/cards/spotlight-article/block";
import { stickyButton } from "../blocks/navigation/sticky-button/block";
import { swooshyHeader } from "../blocks/headers/swooshy-header/block";
import { symbolSkeleton } from "../blocks/layout/symbol-skeleton/block";
import { table } from "../blocks/charts/table/block";
import { trustModule } from "../blocks/text/trust-module/block";
import { updatedDate } from "../blocks/text/updated-date/block";
import { videoBanner } from "../blocks/media/video-banner/block";
import { videoPlayerCTA } from "../blocks/media/video-player-cta/block";
import { videoPlayerModal } from "../blocks/media/video-player-modal/block";
import { videoSeries } from "../blocks/media/video-series/block";
import { videoSeriesArticle } from "../blocks/media/video-series-article/block";
import { waveyContainer } from "../blocks/layout/wavey-container/block";
import { chartCard } from "../blocks/cards/chart-card/block";
import { counter } from "../blocks/forms/counter/block";
import { linkedTilesSection } from "../blocks/cards/linked-tiles-section/block";
import { wideCalloutCard } from "../blocks/cards/wide-callout-card/block";
import { missingSymbol } from "../blocks/layout/missing-symbol/block";
import { richText } from "./fields";
import { withIcon } from "./icons";
import { withOffer } from "./insert";

const starter = starterBlocks({ richText, remoteImages: true });

/** Builder's built-ins that are blocks here, and the raw HTML block for its custom code and embeds. */
// Stored markup runs and loads only from the hosts the site allows (QUIET-2).
export const builtInBlocks = [starter.Box, starter.Columns, starter.Image, richTextBlock, rawHtmlBlock({ allowRawHtml: rawHtmlHosts })];

/** The site's own components, from Builder: placeholders that show their props, until each has a view of its own. */
export const imported = [
  abTestWrapper,
  accordionList,
  placeholderBlocks.AgencyPickerCard,
  agencyPickerTitle,
  analyticsVideo,
  anchorScrollButton,
  animatedHeadlineRotation,
  answerCard,
  answerCarousel,
  anyPickerTitle,
  archive,
  arrowCarousel,
  articleListing,
  articleNewsletterAsk,
  assetList,
  autoplayCarousel,
  basicCard,
  basicHeader,
  basicInlineNewsletter,
  basicPageNewsletterAsk,
  bigNumber,
  bigNumberGroup,
  breadcrumb,
  placeholderBlocks["Builder:Mutation"],
  placeholderBlocks["Builder:RawText"],
  placeholderBlocks["Builder:StateProvider"],
  button,
  buttonCard,
  placeholderBlocks.CTACarousel,
  placeholderBlocks.CTACarouselTile,
  callout,
  cardLockup,
  carousel,
  chartWrapper,
  placeholderBlocks.ChartCards,
  collapsibleSection,
  contactForm,
  contactFormArticle,
  contentModal,
  placeholderBlocks["Core:Button"],
  placeholderBlocks["Core:Fragment"],
  placeholderBlocks["Core:Router"],
  customGuideTile,
  customStyledText,
  placeholderBlocks.DataDisclaimer,
  dataUpdateStatus,
  datawrapper,
  placeholderBlocks.DatePicker,
  divider,
  dotCarousel,
  placeholderBlocks.ExplanserCard,
  fancyCard,
  featuredVideo,
  featuredVisualization,
  featurette,
  featuretteV2,
  flourish,
  flourishEmbed,
  flourishLive,
  placeholderBlocks["Form:Form"],
  placeholderBlocks["Form:Input"],
  placeholderBlocks["Form:Label"],
  placeholderBlocks["Form:Select"],
  placeholderBlocks["Form:SubmitButton"],
  placeholderBlocks["Form:TextArea"],
  placeholderBlocks.GenericTileGrid,
  placeholderBlocks.GeoBasedRelatedPages,
  geoPickerCard,
  geoPickerTitle,
  geoRelevantRelatedContent,
  gridItem,
  group,
  placeholderBlocks.GuidePageAnswerSentence,
  guideSectionWrapper,
  guideTileGrid,
  highlightQuote,
  howWeCanHelp,
  placeholderBlocks.HowWeCanHelpArticle,
  iconTitle,
  inlineNewsletter,
  inlineNewsletterCollapsed,
  inlineNewsletterHighlight,
  interactiveInflationCalculator,
  interactiveChartWrapper,
  jumpToButton,
  landingHeader,
  layoutGrid,
  linkedGuideTile,
  linkedTile,
  placeholderBlocks.List,
  logoContainer,
  manualRelatedCards,
  mediaMentionCard,
  placeholderBlocks.ModalTriggerButton,
  placeholderBlocks.NominationsLiveTable,
  pcmEntry,
  peakabooCollapse,
  placeholderBlocks.PersonalizationContainer,
  photoBanner,
  quiz,
  placeholderBlocks["Raw:Img"],
  recentArticles,
  recentlyAskedQuestions,
  relatedPages,
  relatedPagesBrandArticles,
  relatedPagesByCategory,
  scrollyTelling,
  searchCard,
  sectionIntro,
  placeholderBlocks.Slot,
  sourcesOnFooter,
  spacer,
  spotlightArticle,
  stickyButton,
  placeholderBlocks.StickyTabNav,
  swooshyHeader,
  symbolSkeleton,
  table,
  trustModule,
  placeholderBlocks.TrustModuleArticle,
  updatedDate,
  placeholderBlocks.Video,
  videoBanner,
  videoPlayerCTA,
  videoPlayerModal,
  videoSeries,
  videoSeriesArticle,
  waveyContainer,
  chartCard,
  counter,
  dividerBlock,
  linkedTilesSection,
  wideCalloutCard,
  missingSymbol,
];


export const components = [...builtInBlocks, ...imported].map(withIcon).map(withOffer);
/** The title blocks, whose values are the answer and explainer pages' fields now (GRID-6): they aren't added to a page. */
const TITLE_BLOCKS = new Set(["GeoPickerTitle", "AgencyPickerTitle", "AnyPickerTitle"]);
/** The components a page's blocks may be. */
export const componentNames = components.map((each) => each.name).filter((name) => !TITLE_BLOCKS.has(name));
