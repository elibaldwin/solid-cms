import type { RichTextDoc, RichTextNode } from "../schema/fields";

/** The kinds of node a rich text document may hold. */
export const RICH_NODES = ["paragraph", "heading", "bulletList", "orderedList", "listItem", "blockquote", "codeBlock", "horizontalRule", "hardBreak", "image", "embed", "text"] as const;
export const RICH_MARKS = ["bold", "italic", "code", "strike", "link"] as const;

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

export const emptyRichText = (): RichTextDoc => ({ type: "doc", content: [] });
