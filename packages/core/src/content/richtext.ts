import type { HeadingLevel, RichTextDoc, RichTextMark, RichTextNode, RichTextStyleOptions } from "../schema/fields";
import { isCssColor } from "../style/color";
import { highlightThemeVar, tokenVar } from "../style/styles";
export { highlightThemeVar };

/** The kinds of node a rich text document may hold. */
export const RICH_NODES = ["paragraph", "heading", "bulletList", "orderedList", "listItem", "blockquote", "codeBlock", "horizontalRule", "hardBreak", "image", "embed", "text", "table", "tableRow", "tableHeader", "tableCell"] as const;
export const RICH_MARKS = ["bold", "italic", "code", "strike", "link", "underline", "superscript", "subscript", "textColor", "highlight", "textSize", "highlightTheme"] as const;

export const DEFAULT_HEADINGS: readonly HeadingLevel[] = [2, 3, 4];

/** How many steps a paragraph or heading may be set in (RT-6): Quill's eight. */
export const MAX_INDENT = 8;

/** The marks whose values are design tokens: the CSS each sets, and the field option naming its token group. */
export const DESIGN_MARKS = {
  textColor: { property: "color", option: "colors", label: "text color" },
  highlight: { property: "background-color", option: "highlights", label: "highlight" },
  textSize: { property: "font-size", option: "sizes", label: "text size" },
} as const satisfies Record<string, { property: string; option: keyof RichTextStyleOptions; label: string }>;
export type DesignMark = keyof typeof DESIGN_MARKS;
export const isDesignMark = (type: string): type is DesignMark => type in DESIGN_MARKS;

const isCssSize = (value: string) => /^\d*\.?\d+(px|rem|em|%|pt)$/.test(value.trim());
/** Whether a legacy value can be written into a declaration as it is. */
export const isLegacyValue = (type: DesignMark, value: string) => (type === "textSize" ? isCssSize(value) : isCssColor(value));

/**
 * The declaration a design mark renders as: a token's custom property, never its value, or for a legacy value the
 * value as it was imported. Undefined for anything else.
 */
export function designMarkCss(mark: { type: string; attrs?: RichTextMark["attrs"] & { theme?: string } }): string | undefined {
  if (mark.type === "highlightTheme") return typeof mark.attrs?.theme === "string" && /^[\w-]+$/.test(mark.attrs.theme) ? `background-color:var(${highlightThemeVar(mark.attrs.theme)})` : undefined;
  if (!isDesignMark(mark.type)) return undefined;
  const { property } = DESIGN_MARKS[mark.type];
  if (typeof mark.attrs?.token === "string") return `${property}:var(${tokenVar(mark.attrs.token)})`;
  if (typeof mark.attrs?.legacy === "string" && isLegacyValue(mark.type, mark.attrs.legacy)) return `${property}:${mark.attrs.legacy.trim()}`;
  return undefined;
}

/**
 * The marks on a run of text in the order they are drawn, outermost first (MARK-1): a highlight inside everything else,
 * so it takes the size of the text it covers, as live nests its highlight inside the size's span. A theme's highlight
 * replaces a plain one on the same text, as live drops the color Quill writes beside a theme.
 */
export function drawnMarks<T extends { type: string }>(marks: readonly T[] | undefined): T[] | undefined {
  if (!marks) return undefined;
  const themed = marks.some((mark) => mark.type === "highlightTheme");
  const rank = (mark: T) => (mark.type === "highlightTheme" ? 1 : mark.type === "highlight" ? 2 : 0);
  return marks.filter((mark) => !(themed && mark.type === "highlight")).sort((a, b) => rank(a) - rank(b));
}

/** Every legacy value in a document: where an import kept a color or size that is in no design token (RT-2). */
export function legacyMarks(doc: RichTextDoc | undefined): { type: DesignMark; value: string; text: string }[] {
  const found: { type: DesignMark; value: string; text: string }[] = [];
  const walk = (node: RichTextNode) => {
    for (const mark of node.marks ?? []) if (isDesignMark(mark.type) && typeof mark.attrs?.legacy === "string") found.push({ type: mark.type, value: mark.attrs.legacy, text: node.text ?? "" });
    for (const child of node.content ?? []) walk(child);
  };
  for (const node of doc?.content ?? []) walk(node);
  return found;
}

/**
 * A link's address is refused if it would run script when followed. Everything else, relative or absolute, is the
 * author's business. Browsers drop spaces and control characters from a scheme, so they are dropped here first.
 */
export function safeHref(href: string): boolean {
  const squeezed = Array.from(href)
    .filter((char) => char.charCodeAt(0) > 32)
    .join("");
  return !/^(javascript|data|vbscript):/i.test(squeezed);
}

/** The text of a document with its formatting dropped, for summaries and search. */
export function richPlainText(doc: RichTextDoc | undefined): string {
  const parts: string[] = [];
  const walk = (node: RichTextNode) => {
    if (node.text) parts.push(node.text);
    for (const child of node.content ?? []) walk(child);
    if (node.type !== "text" && node.type !== "hardBreak" && parts.length > 0 && parts.at(-1) !== " ") parts.push(" ");
  };
  for (const node of doc?.content ?? []) walk(node);
  return parts.join("").trim();
}

/** Whether a document holds text: its plain text, trimmed, isn't empty, as live reads it (DESC-1). A paragraph of nothing or of spaces holds none. */
export const holdsText = (doc: { content?: readonly unknown[] } | undefined): boolean => richPlainText(doc as RichTextDoc | undefined) !== "";

export const emptyRichText = (): RichTextDoc => ({ type: "doc", content: [] });
