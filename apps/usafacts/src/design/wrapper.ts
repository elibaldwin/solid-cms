import { HIDDEN_PROPERTY, type Block } from "@cms/core";

type Styles = NonNullable<Block["styles"]>;

/**
 * The components the live site draws inside Builder's block wrapper (a `.builder-block` with the block's stored styles,
 * whose one child is the component), as the recorded pages' markup shows; Builder's Columns draws its `.builder-columns`
 * inside its block the same way. Builder's Box and fragments aren't here (their block is the element itself), nor its
 * Image, which draws more than one child.
 */
export const LIVE_WRAPPED = new Set([
  "Accordion List", "AnimatedHeadlineRotation", "AnswerCarousel", "Archive", "ArticleListing", "AutoplayCarousel",
  "BasicHeader", "BasicInlineNewsletter", "Columns", "BasicPageNewsletterAsk", "BigNumber", "BigNumberGroup",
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
/** A condition's display, where a block hidden for a width's range (as the import stores display: none) is "none". */
const displayOf = (map: Styles[string]) => (HIDDEN_PROPERTY in map ? "none" : rawOf(map.display));
const isFlex = (value: unknown) => typeof value === "object" && value !== null && "raw" in value && /^(inline-)?flex$/.test(String((value as { raw: unknown }).raw).trim());

/**
 * Components whose live markup sets its own class over the block's, so their stored styles never draw there: in every
 * recorded page, none of these blocks' elements carries its stored-style class (a logo band's stored padding, 32 px).
 */
const LIVE_DROPS_STYLES = new Set(["LogoContainer", "Callout"]);

/**
 * Where a stored column was measured to draw differently from live's (FINDINGS, MATCH-4); another component takes the
 * column case once it is measured to.
 */
const COLUMN_MEASURED = new Set(["Columns"]);

/**
 * A stand-in for live's wrapper (DECISIONS 0166). On a component live wraps, a stored flex layout is the wrapper's
 * layout of its only child and never reaches the component's own parts; what it does to that child is what is drawn
 * here. A row (no direction) sizes the child to its content: the root is fit-content, keeping its own display. A column
 * that stretches, or says nothing of alignment, has the child fill the width: for the root, nothing at all. A column
 * aligned any other way isn't decided, and is left as stored.
 */
export function liveWrapperStyles(block: Block): Block["styles"] {
  if (LIVE_DROPS_STYLES.has(block.type)) return undefined;
  const styles = block.styles;
  if (!styles || !LIVE_WRAPPED.has(block.type)) return styles;
  const conditions = Object.values(styles);
  // A stored block display is the wrapper's own, and never reaches the component: the root keeps its own display (a
  // listing's row, its arrow beside its text). Where the block also hides at a width, it is left as stored.
  if (conditions.some((map) => rawOf(map.display) === "block") && !conditions.some((map) => displayOf(map) === "none")) {
    return Object.fromEntries(Object.entries(styles).map(([condition, map]) => {
      const rest = { ...map };
      if (rawOf(rest.display) === "block") delete rest.display;
      return [condition, rest];
    }));
  }
  if (!conditions.some((map) => isFlex(map.display))) return styles;
  if (Object.keys(styles).some((condition) => !(condition in WIDTH_ORDER))) return styles;
  const directions = new Set(conditions.map((map) => rawOf(map["flex-direction"])).filter((direction) => direction !== undefined));
  const kind = directions.size === 0 ? "row" : directions.size === 1 && directions.has("column") ? "column" : undefined;
  if (!kind) return styles;
  if (kind === "column" && (!COLUMN_MEASURED.has(block.type) || conditions.some((map) => map["align-items"] && rawOf(map["align-items"]) !== "stretch"))) return styles;
  // A column's child fills the wrapper, so what the wrapper would draw (padding, a background) draws the same on the root.
  const wrapperBox = (property: string) => kind === "row" && WRAPPER_BOX.test(property);
  if (conditions.some((map) => Object.entries(map).some(([property, value]) => wrapperBox(property) && !DRAWS_NOTHING.test(rawOf(value) ?? "")))) return styles;
  const at = (want: (display: string | undefined) => boolean) => Object.entries(styles).filter(([, map]) => want(displayOf(map))).map(([condition]) => WIDTH_ORDER[condition]!);
  const hides = Math.min(...at((display) => display === "none")) < Math.max(...at((display) => display !== undefined && display.endsWith("flex")));
  const own = OWN_DISPLAY[block.type];
  if (hides && !own) return styles;
  const out: Styles = {};
  for (const [condition, map] of Object.entries(styles)) {
    const display = displayOf(map);
    if (display !== undefined && display !== "none" && !isFlex(map.display)) return styles;
    const rest = { ...map };
    delete rest["flex-direction"];
    if (kind === "column") delete rest["align-items"];
    if (display === undefined || display === "none") {
      out[condition] = rest;
      continue;
    }
    delete rest.display;
    out[condition] = { ...rest, ...(hides ? { display: { raw: own! } } : {}), ...(kind === "row" ? { width: { raw: "fit-content" } } : {}) };
  }
  return out;
}

/**
 * What live draws on the full-width wrapper and not on the component: a row that stores one is left as it is, as
 * shrinking its root would shrink these too (a top border drawn 838 px where live's runs 1120).
 */
const WRAPPER_BOX = /^(padding|border|background|box-shadow|outline|width|min-width|align-items|align-content|justify-content|justify-items)/;
const DRAWS_NOTHING = /^(none|0|0px|transparent|unset|initial|normal|auto)$/;
