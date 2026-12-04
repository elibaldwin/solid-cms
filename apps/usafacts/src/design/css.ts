import { withBreakpoints } from "@cms/core";
import config from "../../cms.config";
import { headings, tokens } from "../schema/tokens";
import { fontFaceCss, preloadFonts } from "./fonts";
import { typeUses, type TypeUse } from "./type-uses";
import css from "./site.css?inline";
import helpers from "../shared/helpers.css?inline";
import chrome from "../site/chrome.css?inline";
import searchDialog from "../site/search-dialog.css?inline";
import trending from "../site/trending.css?inline";
import dataUpdateStatus from "../blocks/text/data-update-status/data-update-status.css?inline";
import updatedDate from "../blocks/text/updated-date/updated-date.css?inline";
import spacer from "../blocks/layout/spacer/spacer.css?inline";
import bigNumberGroup from "../blocks/charts/big-number-group/big-number-group.css?inline";
import bigNumber from "../blocks/charts/big-number/big-number.css?inline";
import flourishFrame from "../blocks/charts/flourish-frame.css?inline";
import flourishLive from "../blocks/charts/flourish-live/flourish-live.css?inline";
import sources from "../blocks/charts/sources.css?inline";
import picker from "../blocks/navigation/picker/picker.css?inline";
import locationPickerCard from "../blocks/navigation/location-picker-card/location-picker-card.css?inline";
import richText from "../blocks/text/rich-text/rich-text.css?inline";
import annotation from "../blocks/text/rich-text/annotation.css?inline";
import table from "../blocks/charts/table/table.css?inline";
import dropdownList from "../blocks/layout/dropdown-list/dropdown-list.css?inline";
import pcmEntry from "../blocks/text/pcm-entry/pcm-entry.css?inline";
import horizontalDivider from "../blocks/layout/horizontal-divider/horizontal-divider.css?inline";
import aBTestWrapper from "../blocks/layout/a-b-test-wrapper/a-b-test-wrapper.css?inline";
import load from "../blocks/charts/load.css?inline";
import downloadMenu from "../blocks/charts/download-menu.css?inline";
import chartWrapper from "../blocks/charts/chart-wrapper/chart-wrapper.css?inline";
import callout from "../blocks/cards/callout/callout.css?inline";
import answerCard from "../blocks/cards/answer-card/answer-card.css?inline";
import newsletter from "../blocks/forms/newsletter.css?inline";
import relatedPages from "../blocks/navigation/related-pages/related-pages.css?inline";
import video from "../blocks/media/video/video.css?inline";
import button from "../blocks/navigation/button/button.css?inline";
import readMoreSection from "../blocks/layout/read-more-section/read-more-section.css?inline";
import cardLockup from "../blocks/layout/card-lockup/card-lockup.css?inline";
import basicCard from "../blocks/cards/basic-card/basic-card.css?inline";
import quiz from "../blocks/forms/quiz/quiz.css?inline";
import highlightQuote from "../blocks/text/highlight-quote/highlight-quote.css?inline";
import iconTitle from "../blocks/text/icon-title/icon-title.css?inline";
import customStyledText from "../blocks/text/custom-styled-text/custom-styled-text.css?inline";
import jumpToSectionButton from "../blocks/navigation/jump-to-section-button/jump-to-section-button.css?inline";
import jumpToButton from "../blocks/navigation/jump-to-button/jump-to-button.css?inline";
import embeds from "../blocks/charts/embeds.css?inline";
import linkedGuideTile from "../blocks/cards/linked-guide-tile/linked-guide-tile.css?inline";
import layoutGrid from "../blocks/layout/layout-grid/layout-grid.css?inline";
import gridItem from "../blocks/layout/grid-item/grid-item.css?inline";
import track from "../blocks/layout/track.css?inline";
import arrowCarousel from "../blocks/layout/arrow-carousel/arrow-carousel.css?inline";
import carousel from "../blocks/layout/carousel/carousel.css?inline";
import dotCarousel from "../blocks/layout/dot-carousel/dot-carousel.css?inline";
import autoplayCarousel from "../blocks/layout/autoplay-carousel/autoplay-carousel.css?inline";
import basicHeader from "../blocks/headers/basic-header/basic-header.css?inline";
import photoBanner from "../blocks/headers/photo-banner/photo-banner.css?inline";
import waveyContainer from "../blocks/layout/wavey-container/wavey-container.css?inline";
import logoContainer from "../blocks/layout/logo-container/logo-container.css?inline";
import sectionIntro from "../blocks/headers/section-intro/section-intro.css?inline";
import breadcrumb from "../blocks/navigation/breadcrumb/breadcrumb.css?inline";
import homepageAnimatedHeadlineRotation from "../blocks/headers/homepage-animated-headline-rotation/homepage-animated-headline-rotation.css?inline";
import answerCarousel from "../blocks/cards/answer-carousel/answer-carousel.css?inline";
import fancyCard from "../blocks/cards/fancy-card/fancy-card.css?inline";
import featuretteNew from "../blocks/cards/featurette-new/featurette-new.css?inline";
import mediaMentionCard from "../blocks/cards/media-mention-card/media-mention-card.css?inline";
import spotlightArticle from "../blocks/cards/spotlight-article/spotlight-article.css?inline";
import featuretteDeprecated from "../blocks/cards/featurette-deprecated/featurette-deprecated.css?inline";
import videoFrame from "../blocks/media/video-frame.css?inline";
import videoPlayerModal from "../blocks/media/video-player-modal/video-player-modal.css?inline";
import featuredVideo from "../blocks/media/featured-video/featured-video.css?inline";
import videoSeries from "../blocks/media/video-series/video-series.css?inline";
import videoPlayerCta from "../blocks/media/video-player-cta/video-player-cta.css?inline";
import guideSection from "../blocks/layout/guide-section/guide-section.css?inline";
import guideTileGrid from "../blocks/layout/guide-tile-grid/guide-tile-grid.css?inline";
import customGuideTile from "../blocks/cards/custom-guide-tile/custom-guide-tile.css?inline";
import pageCards from "../blocks/navigation/page-cards.css?inline";
import relatedPagesByCategory from "../blocks/navigation/related-pages-by-category/related-pages-by-category.css?inline";
import relatedPagesBrandArticles from "../blocks/navigation/related-pages-brand-articles/related-pages-brand-articles.css?inline";
import interactiveInflationCalculator from "../blocks/forms/interactive-inflation-calculator/interactive-inflation-calculator.css?inline";
import sheet from "../blocks/layout/sheet/sheet.css?inline";
import peakabooCollapse from "../blocks/layout/peakaboo-collapse/peakaboo-collapse.css?inline";
import videoBanner from "../blocks/media/video-banner/video-banner.css?inline";
import scrollyTelling from "../blocks/charts/scrolly-telling/scrolly-telling.css?inline";
import sourcesOnFooter from "../blocks/text/sources-on-footer/sources-on-footer.css?inline";
import counter from "../blocks/forms/counter/counter.css?inline";
import stickyButton from "../blocks/navigation/sticky-button/sticky-button.css?inline";
import wideCalloutCard from "../blocks/cards/wide-callout-card/wide-callout-card.css?inline";
import archive from "../blocks/navigation/archive/archive.css?inline";
import trustModule from "../blocks/text/trust-module/trust-module.css?inline";
import howWeCanHelp from "../blocks/cards/how-we-can-help/how-we-can-help.css?inline";
import searchCard from "../blocks/navigation/search-card/search-card.css?inline";
import landingHeader from "../blocks/headers/landing-header/landing-header.css?inline";
import swooshyHeader from "../blocks/headers/swooshy-header/swooshy-header.css?inline";
import contact from "../blocks/forms/contact.css?inline";
import buttonCard from "../blocks/cards/button-card/button-card.css?inline";
import featuredVisualization from "../blocks/charts/featured-visualization/featured-visualization.css?inline";
import linkedTile from "../blocks/cards/linked-tile/linked-tile.css?inline";
import chartCard from "../blocks/cards/chart-card/chart-card.css?inline";
import linkedTilesSection from "../blocks/cards/linked-tiles-section/linked-tiles-section.css?inline";
import articleListing from "../blocks/navigation/article-listing/article-listing.css?inline";
import assetList from "../blocks/navigation/asset-list/asset-list.css?inline";
import geoRelevantRelatedContent from "../blocks/navigation/geo-relevant-related-content/geo-relevant-related-content.css?inline";
import interactiveChartWrapper from "../blocks/charts/interactive-chart-wrapper/interactive-chart-wrapper.css?inline";
import dialog from "../shared/dialog.css?inline";
import answerPage from "../pages/answer-page/answer-page.css?inline";
import titleBanner from "../pages/shared/title-banner.css?inline";
import articlePage from "../pages/article-page/article-page.css?inline";
import pageSources from "../pages/shared/page-sources.css?inline";
import basicPage from "../pages/basic-page/basic-page.css?inline";
import guidePage from "../pages/guide-page/guide-page.css?inline";
import guidesList from "../pages/shared/guides-list.css?inline";
import snapshotGuidePage from "../pages/snapshot-guide-page/snapshot-guide-page.css?inline";
import tagIndexPage from "../pages/tag-index-page/tag-index-page.css?inline";
import topicListing from "../pages/topic-listing/topic-listing.css?inline";
import search from "../pages/search/search.css?inline";
import icons from "../icons/icons.css?inline";
import motion from "../shared/motion.css?inline";

