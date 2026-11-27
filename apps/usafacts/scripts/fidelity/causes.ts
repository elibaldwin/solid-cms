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

/** What an entry the list ends with is given where it wasn't looked into (v8.38): an honest remainder, not a reason. */
export const NOT_LOOKED = "Not looked into.";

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
  // FID-20 and FID-21: where a block's place differs, read at the block whose height differs first ("height"), or at
  // the entry itself ("offset", "in <parent> after <block>"). A step under 8 px isn't listed (v8.38).
  { component: "Flourish Embed", kind: "height", cause: "Live's Flourish frames are sized by Flourish's own script once the chart draws; this build draws each at the heights stored for it by width, so a chart taller or shorter on live moves what follows." },
  { component: "Chart wrapper", kind: "height", paths: ["/articles/how-does-marriage-vary-by-state", "/me"], cause: "The chart holds a Flourish frame, which Flourish's script sizes on live and the stored heights size here." },
  { component: "between", kind: "height", paths: ["/government-spending"], at: /only here: FlourishLive/, cause: "The page's FlourishLive draws only through Flourish's script on live, which drew nothing in the recording; this build draws its frame at the stored height." },
  { component: "Datawrapper", kind: "height", cause: "Datawrapper's own script sizes its frame on live once the chart draws; this build draws it at the height the chart's stored embed asks for." },
  { component: "Datawrapper", kind: "offset", paths: ["/articles/obesity-rate-nearly-triples-united-states-over-last-50-years"], cause: "Live's carousel had moved on a slide when it was read." },
  { component: "Answer Card", kind: "offset", paths: ["/reports/state-of-the-union-2025"], cause: "Live's carousel had moved on a slide when it was read." },
  { component: "Chart wrapper", kind: "offset", paths: ["/articles/how-does-marriage-vary-by-state"], at: /in AutoplayCarousel/, cause: "Live's carousel had moved on a slide when it was read." },
  { component: "RelatedPagesByCategory", kind: "height", cause: "The lists are chosen by meaning here and by live's own query there (REL-1): other cards, titles of other lengths." },
  { component: "RelatedPages", kind: "height", cause: "The lists are chosen by meaning here and by live's own query there (REL-1): other cards, titles of other lengths." },
  { component: "RelatedPagesBrandArticles", kind: "height", cause: "Live builds the list from its own fetch, newer than the export: other articles, titles of other lengths." },
  { component: "before", kind: "height", at: /only here: RelatedPagesByCategory; only live: Fragment/, cause: "Live places these related pages through a symbol (other block ids, so they don't pair), and its list comes from its own query (REL-1)." },
  { component: "between", kind: "height", at: /only here: RelatedPagesByCategory; only live: Fragment/, cause: "Live places these related pages through a symbol (other block ids, so they don't pair), and its list comes from its own query (REL-1)." },
  { component: "GridItem", kind: "height", at: /only here: RelatedPagesByCategory; only live: Fragment/, cause: "Live places these related pages through a symbol (other block ids, so they don't pair), and its list comes from its own query (REL-1)." },
  { component: "shell:footer", kind: "offset", paths: ["/elections"], cause: "The page ends in a list chosen by meaning here and by live's query there (REL-1); this build's ends in its See all link." },
  { component: "shell:footer", kind: "offset", paths: ["/research-and-initiatives/reports/america-in-facts-2025"], cause: "This build ends the page in a related pages list live's query leaves empty (REL-1); live ends in its carousel." },
  { component: "shell:footer", kind: "offset", paths: ["/just-the-facts"], cause: "The video series is drawn on its ground down to the footer here; its text ends, and the footer starts, where live's do." },
  { component: "GridItem", kind: "height", at: /only here: PCMEntry/, cause: "Live draws PCMEntry only where PostHog's flag says so (pcm-entry.tsx: nothing unless the flag is off); this build draws it." },
  { component: "between", kind: "height", at: /only here: PCMEntry/, cause: "Live draws PCMEntry only where PostHog's flag says so (pcm-entry.tsx: nothing unless the flag is off); this build draws it." },
  { component: "ScrollyTelling", kind: "height", cause: "Live's scrollytelling fault (text drawn over the chart) isn't copied (PROSE-5): this build gives each step its own room." },
  { component: "before", kind: "height", paths: ["/articles/ask-an-analyst/bls-revisions"], at: /only live: RawHtml/, cause: "Live draws a Typeform survey from its raw HTML; this build doesn't load the outside script (QUIET-2)." },
  { component: "Group", kind: "height", paths: ["/data-we-depend-on"], at: /only live: RawHtml/, cause: "Live draws a Common Ninja widget from its raw HTML; this build doesn't load the outside script (QUIET-2)." },
  { component: "PhotoBanner", kind: "height", paths: ["/data-we-depend-on"], cause: "Live's banner holds a Common Ninja widget from raw HTML, which this build doesn't load (QUIET-2)." },
  { component: "between", kind: "height", paths: ["/articles/how-much-does-the-government-spend-on-medicare"], at: /only live: Missing symbol/, cause: "Live draws a symbol the export doesn't hold; this build keeps a marker that draws nothing on the page." },
  { component: "Interactive Inflation Calculator", kind: "height", cause: "Live's page is newer than the export: it is built from the date picker and item selector blocks, with charts; this build draws the export's older calculator." },
  { component: "SpotlightArticle", kind: "height", cause: "Live's spotlights are newer than the export (other copy) and hold Flourish frames, which live's script sizes." },
  { component: "BasicCard", kind: "height", paths: ["/articles/ask-an-analyst/the-clock-on-congressional-sessions-analyst-notes"], cause: "Live draws 32 px between the card's two paragraphs, which the export stores with nothing between, and live's recorded HTML doesn't hold the card: where it comes from can't be read." },
  { component: "Image", kind: "height", paths: ["/articles/ask-an-analyst/the-clock-on-congressional-sessions-analyst-notes"], cause: "Builder's image box takes its stored aspect ratio; the import leaves that ratio out (option.dropped.Image), so the picture's box is its own shape." },
  { component: "AnimatedHeadlineRotation", kind: "height", cause: "The rotating headline was on another word, of another length, when each side was read." },
  { component: "CustomGuideTile", kind: "height", paths: ["/newsletter-signup"], cause: "Live reads the stored string \"false\" for the grid's sideways phone layout as on (its input's default is the string 'false'), so its tile is 90% wide; this build reads it as it was meant, off." },
  { component: "RichText", kind: "height", paths: ["/mcp"], cause: "A pasted code block has this build's own look (PROSE-3), with its padding and label, not live's pasted one." },
  { component: "RichText", kind: "height", paths: ["/claude-connector"], cause: "Text keeps this build's consistent sizes (v8.38, section 2 row 30): live's pasted steps carry inline line heights of their own." },
  { component: "between", kind: "height", paths: ["/mcp", "/claude-connector"], at: /only here: Box; only live: Fragment/, cause: NOT_LOOKED },
  { component: "GridItem", kind: "height", paths: ["/claude-connector"], at: /only here: Box; only live: Fragment/, cause: NOT_LOOKED },
  { component: "between", kind: "height", paths: ["/the-viz-lab"], cause: NOT_LOOKED },
  { component: "shell:footer", kind: "offset", paths: ["/the-viz-lab"], cause: NOT_LOOKED },
  { component: "between", kind: "height", paths: ["/research-and-initiatives/reports/america-in-facts-2025"], at: /only here: RelatedPages/, cause: "This build draws a related pages list here that live's query leaves empty (REL-1)." },
  { component: "between", kind: "height", paths: ["/articles/how-many-americans-have-been-impeached"], cause: NOT_LOOKED },
  { component: "GridItem", kind: "height", paths: ["/education/school-stats"], cause: NOT_LOOKED },
  { component: "GridItem", kind: "height", paths: ["/just-the-facts/do-you-qualify/cash"], cause: NOT_LOOKED },
  { component: "Columns", kind: "height", cause: NOT_LOOKED },
  { component: "LinkedGuideTile", kind: "offset", paths: ["/economy"], cause: NOT_LOOKED },
  { component: "LinkedGuideTile", kind: "height", paths: ["/economy"], cause: NOT_LOOKED },
  { component: "shell:sources", kind: "offset", paths: ["/answers/what-is-the-income-of-a-us-household/county/suffolk-city-va", "/answers/what-is-the-income-of-a-us-household/county/petersburg-city-va", "/answers/what-is-the-income-of-a-us-household/county/williamsburg-city-va"], cause: "Live's answer shell adds its own Keep exploring list on these pages (useRelatedPages, drawn outside the blocks); this build draws the page's blocks only." },
  { component: "shell:sources", kind: "offset", cause: NOT_LOOKED },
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
