/**
 * Elements that take a type style without a class of their own (SHARE-1): rich text's own elements, a stored size,
 * the page itself and the editor's stand-in. Each is listed under its style and gets it in the type stylesheet
 * (css.ts), the only one that reads the type tokens. An entry with `only` takes those properties of the style.
 */
export type TypeUse = string | { selector: string; only: readonly string[]; at?: "md" | "lg" };

const RICH = ":where(.cms-rich-text, .uf-rich-text)";

/**
 * Rules that take part of a style, each set against live's markup (M48). Where live gives the whole style, the element
 * carries the class instead, as live's does.
 */
const partial: Readonly<Record<string, readonly TypeUse[]>> = {
  // Live's .button class: cta-text's 14 px at 500, on its own 145% line. Live's Button component adds cta-text after it.
  "cta-text": [
    { selector: ".uf-btn", only: ["font-size", "font-weight"] },
    // The footer's "button button-primary", the callout's phone-only "button button-secondary", the topic filters'
    // "button button-secondary", the header's Subscribe ("button button-primary"): .button, no cta-text.
    { selector: ".uf-button", only: ["font-size", "font-weight"] },
    { selector: ".uf-callout-more", only: ["font-size", "font-weight"] },
    { selector: ".uf-filter", only: ["font-size", "font-weight"] },
    { selector: ".uf-subscribe", only: ["font-size", "font-weight"], at: "lg" },
    // The guide's Jump to: "button button-secondary-on-white", no cta-text.
    { selector: ".uf-jump summary", only: ["font-size", "font-weight"] },
  ],
  // The headline's Explore is Tailwind's text-sm (14 px on 20 px) and font-medium, not a type style: body-sm's size.
  "body-sm": [{ selector: ".uf-headline-explore", only: ["font-size"] }],
  // Rich text with overrideBodyStyle and no class: the page's own 16 px on 1.5 at 400, body-md's size and line height.
  "body-md": [
    { selector: ".uf-mention-quote", only: ["font-size", "line-height"] },
    // A heading in rich text is the page's own type, as live's: only its paragraphs and list items are large
    // (rich-text.module.css, .richTextLarge > p), and Tailwind's preflight gives headings no size of their own.
    { selector: `${RICH} :where(h1, h2, h3, h4, h5, h6)`, only: ["font-size", "line-height"] },
    { selector: ".uf-scrolly-body", only: ["font-size", "line-height", "letter-spacing"] },
  ],
};

const listed: Readonly<Record<string, readonly TypeUse[]>> = {
  "body-md": [
    "body",
    // A featured video's stored description.
    ".uf-featured-video-description :is(p, span)",
    // A button card's stored description paragraphs.
    ".uf-button-card-description :where(p)", `${RICH} :where(span[style*="--text-large"])`, { selector: '.cms-rich-text > p:has(span[style*="--text-"])', only: ["font-size", "font-weight", "line-height"] }],
  "body-lg": [
    RICH,
    // A list's stored subheading, and a number card's description on an answer page: live's answers page sets its rich
    // text body-lg by a parent selector (text-styles.module.css, .builderWrapper .builder-text), over the card's body-md.
    ".uf-index-subheading p",
    '.uf-answer .uf-basic-card[data-type="numberlarge"] .uf-basic-card-description', `${RICH} :where(span[style*="--text-huge"])`],
  "body-sm": [
    // A code block in rich text (PROSE-3): body-sm's size and line, in the mono face.
    { selector: `${RICH} :where(pre)`, only: ["font-size", "line-height"] },
    // An explainer's update line is one size throughout: live's explainer page sets it by a parent selector
    // (explanser.module.css, .explanserPage .date-updated span); the status takes no prop for it.
    ".uf-answer[data-explainer] .uf-update-text :is(time, span)",
    // The side PCM's question: body-sm's size and weight on headlines-md's line height (pcm-entry).
    { selector: '.uf-pcm[data-variant="aside"] .uf-pcm-question', only: ["font-size", "font-weight"] },
    ".cms-placeholder",
    // Live's "text-sm badge-text": badge-text has no size of its own, and text-sm is a size, not a type style.
    { selector: '.uf-answer-card-pre, .uf-answer-card-sources, .uf-guide-card-pre, .uf-basic-card[data-type="highlighted"] .uf-basic-card-title', only: ["font-size"] }, `${RICH} :where(span[style*="--text-small"])`, `${RICH} :where(table)`],
  // A code block's language, its label (PROSE-3).
  eyebrow: [`${RICH} :where(pre[data-language])::before`],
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
