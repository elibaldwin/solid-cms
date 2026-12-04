// Text the import keeps as the editor's HTML (a header's description, a page's methodology), as a rich text document:
// its paragraphs, its lists and its links. Spans and their colors are the text's own and go. With keepLines, the blank
// lines live's rich text draws (it keeps the stored white space, pre-wrap) stay: a <p><br></p>, and the newlines and
// <br>s between blocks, each a line.

type Inline = { type: "text"; text: string; marks?: { type: "link"; attrs: { href: string } }[] } | { type: "hardBreak" };
type Paragraph = { type: "paragraph"; content: Inline[] };
type List = { type: "bulletList" | "orderedList"; content: { type: "listItem"; content: Paragraph[] }[] };
export type HtmlDoc = { type: "doc"; content: (Paragraph | List)[] };

const LINK = /<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i;
const entities = (text: string) => text.replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const plain = (html: string) => entities(html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""));

function inline(html: string): Inline[] {
  const out: Inline[] = [];
  let rest = html;
  for (let link = LINK.exec(rest); link; link = LINK.exec(rest)) {
    const before = plain(rest.slice(0, link.index));
    if (before) out.push({ type: "text", text: before });
    const text = plain(link[2]!);
    if (text) out.push({ type: "text", text, marks: [{ type: "link", attrs: { href: entities(link[1]!) } }] });
    rest = rest.slice(link.index + link[0].length);
  }
  const after = plain(rest);
  if (after) out.push({ type: "text", text: after });
  return out;
}

const paragraph = (html: string): Paragraph | undefined => {
  const content = inline(html);
  return content.some((each) => each.type === "text" && each.text.trim()) ? { type: "paragraph", content } : undefined;
};

const BLANK: Paragraph = { type: "paragraph", content: [{ type: "hardBreak" }] };

/** The lines pre-wrap draws for what lies between two blocks when it holds no words: one per newline or <br>, and one
 *  for what follows the last of them, spaces included. */
function blankLines(between: string): number {
  const breaks = between.match(/\n|<br\s*\/?>/gi)?.length ?? 0;
  if (!breaks) return 0;
  const after = between.replace(/^[\s\S]*(\n|<br\s*\/?>)/i, "").replace(/<[^>]+>/g, "");
  return breaks + (after.length ? 1 : 0);
}

export function htmlDoc(html: unknown, options: { keepLines?: boolean } = {}): HtmlDoc | undefined {
  if (typeof html !== "string" || !html.trim()) return undefined;
  const content: HtmlDoc["content"] = [];
  const BLOCK = /<(ul|ol)[^>]*>([\s\S]*?)<\/\1>|<p[^>]*>([\s\S]*?)<\/p>/gi;
  let at = 0;
  const loose = (text: string) => {
    const each = paragraph(text);
    if (each) content.push(each);
    // Live parses the text as a document first, which drops white space before the first element (PROSE-1).
    else if (options.keepLines) for (let line = blankLines(content.length === 0 ? text.replace(/^\s+/, "") : text); line > 0; line--) content.push(BLANK);
  };
  for (let block = BLOCK.exec(html); block; block = BLOCK.exec(html)) {
    loose(html.slice(at, block.index));
    at = block.index + block[0].length;
    if (block[1]) {
      const items = [...block[2]!.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].flatMap((item) => {
        const each = paragraph(item[1]!);
        return each ? [{ type: "listItem" as const, content: [each] }] : [];
      });
      if (items.length) content.push({ type: block[1].toLowerCase() === "ol" ? "orderedList" : "bulletList", content: items });
    } else {
      const each = paragraph(block[3]!);
      if (each) content.push(each);
      else if (options.keepLines && /<br\s*\/?>/i.test(block[3]!)) content.push(BLANK);
    }
  }
  loose(html.slice(at));
  return content.length ? { type: "doc", content } : undefined;
}
