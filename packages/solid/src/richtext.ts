import type { RichTextBlock, RichTextDoc, RichTextMark, RichTextText } from "@cms/core";

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttribute = (text: string) => escape(text).replace(/"/g, "&quot;");

const open: Record<RichTextMark["type"], (mark: RichTextMark) => string> = {
  bold: () => "<strong>",
  italic: () => "<em>",
  code: () => "<code>",
  link: (mark) => `<a href="${escapeAttribute(mark.attrs?.href ?? "")}">`,
};
const close: Record<RichTextMark["type"], string> = { bold: "</strong>", italic: "</em>", code: "</code>", link: "</a>" };

function inlineHtml(content: readonly RichTextText[] = []): string {
  return content
    .map((node) => {
      const marks = node.marks ?? [];
      return marks.map((mark) => open[mark.type](mark)).join("") + escape(node.text) + [...marks].reverse().map((mark) => close[mark.type]).join("");
    })
    .join("");
}

/** HTML for a rich text document, for an editable surface. */
export function docToHtml(doc: RichTextDoc | undefined): string {
  return (doc?.content ?? [])
    .map((block) => {
      const tag = block.type === "heading" ? ((block.attrs?.level ?? 2) >= 3 ? "h3" : "h2") : "p";
      return `<${tag}>${inlineHtml(block.content)}</${tag}>`;
    })
    .join("");
}

const markOf: Record<string, RichTextMark["type"]> = { STRONG: "bold", B: "bold", EM: "italic", I: "italic", CODE: "code", A: "link" };
const sameMarks = (a: readonly RichTextMark[], b: readonly RichTextMark[]) => JSON.stringify(a) === JSON.stringify(b);

function inlineFrom(node: Node, marks: RichTextMark[], out: RichTextText[]): void {
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      const text = child.nodeValue ?? "";
      const last = out.at(-1);
      if (!text) continue;
      if (last && sameMarks(last.marks ?? [], marks)) last.text += text;
      else out.push({ type: "text", text, ...(marks.length > 0 ? { marks: [...marks] } : {}) });
    } else if (child.nodeType === 1) {
      const element = child as HTMLElement;
      if (element.tagName === "BR") continue;
      const type = markOf[element.tagName];
      const mark: RichTextMark | undefined = type ? (type === "link" ? { type, attrs: { href: element.getAttribute("href") ?? "" } } : { type }) : undefined;
      inlineFrom(element, mark && !marks.some((existing) => existing.type === mark.type) ? [...marks, mark] : marks, out);
    }
  }
}

/**
 * Reads a rich text document back from edited DOM. Paragraphs and headings become blocks, and
 * strong/em/code/a become marks; anything else contributes its text. Loose text becomes a paragraph.
 */
export function elementToDoc(root: HTMLElement): RichTextDoc {
  const content: RichTextBlock[] = [];
  let loose: RichTextText[] = [];
  const flush = () => {
    if (loose.length > 0) content.push({ type: "paragraph", content: loose });
    loose = [];
  };
  for (const child of root.childNodes) {
    const element = child.nodeType === 1 ? (child as HTMLElement) : undefined;
    const heading = element ? /^H([1-6])$/.exec(element.tagName) : null;
    if (element && (heading || element.tagName === "P" || element.tagName === "DIV")) {
      flush();
      const inline: RichTextText[] = [];
      inlineFrom(element, [], inline);
      content.push(heading ? { type: "heading", attrs: { level: Number(heading[1]) }, content: inline } : { type: "paragraph", content: inline });
    } else {
      const holder = document.createDocumentFragment();
      holder.append(child.cloneNode(true));
      inlineFrom(holder, [], loose);
    }
  }
  flush();
  return { type: "doc", content };
}