/*
 * Each component's sheet, joined: the shared helpers, the header and footer, the blocks, then the page types, each in the
 * order the sheet had before (CSSMOVE-1). The dialog comes after the blocks, and the icons and motion after the pages, as
 * their rules override the components'. The type styles come last.
 */
const shared = [
  helpers,
];
const site = [
  chrome, searchDialog, trending,
];
const blocks = [
  dataUpdateStatus, updatedDate, spacer, bigNumberGroup, bigNumber, flourishFrame, flourishLive, sources, picker,
  locationPickerCard, richText, annotation, table, dropdownList, pcmEntry, horizontalDivider, aBTestWrapper, load,
  downloadMenu, chartWrapper, callout, answerCard, newsletter, relatedPages, video, button, readMoreSection,
  cardLockup, basicCard, quiz, highlightQuote, iconTitle, customStyledText, jumpToSectionButton, jumpToButton, embeds,
  linkedGuideTile, layoutGrid, gridItem, track, arrowCarousel, carousel, dotCarousel, autoplayCarousel, basicHeader,
  photoBanner, waveyContainer, logoContainer, sectionIntro, breadcrumb, homepageAnimatedHeadlineRotation,
  answerCarousel, fancyCard, featuretteNew, mediaMentionCard, spotlightArticle, featuretteDeprecated, videoFrame,
  videoPlayerModal, featuredVideo, videoSeries, videoPlayerCta, guideSection, guideTileGrid, customGuideTile,
  pageCards, relatedPagesByCategory, relatedPagesBrandArticles, interactiveInflationCalculator, sheet,
  peakabooCollapse, videoBanner, scrollyTelling, sourcesOnFooter, counter, stickyButton, wideCalloutCard, archive,
  trustModule, howWeCanHelp, searchCard, landingHeader, swooshyHeader, contact, buttonCard, featuredVisualization,
  linkedTile, chartCard, linkedTilesSection, articleListing, assetList, geoRelevantRelatedContent,
  interactiveChartWrapper,
];
const pages = [
  answerPage, titleBanner, articlePage, pageSources, basicPage, guidePage, guidesList, snapshotGuidePage,
  tagIndexPage, topicListing, search,
];

