import { withBreakpoints } from "@cms/core";
import config from "../../cms.config";
import { headings, tokens } from "../schema/tokens";
import { fontFaceCss, preloadFonts } from "./fonts";
import { typeUses, type TypeUse } from "./type-uses";
import answer from "../components/answer/answer.css?inline";
import picker from "../components/answer/picker.css?inline";
import table from "../blocks/charts/table/table.css?inline";
import disclosure from "../blocks/layout/dropdown-list/dropdown-list.css?inline";
import pcmEntry from "../blocks/text/pcm-entry/pcm-entry.css?inline";
import layout from "../components/answer/layout.css?inline";
import richText from "../blocks/text/rich-text/rich-text.css?inline";
import annotation from "../blocks/text/rich-text/annotation.css?inline";
import charts from "../components/answer/charts.css?inline";
import cards from "../components/cards/cards.css?inline";
import chrome from "../site/chrome.css?inline";
import newsletter from "../blocks/forms/newsletter.css?inline";
import related from "../blocks/navigation/related-pages/related-pages.css?inline";
import video from "../blocks/media/video/video.css?inline";
import collapsible from "../blocks/layout/read-more-section/read-more-section.css?inline";
import basicCard from "../components/cards/basic-card.css?inline";
import button from "../blocks/navigation/button/button.css?inline";
import quiz from "../blocks/forms/quiz/quiz.css?inline";
import article from "../components/article/article.css?inline";
import embeds from "../blocks/charts/embeds.css?inline";
import chartLoad from "../blocks/charts/load.css?inline";
import guides from "../blocks/cards/linked-guide-tile/linked-guide-tile.css?inline";
import grid from "../components/layout/grid.css?inline";
import carousels from "../components/layout/carousels.css?inline";
import basic from "../components/basic/basic.css?inline";
import home from "../components/basic/home.css?inline";
import homeCards from "../components/cards/home-cards.css?inline";
import videoHome from "../components/video/video-home.css?inline";
import guide from "../components/guide/guide.css?inline";
import lists from "../components/related/lists.css?inline";
import search from "../components/search/search.css?inline";
import calculator from "../blocks/forms/interactive-inflation-calculator/interactive-inflation-calculator.css?inline";
import modal from "../components/modal/modal.css?inline";
import motion from "../shared/motion.css?inline";
import videoBanner from "../blocks/media/video-banner/video-banner.css?inline";
import scrolly from "../blocks/charts/scrolly-telling/scrolly-telling.css?inline";
import parts from "../components/parts/parts.css?inline";
import headers from "../components/headers/headers.css?inline";
import forms from "../blocks/forms/contact.css?inline";
import linkCards from "../components/cards/link-cards.css?inline";
import listing from "../components/listing/listing.css?inline";
import geoRelated from "../blocks/navigation/geo-relevant-related-content/geo-relevant-related-content.css?inline";
import interactiveCharts from "../blocks/charts/interactive-chart-wrapper/interactive-chart-wrapper.css?inline";
import icons from "../icons/icons.css?inline";
import css from "./site.css?inline";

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
