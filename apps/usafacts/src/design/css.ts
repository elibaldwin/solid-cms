import { withBreakpoints } from "@cms/core";
import config from "../../cms.config";
import { headings, tokens } from "../schema/tokens";
import { fontFaceCss, preloadFonts } from "./fonts";
import { typeUses, type TypeUse } from "./type-uses";
import answer1 from "../pages/answer-page/answer-page.1.css?inline";
import answer2 from "../pages/shared/title-banner.1.css?inline";
import answer3 from "../blocks/text/data-update-status/data-update-status.1.css?inline";
import answer4 from "../blocks/text/updated-date/updated-date.1.css?inline";
import answer5 from "../blocks/text/data-update-status/data-update-status.2.css?inline";
import answer6 from "../blocks/text/updated-date/updated-date.2.css?inline";
import answer7 from "../blocks/layout/spacer/spacer.css?inline";
import answer8 from "../blocks/charts/big-number-group/big-number-group.css?inline";
import answer9 from "../blocks/charts/big-number/big-number.css?inline";
import answer10 from "../blocks/charts/chart-wrapper/chart-wrapper.1.css?inline";
import answer11 from "../pages/article-page/article-page.1.css?inline";
import answer12 from "../blocks/charts/chart-wrapper/chart-wrapper.2.css?inline";
import answer13 from "../blocks/charts/flourish-frame.css?inline";
import answer14 from "../blocks/charts/flourish-live/flourish-live.1.css?inline";
import answer15 from "../shared/helpers.1.css?inline";
import answer16 from "../blocks/charts/sources.css?inline";
import answer17 from "../pages/answer-page/answer-page.2.css?inline";
import answer18 from "../pages/shared/page-sources.css?inline";
import answer19 from "../shared/helpers.2.css?inline";
import picker1 from "../blocks/navigation/picker/picker.css?inline";
import picker2 from "../blocks/navigation/location-picker-card/location-picker-card.css?inline";
import table from "../blocks/charts/table/table.css?inline";
import disclosure from "../blocks/layout/dropdown-list/dropdown-list.css?inline";
import pcmEntry from "../blocks/text/pcm-entry/pcm-entry.css?inline";
import layout1 from "../blocks/layout/horizontal-divider/horizontal-divider.css?inline";
import layout2 from "../blocks/layout/a-b-test-wrapper/a-b-test-wrapper.css?inline";
import richText from "../blocks/text/rich-text/rich-text.css?inline";
import annotation from "../blocks/text/rich-text/annotation.css?inline";
import charts1 from "../blocks/charts/flourish-live/flourish-live.2.css?inline";
import charts2 from "../blocks/charts/interactive-chart-wrapper/interactive-chart-wrapper.2.css?inline";
import charts3 from "../blocks/charts/chart-wrapper/chart-wrapper.3.css?inline";
import charts4 from "../shared/dialog.1.css?inline";
import charts5 from "../blocks/charts/chart-wrapper/chart-wrapper.4.css?inline";
import charts6 from "../blocks/charts/download-menu.1.css?inline";
import charts7 from "../blocks/charts/chart-wrapper/chart-wrapper.5.css?inline";
import charts8 from "../blocks/charts/download-menu.2.css?inline";
import charts9 from "../blocks/charts/chart-wrapper/chart-wrapper.6.css?inline";
import cards1 from "../blocks/cards/callout/callout.1.css?inline";
import cards2 from "../blocks/cards/answer-card/answer-card.1.css?inline";
import cards3 from "../blocks/cards/callout/callout.2.css?inline";
import cards4 from "../blocks/cards/answer-card/answer-card.2.css?inline";
import cards5 from "../blocks/cards/callout/callout.3.css?inline";
import cards6 from "../blocks/cards/answer-card/answer-card.3.css?inline";
import chrome from "../site/chrome.css?inline";
import newsletter from "../blocks/forms/newsletter.css?inline";
import related from "../blocks/navigation/related-pages/related-pages.css?inline";
import video from "../blocks/media/video/video.css?inline";
import collapsible from "../blocks/layout/read-more-section/read-more-section.css?inline";
import basicCard1 from "../blocks/layout/card-lockup/card-lockup.css?inline";
import basicCard2 from "../blocks/cards/basic-card/basic-card.1.css?inline";
import basicCard3 from "../blocks/layout/carousel/carousel.1.css?inline";
import basicCard4 from "../blocks/cards/basic-card/basic-card.2.css?inline";
import basicCard5 from "../pages/answer-page/answer-page.3.css?inline";
import basicCard6 from "../blocks/cards/basic-card/basic-card.3.css?inline";
import basicCard7 from "../blocks/navigation/button/button.2.css?inline";
import basicCard8 from "../blocks/cards/basic-card/basic-card.4.css?inline";
import basicCard9 from "../pages/article-page/article-page.2.css?inline";
import button from "../blocks/navigation/button/button.css?inline";
import quiz from "../blocks/forms/quiz/quiz.css?inline";
import article1 from "../pages/article-page/article-page.3.css?inline";
import article2 from "../blocks/text/highlight-quote/highlight-quote.css?inline";
import article3 from "../blocks/text/icon-title/icon-title.css?inline";
import article4 from "../blocks/text/custom-styled-text/custom-styled-text.css?inline";
import article5 from "../blocks/navigation/jump-to-section-button/jump-to-section-button.css?inline";
import article6 from "../blocks/navigation/jump-to-button/jump-to-button.css?inline";
import embeds from "../blocks/charts/embeds.css?inline";
import chartLoad from "../blocks/charts/load.css?inline";
import guides from "../blocks/cards/linked-guide-tile/linked-guide-tile.css?inline";
import grid1 from "../blocks/layout/layout-grid/layout-grid.1.css?inline";
import grid2 from "../blocks/layout/grid-item/grid-item.css?inline";
import grid3 from "../blocks/layout/layout-grid/layout-grid.2.css?inline";
import carousels1 from "../blocks/layout/carousel/carousel.2.css?inline";
import carousels2 from "../blocks/layout/track.css?inline";
import carousels3 from "../blocks/layout/arrow-carousel/arrow-carousel.1.css?inline";
import carousels4 from "../blocks/layout/carousel/carousel.3.css?inline";
import carousels5 from "../blocks/layout/arrow-carousel/arrow-carousel.2.css?inline";
import carousels6 from "../blocks/layout/carousel/carousel.4.css?inline";
import carousels7 from "../blocks/layout/arrow-carousel/arrow-carousel.3.css?inline";
import carousels8 from "../blocks/layout/carousel/carousel.5.css?inline";
import carousels9 from "../blocks/layout/arrow-carousel/arrow-carousel.4.css?inline";
import carousels10 from "../blocks/layout/carousel/carousel.6.css?inline";
import carousels11 from "../blocks/cards/answer-card/answer-card.4.css?inline";
import carousels12 from "../blocks/layout/dot-carousel/dot-carousel.1.css?inline";
import carousels13 from "../blocks/layout/carousel/carousel.7.css?inline";
import carousels14 from "../blocks/layout/dot-carousel/dot-carousel.2.css?inline";
import carousels15 from "../blocks/layout/carousel/carousel.8.css?inline";
import carousels16 from "../blocks/layout/dot-carousel/dot-carousel.3.css?inline";
import carousels17 from "../blocks/layout/autoplay-carousel/autoplay-carousel.1.css?inline";
import carousels18 from "../blocks/layout/carousel/carousel.9.css?inline";
import carousels19 from "../blocks/layout/autoplay-carousel/autoplay-carousel.2.css?inline";
import basic1 from "../pages/basic-page/basic-page.css?inline";
import basic2 from "../blocks/headers/basic-header/basic-header.css?inline";
import basic3 from "../blocks/headers/photo-banner/photo-banner.css?inline";
import basic4 from "../blocks/layout/wavey-container/wavey-container.css?inline";
import basic5 from "../blocks/layout/logo-container/logo-container.css?inline";
import basic6 from "../blocks/headers/section-intro/section-intro.css?inline";
import basic7 from "../blocks/navigation/breadcrumb/breadcrumb.css?inline";
import home1 from "../blocks/headers/homepage-animated-headline-rotation/homepage-animated-headline-rotation.css?inline";
import home2 from "../blocks/cards/answer-carousel/answer-carousel.css?inline";
import homeCards1 from "../blocks/cards/fancy-card/fancy-card.css?inline";
import homeCards2 from "../blocks/cards/featurette-new/featurette-new.css?inline";
import homeCards3 from "../blocks/cards/media-mention-card/media-mention-card.css?inline";
import homeCards4 from "../blocks/cards/spotlight-article/spotlight-article.css?inline";
import homeCards5 from "../blocks/cards/featurette-deprecated/featurette-deprecated.css?inline";
import videoHome1 from "../blocks/media/video-frame.css?inline";
import videoHome2 from "../blocks/media/video-player-modal/video-player-modal.1.css?inline";
import videoHome3 from "../blocks/media/featured-video/featured-video.css?inline";
import videoHome4 from "../blocks/media/video-series/video-series.css?inline";
import videoHome5 from "../blocks/media/video-player-cta/video-player-cta.1.css?inline";
import videoHome6 from "../blocks/media/video-player-modal/video-player-modal.2.css?inline";
import videoHome7 from "../blocks/media/video-player-cta/video-player-cta.2.css?inline";
import guide1 from "../pages/guide-page/guide-page.1.css?inline";
import guide2 from "../pages/shared/title-banner.2.css?inline";
import guide3 from "../pages/guide-page/guide-page.2.css?inline";
import guide4 from "../blocks/layout/guide-section/guide-section.css?inline";
import guide5 from "../pages/guide-page/guide-page.3.css?inline";
import guide6 from "../blocks/cards/answer-card/answer-card.5.css?inline";
import guide7 from "../pages/guide-page/guide-page.4.css?inline";
import guide8 from "../pages/shared/guides-list.css?inline";
import guide9 from "../pages/snapshot-guide-page/snapshot-guide-page.css?inline";
import guide10 from "../blocks/layout/guide-tile-grid/guide-tile-grid.css?inline";
import guide11 from "../blocks/cards/custom-guide-tile/custom-guide-tile.css?inline";
import lists1 from "../blocks/navigation/page-cards.1.css?inline";
import lists2 from "../blocks/navigation/related-pages-by-category/related-pages-by-category.css?inline";
import lists3 from "../blocks/navigation/page-cards.2.css?inline";
import lists4 from "../pages/tag-index-page/tag-index-page.css?inline";
import lists5 from "../blocks/navigation/page-cards.3.css?inline";
import lists6 from "../blocks/navigation/related-pages-brand-articles/related-pages-brand-articles.css?inline";
import lists7 from "../pages/topic-listing/topic-listing.1.css?inline";
import lists8 from "../blocks/navigation/page-cards.4.css?inline";
import lists9 from "../pages/topic-listing/topic-listing.2.css?inline";
import search1 from "../pages/search/search.1.css?inline";
import search2 from "../site/search-dialog.1.css?inline";
import search3 from "../site/trending.1.css?inline";
import search4 from "../pages/search/search.2.css?inline";
import search5 from "../site/search-dialog.2.css?inline";
import search6 from "../site/trending.2.css?inline";
import search7 from "../site/search-dialog.3.css?inline";
import calculator from "../blocks/forms/interactive-inflation-calculator/interactive-inflation-calculator.css?inline";
import modal1 from "../blocks/layout/sheet/sheet.1.css?inline";
import modal2 from "../shared/dialog.2.css?inline";
import modal3 from "../blocks/layout/sheet/sheet.2.css?inline";
import modal4 from "../shared/dialog.3.css?inline";
import modal5 from "../blocks/layout/sheet/sheet.3.css?inline";
import modal6 from "../shared/dialog.4.css?inline";
import modal7 from "../blocks/layout/peakaboo-collapse/peakaboo-collapse.css?inline";
import modal8 from "../shared/dialog.5.css?inline";
import motion from "../shared/motion.css?inline";
import videoBanner from "../blocks/media/video-banner/video-banner.css?inline";
import scrolly from "../blocks/charts/scrolly-telling/scrolly-telling.css?inline";
import parts1 from "../blocks/text/sources-on-footer/sources-on-footer.css?inline";
import parts2 from "../blocks/forms/counter/counter.css?inline";
import parts3 from "../blocks/navigation/sticky-button/sticky-button.css?inline";
import parts4 from "../blocks/cards/wide-callout-card/wide-callout-card.1.css?inline";
import parts5 from "../blocks/navigation/button/button.3.css?inline";
import parts6 from "../blocks/cards/wide-callout-card/wide-callout-card.2.css?inline";
import parts7 from "../blocks/navigation/archive/archive.1.css?inline";
import parts8 from "../blocks/navigation/page-cards.5.css?inline";
import parts9 from "../blocks/navigation/archive/archive.2.css?inline";
import parts10 from "../blocks/text/trust-module/trust-module.css?inline";
import parts11 from "../blocks/cards/how-we-can-help/how-we-can-help.1.css?inline";
import parts12 from "../blocks/cards/basic-card/basic-card.5.css?inline";
import parts13 from "../blocks/navigation/search-card/search-card.css?inline";
import parts14 from "../blocks/cards/how-we-can-help/how-we-can-help.2.css?inline";
import headers1 from "../blocks/headers/landing-header/landing-header.css?inline";
import headers2 from "../blocks/headers/swooshy-header/swooshy-header.css?inline";
import forms from "../blocks/forms/contact.css?inline";
import linkCards1 from "../blocks/cards/button-card/button-card.css?inline";
import linkCards2 from "../blocks/charts/featured-visualization/featured-visualization.css?inline";
import linkCards3 from "../blocks/cards/linked-tile/linked-tile.css?inline";
import linkCards4 from "../blocks/cards/chart-card/chart-card.css?inline";
import linkCards5 from "../blocks/cards/linked-tiles-section/linked-tiles-section.css?inline";
import listing1 from "../blocks/navigation/article-listing/article-listing.css?inline";
import listing2 from "../blocks/navigation/asset-list/asset-list.css?inline";
import geoRelated from "../blocks/navigation/geo-relevant-related-content/geo-relevant-related-content.css?inline";
import interactiveCharts from "../blocks/charts/interactive-chart-wrapper/interactive-chart-wrapper.css?inline";
import icons from "../icons/icons.css?inline";
import css from "./site.css?inline";