/**
 * The type styles (SHARE-1), as live's classes: `.display-2`, `.body-sm`, each carrying its whole style and its changes
 * by width, and `.md:display-4` for a style taken from md up (and lg). This is the one stylesheet that reads the type
 * tokens: the headings take theirs here, and an element that can't take a class (rich text's own, listed in
 * type-uses.ts) is listed beside its style.
 */
const typeRule = (style: string, selectors: readonly string[], only?: readonly string[]) =>
  `${selectors.join(",")}{${Object.keys((tokens.type as Record<string, object>)[style]!).filter((property) => !only || only.includes(property)).map((property) => `${property}:var(--type-${style}-${property})`).join(";")}}`;
const wholeUses = (style: string) => (typeUses[style] ?? []).filter((use): use is string => typeof use === "string");
const partUses = (style: string) => (typeUses[style] ?? []).filter((use): use is Exclude<TypeUse, string> => typeof use !== "string");
// Rules that take part of a style first, then the whole styles and their classes, so a class wins as live's utilities do.
export const typeCss =
  Object.keys(tokens.type)
    .flatMap((style) => partUses(style).map((use) => (use.at ? `@media (--breakpoint-${use.at}){${typeRule(style, [use.selector], use.only)}}` : typeRule(style, [use.selector], use.only))))
    .join("") +
  Object.keys(tokens.type)
    .map((style) => typeRule(style, [...Object.entries(headings).flatMap(([tag, of]) => (of === style ? [`:where(${tag})`] : [])), ...wholeUses(style), `.${style}`]))
    .join("") +
  (["md", "lg"] as const).map((width) => `@media (--breakpoint-${width}){${Object.keys(tokens.type).map((style) => typeRule(style, [`.${width}\\:${style}`])).join("")}}`).join("");

/**
 * The site's own stylesheet, after the starter blocks': the faces that are here, site.css and the parts', then the type
 * styles last, as live's utility classes come after its components' styles.
 */
export const siteCss = () =>
  fontFaceCss() + withBreakpoints([css, ...shared, ...site, ...blocks, dialog, ...pages, icons, motion].join("") + typeCss, config);

/** The faces the first screen needs, when they are here. */
export const fonts = () => preloadFonts();
