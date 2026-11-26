import type { Block } from "@cms/core";

type Styles = NonNullable<Block["styles"]>;

/**
 * The components the live site draws inside Builder's block wrapper (a `.builder-block` with the block's stored styles,
 * whose one child is the component), as the recorded pages' markup shows. Builder's own containers (Box, Columns,
 * fragments) and its Image aren't here: their block is the element itself, or draws more than one child.
 */
export const LIVE_WRAPPED = new Set([
  "Accordion List", "AnimatedHeadlineRotation", "AnswerCarousel", "Archive", "ArticleListing", "AutoplayCarousel",
  "BasicHeader", "BasicInlineNewsletter", "BasicPageNewsletterAsk", "BigNumber", "BigNumberGroup", "BrandRefreshWrapper",
  "Breadcrumb", "CardLockup", "Chart wrapper", "ChartCard", "CollapsibleSection", "ContentModal", "Datawrapper",
  "DividerBlock", "DotCarousel", "GuideSectionWrapper", "GuideTileGrid", "HowWeCanHelp", "IconTitle",
  "InlineNewsletterCollapsed", "InlineNewsletterHighlight", "InteractiveChartWrapper", "LayoutGrid", "LinkedTilesSection",
  "PhotoBanner", "RawHtml", "RichText", "SectionIntro", "SourcesOnFooter", "Table", "TrustModule", "VideoBanner",
  "VideoPlayerCTA", "VideoPlayerModal",
]);

/** A root's own display, where a stored flex has to undo a stored none at a narrower width. */
const OWN_DISPLAY: Readonly<Record<string, string>> = { RichText: "block" };

/** The widths a stored style applies from, narrowest first; a state (hover and the like) isn't handled. */
const WIDTH_ORDER: Readonly<Record<string, number>> = { "": 0, md: 1, lg: 2 };

const rawOf = (value: unknown) => (typeof value === "object" && value !== null && "raw" in value ? String((value as { raw: unknown }).raw).trim() : undefined);
const isFlex = (value: unknown) => typeof value === "object" && value !== null && "raw" in value && /^(inline-)?flex$/.test(String((value as { raw: unknown }).raw).trim());

/**
 * A stand-in for live's wrapper (DECISIONS 0166). There, a stored flex display with no direction makes the wrapper a
 * row whose one item is the component, sized to its content; here the styles are the component's own, so that row
 * would lay out the component's parts. Its root takes the item's size instead, and keeps its own display.
 */
export function liveWrapperStyles(block: Block): Block["styles"] {
  const styles = block.styles;
  if (!styles || !LIVE_WRAPPED.has(block.type)) return styles;
  const conditions = Object.values(styles);
  if (!conditions.some((map) => isFlex(map.display)) || conditions.some((map) => map["flex-direction"])) return styles;
  if (conditions.some((map) => Object.entries(map).some(([property, value]) => WRAPPER_BOX.test(property) && !DRAWS_NOTHING.test(rawOf(value) ?? "")))) return styles;
  if (Object.keys(styles).some((condition) => !(condition in WIDTH_ORDER))) return styles;
  const at = (want: (display: string | undefined) => boolean) => Object.entries(styles).filter(([, map]) => want(rawOf(map.display))).map(([condition]) => WIDTH_ORDER[condition]!);
  const hides = Math.min(...at((display) => display === "none")) < Math.max(...at((display) => display !== undefined && display.endsWith("flex")));
  const own = OWN_DISPLAY[block.type];
  if (hides && !own) return styles;
  const out: Styles = {};
  for (const [condition, map] of Object.entries(styles)) {
    const display = rawOf(map.display);
    if (display === undefined || display === "none") {
      out[condition] = map;
      continue;
    }
    if (!isFlex(map.display)) return styles;
    const rest = { ...map };
    delete rest.display;
    out[condition] = { ...rest, ...(hides ? { display: { raw: own! } } : {}), width: { raw: "fit-content" } };
  }
  return out;
}

/**
 * What live draws on the full-width wrapper and not on the component: a block that stores one is left as it is, as
 * shrinking its root would shrink these too (a top border drawn 838 px where live's runs 1120).
 */
const WRAPPER_BOX = /^(padding|border|background|box-shadow|outline|width|min-width|align-items|align-content|justify-content|justify-items)/;
const DRAWS_NOTHING = /^(none|0|0px|transparent|unset|initial|normal|auto)$/;