// The stylesheets cut at their components' edges, joined in their old order (CSSMOVE-1).
const answer = answer1 + answer2 + answer3 + answer4 + answer5 + answer6 + answer7 + answer8 + answer9 + answer10 + answer11 + answer12 + answer13 + answer14 + answer15 + answer16 + answer17 + answer18 + answer19;
const charts = charts1 + charts2 + charts3 + charts4 + charts5 + charts6 + charts7 + charts8 + charts9;
const layout = layout1 + layout2;
const picker = picker1 + picker2;
const article = article1 + article2 + article3 + article4 + article5 + article6;
const basic = basic1 + basic2 + basic3 + basic4 + basic5 + basic6 + basic7;
const home = home1 + home2;
const basicCard = basicCard1 + basicCard2 + basicCard3 + basicCard4 + basicCard5 + basicCard6 + basicCard7 + basicCard8 + basicCard9;
const cards = cards1 + cards2 + cards3 + cards4 + cards5 + cards6;
const homeCards = homeCards1 + homeCards2 + homeCards3 + homeCards4 + homeCards5;
const linkCards = linkCards1 + linkCards2 + linkCards3 + linkCards4 + linkCards5;
const guide = guide1 + guide2 + guide3 + guide4 + guide5 + guide6 + guide7 + guide8 + guide9 + guide10 + guide11;
const headers = headers1 + headers2;
const carousels = carousels1 + carousels2 + carousels3 + carousels4 + carousels5 + carousels6 + carousels7 + carousels8 + carousels9 + carousels10 + carousels11 + carousels12 + carousels13 + carousels14 + carousels15 + carousels16 + carousels17 + carousels18 + carousels19;
const grid = grid1 + grid2 + grid3;
const listing = listing1 + listing2;
const modal = modal1 + modal2 + modal3 + modal4 + modal5 + modal6 + modal7 + modal8;
const parts = parts1 + parts2 + parts3 + parts4 + parts5 + parts6 + parts7 + parts8 + parts9 + parts10 + parts11 + parts12 + parts13 + parts14;
const lists = lists1 + lists2 + lists3 + lists4 + lists5 + lists6 + lists7 + lists8 + lists9;
const search = search1 + search2 + search3 + search4 + search5 + search6 + search7;
const videoHome = videoHome1 + videoHome2 + videoHome3 + videoHome4 + videoHome5 + videoHome6 + videoHome7;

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
export const siteCss = () => fontFaceCss() + withBreakpoints(css + chrome + answer + picker + richText + annotation + table + disclosure + pcmEntry + layout + chartLoad + charts + cards + newsletter + related + video + button + collapsible + basicCard + quiz + article + embeds + guides + grid + carousels + basic + home + homeCards + videoHome + guide + lists + search + calculator + modal + videoBanner + scrolly + parts + headers + forms + linkCards + listing + geoRelated + interactiveCharts + icons + motion + typeCss, config);

/** The faces the first screen needs, when they are here. */
export const fonts = () => preloadFonts();
