/**
 * Elements that take a type style without a class of their own (SHARE-1): rich text's own elements, a stored size,
 * the page itself and the editor's stand-in. Each is listed under its style and gets it in the type stylesheet
 * (css.ts), the only one that reads the type tokens. An entry with `only` takes those properties of the style.
 */
export type TypeUse = string | { selector: string; only: readonly string[]; at?: "md" | "lg" };

const RICH = ":where(.cms-rich-text, .uf-rich-text)";

/**
 * Rules that take part of a style, as they did before the classes: a button's cta-text size and weight, a caption's size
 * and line height. Kept as they were (SHARE-2), each one to set against live's own when its part is next worked on.
 */
const partial: Readonly<Record<string, readonly TypeUse[]>> = {
  "cta-text": [
    { selector: ".uf-button", only: ["font-size","font-weight"] },
    { selector: ".uf-callout-more", only: ["font-size","font-weight"] },
    { selector: ".uf-filter", only: ["font-size","font-weight"] },
    { selector: ".uf-icw-step", only: ["font-size","font-weight"] },
    { selector: ".uf-btn", only: ["font-size","font-weight"] },
    { selector: ".uf-btn.uf-btn-cta", only: ["line-height"] },
    { selector: ".uf-subscribe", only: ["font-size","font-weight"], at: "lg" },
  ],
  "body-sm": [
    { selector: ".uf-jump a", only: ["font-size","font-weight","letter-spacing"] },
    { selector: ".uf-spotlight-caption", only: ["font-size","line-height"] },
    { selector: ".uf-headline-explore", only: ["font-size"] },
    { selector: ".uf-jump-to a", only: ["font-size","font-weight","letter-spacing"] },
  ],
  "body-md": [
    { selector: ".uf-mention-quote", only: ["font-size","line-height"] },
    { selector: ".uf-scrolly-body", only: ["font-size","line-height","letter-spacing"] },
  ],
  "eyebrow": [
    { selector: ".uf-callout-pre", only: ["font-family","font-size","font-weight","line-height"] },
    { selector: ".uf-guide-tile-eyebrow", only: ["font-family","font-size","font-weight","line-height"] },
    { selector: ".uf-viz-lab-tag", only: ["font-family","font-size","font-weight","line-height"] },
  ],
  "body-lg": [
    { selector: ".uf-section-intro-description", only: ["font-size","font-weight","letter-spacing"] },
  ],
};

const listed: Readonly<Record<string, readonly TypeUse[]>> = {
  "body-md": [
    "body",
    // A featured video's stored description.
    ".uf-featured-video-description :is(p, span)",
    // A button card's stored description paragraphs.
    ".uf-button-card-description :where(p)", `${RICH} :where(span[style*="--text-large"])`, { selector: '.cms-rich-text > p:has(span[style*="--text-"])', only: ["font-size", "font-weight"] }],
  "body-lg": [
    RICH,
    // A list's stored subheading, and a number card's description on an answer page (by where the card is).
    ".uf-index-subheading p",
    '.uf-answer .uf-basic-card[data-type="numberlarge"] .uf-basic-card-description', `${RICH} :where(span[style*="--text-huge"])`],
  "body-sm": [
    // An explainer's update line is one size throughout (switched by the page's type, which the status doesn't know).
    ".uf-answer[data-explainer] .uf-update-text :is(time, span)",
    // The side PCM's question: body-sm's size and weight on headlines-md's line height (pcm-entry).
    { selector: '.uf-pcm[data-variant="aside"] .uf-pcm-question', only: ["font-size", "font-weight"] },
    ".cms-placeholder",
    // A video's length in its splash only (by where it is).
    ".uf-video-start .uf-video-duration",
    // Live's "text-sm badge-text": badge-text has no size of its own, and text-sm is a size, not a type style.
    { selector: '.uf-answer-card-pre, .uf-answer-card-sources, .uf-guide-card-pre, .uf-basic-card[data-type="highlighted"] .uf-basic-card-title', only: ["font-size"] }, `${RICH} :where(span[style*="--text-small"])`, `${RICH} :where(table)`],
  // The PCM badge: body-xs's size and weight on display-4's line height.
  "body-xs": [".tokens-value", { selector: ".uf-pcm-beta", only: ["font-size", "font-weight"] }],
  "body-bold-lg": [{ selector: `${RICH} :where(mark[data-highlight-theme="ANSWER"])`, only: ["font-weight"] }],
  "headlines-md": [{ selector: '.uf-pcm[data-variant="aside"] .uf-pcm-question', only: ["line-height"] }],
  "headlines-s": [{ selector: `${RICH} :where(th)`, only: ["font-weight"] }],
  // A list's stored headline; an article's rich text takes live's article headings (article.module.css).
  "display-2": [".uf-index-headline :is(p, h1, h2, h3, h4)", `${RICH} :where(span[style*="--text-display-2"])`, ".uf-article-body .cms-rich-text > h2"],
  "display-3": [`${RICH} :where(span[style*="--text-display-3"])`, ".uf-article-body .cms-rich-text > h3"],
  // A button card's stored title.
  "display-4": [".uf-button-card-title :where(p, h1, h2, h3, h4, h5, h6)", { selector: ".uf-pcm-beta", only: ["line-height"] }, `${RICH} :where(span[style*="--text-display-4"])`, ".uf-article-body .cms-rich-text > h4"],
  "display-0": [`${RICH} :where(span[style*="--text-display-0"])`],
  "display-1": [`${RICH} :where(span[style*="--text-display-1"])`],
};

/** Everything the type stylesheet gives besides the classes, by style. */
export const typeUses: Readonly<Record<string, readonly TypeUse[]>> = Object.fromEntries(
  [...new Set([...Object.keys(listed), ...Object.keys(partial)])].map((style) => [style, [...(listed[style] ?? []), ...(partial[style] ?? [])]]),
);
