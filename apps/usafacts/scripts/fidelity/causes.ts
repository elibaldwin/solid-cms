// FID-18, M48: why a difference inside a block is left as it is. Each entry names what it covers (a component, and
// where it is: pages, the place the gap is read at, the kind) and the cause, so the report can show each difference
// beside its cause and list the ones that have none. A difference that is ours is fixed rather than written here.

export interface Cause {
  component: string;
  /** The sample pages it covers; all, when absent. */
  paths?: readonly string[];
  /** The place the difference is read at ("above \"…\"", "bottom", the look's words); any, when absent. */
  at?: RegExp;
  /**
   * "offset": a block placed differently in its parent (FID-20), read at "in <parent> after <block>". "height": the
   * block a difference in height starts at, which places the blocks after it, read at what only one side draws in it
   * ("only here: …; only live: …").
   */
  kind?: "gap" | "ground" | "border" | "radius" | "offset" | "height";
  cause: string;
}

export const CAUSES: readonly Cause[] = [
  // Live's content is newer than the export, or chosen otherwise.
  {
    component: "RelatedPagesByCategory",
    kind: "ground",
    at: /^US$/,
    cause: "Live draws an answer card's place as a chip in its title (article-card.module.css, #page-selector); this build does too, where it lists the card. The cards live lists here, this build doesn't: its lists are chosen by meaning (REL-1).",
  },
  {
    component: "RelatedPagesByCategory",
    paths: ["/elections"],
    kind: "ground",
    cause: "Live's picture isn't in its recording, so live draws the grey placeholder.",
  },
  {
    component: "RelatedPagesByCategory",
    kind: "gap",
    cause: "The lists are chosen by meaning here and by live's own query there (REL-1), so the cards, their titles and pictures differ.",
  },
  {
    component: "RelatedPagesBrandArticles",
    cause: "Live builds the list from its own fetch, newer than the export: other articles, and a Featured label on one.",
  },
  {
    component: "shell:sources",
    cause: "Live lists a page's agencies in the order Builder's API returns their datasets (footer-sources.fetch.ts), not the page's; the hairline is under the first agency on both sides.",
  },
  {
    component: "VideoSeries",
    paths: ["/debate"],
    cause: "Live's series is newer than the export and holds its videos in another order (13:32 last, at the carousel's far end; 17:21 first), so the reads of two cards' stills and badges cross.",
  },
  {
    component: "shell:parent-guides",
    cause: "This build lists a guide live's list doesn't (\"The drug abuse and addiction crisis\", 5 articles), whose pill has no partner.",
  },
  {
    component: "Interactive Inflation Calculator",
    cause: "Live's page is newer than the export: it is built from the date picker and item selector blocks, with charts; the export's page holds the older calculator, which this build draws.",
  },
  {
    component: "SpotlightArticle",
    cause: "Live's spotlights are newer than the export (other copy, a title the export's card lacks) and hold Flourish frames, which live's script sizes.",
  },
  {
    component: "AutoplayCarousel",
    kind: "ground",
    cause: "Live's carousel had moved on a slide when it was read.",
  },
  // Live's own scripts and third-party embeds.
  {
    component: "Chart wrapper",
    cause: "A Flourish frame's height is what Flourish's script gives it as it runs: live's recording holds its starting height (575 px) or, off the screen in a carousel, none yet; this build sizes the frame from the chart's recorded shape.",
  },
  {
    component: "ScrollyTelling",
    cause: "Live sizes the sticky chart and the last step in script: innerHeight less parseInt(--header-height) less its padding, and parseInt(\"5.4375rem\") is 5, so live takes 5 px for the header where this build's CSS takes its 87. A fault of live's, not copied (PROSE-5).",
  },
  {
    component: "PhotoBanner",
    cause: "The banner holds a Common Ninja widget's code, a third-party script this build doesn't run; live draws its empty box with the 32 px gap before it.",
  },
  {
    component: "GridItem",
    paths: ["/data-we-depend-on"],
    cause: "It follows the photo banner above, 38 px taller on live for the Common Ninja widget's gap.",
  },
  {
    component: "PeakabooCollapse",
    cause: "The letter's signature is a pasted image with margin-top: 48px inline, which the import doesn't keep; the box's foot follows it.",
  },
  {
    component: "state:collapsible",
    paths: ["/just-the-facts/do-you-qualify/cash"],
    at: /Reflects total enrollment/,
    cause: "The chart is a Datawrapper frame: live draws it from its recording, and this build shows its still from Datawrapper's CDN, which isn't called (no live service is), so it draws nothing there.",
  },
  {
    component: "state:collapsible",
    paths: ["/just-the-facts/do-you-qualify/education"],
    cause: "Live keeps a paginated chart's other pages drawn at opacity 0 over the first (chart-paginator.tsx), so the read finds their frames and words; this build hides them, so these pair with other items.",
  },
  {
    component: "state:chart-described",
    paths: ["/answers/what-is-the-income-of-a-us-household/county/suffolk-city-va"],
    cause: "The chart is a Datawrapper frame live draws from its recording (174 px); this build shows its still from Datawrapper's CDN, which isn't called.",
  },
  {
    component: "state:chart-described",
    paths: ["/articles/ask-an-analyst/bls-revisions"],
    cause: "Live's overlay draws no chart (its frame isn't loaded in the recording), so its text column has the room; this build draws the chart's picture beside it.",
  },
  // Stored text the import reads otherwise.
  {
    component: "RichText",
    paths: ["/mcp"],
    cause: "A pasted code block is drawn in this site's own code look (PROSE-3): its ground, hairline and corners are the site's tokens, on the block itself, not the pasted colors on a box around it.",
  },
  {
    component: "RichText",
    paths: ["/claude-connector"],
    cause: "A pasted heading's span carries line-height: 36px inline, which the import doesn't keep.",
  },
  {
    component: "RichText",
    paths: ["/just-the-facts/do-you-qualify/cash"],
    at: /9m/,
    cause: "This copy of the card stores its size inline (font-size: 0.875rem) where the others use Quill's class; the import reads sizes from Quill's classes (one such size in the export).",
  },
  {
    component: "RichText",
    at: /Education and health services/,
    cause: "Live's rich text keeps the stored white space (pre-wrap), so a newline between two blocks is a line; the read skips that whitespace-only line, and this build places the list 60 px below, as live does.",
  },
  {
    component: "BasicCard",
    at: /end_time/,
    cause: "Live draws 32 px between the card's two paragraphs at both widths, but the export stores them with nothing between (no white space, no empty paragraph), and live's recorded HTML doesn't hold the card: where live's 32 px comes from can't be read from what was recorded.",
  },
  {
    component: "HighlightQuote",
    cause: "Live's logo keeps its natural 340 px height on that 304 px panel and is cropped; this build fits it to the panel, which on every other page is what live shows.",
  },
  {
    component: "state:how-we-can-help",
    cause: "The opened tab lists live's trending pages, newer than the export: other titles, one a line longer, which moves the row under them.",
  },
  {
    component: "shell:banner",
    paths: ["/articles/state-union-words-facts-data"],
    cause: "Live's trail is a line of the body face holding the mono eyebrow links inline (breadcrumb.tsx), and the two faces' baselines make it 3 to 4 px taller than its 28 px line; this build's trail is that 28 px. Built live's way it came out 4 px short instead on every answer banner (65 differences against this one), so it stays.",
  },
  // Not built.
  {
    component: "AssetList",
    cause: "Live offers \"Download all\" (a zip of the item's files, built in the browser) before the files; this build doesn't have that button yet.",
  },
];

/** The cause written for a difference, if any; a block's place takes only a cause written for places. */
export function causeOf(entry: { component: string; kind: string; at: string; path: string }): string | undefined {
  return CAUSES.find((cause) => cause.component === entry.component && (cause.kind ? cause.kind === entry.kind : entry.kind !== "offset" && entry.kind !== "height") && (!cause.paths || cause.paths.includes(entry.path)) && (!cause.at || cause.at.test(entry.at)))?.cause;
}
