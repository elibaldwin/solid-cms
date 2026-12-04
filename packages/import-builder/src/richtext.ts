import type { RichTextStyleOptions } from "@cms/core";
import { classifyColor, type ColorRules } from "@cms/core/color";
import { holdsText, MAX_INDENT, safeHref } from "@cms/core/richtext";
import { parseFragment } from "parse5";
import { ASSET_URL } from "./builder";

/** A node of parse5's tree, as far as the conversion reads it. */
interface HtmlNode {
  nodeName: string;
  tagName?: string;
  value?: string;
  attrs?: { name: string; value: string }[];
  childNodes?: HtmlNode[];
}
type Mark = { type: string; attrs?: Record<string, unknown> };
type Inline = { type: "text"; text: string; marks?: Mark[] } | { type: "hardBreak" };
type Block = { type: string; attrs?: Record<string, unknown>; content?: (Block | Inline)[] };

export interface RichTextOptions {
  styles: RichTextStyleOptions;
  /** The site's tokens, flattened: "palette.blue.100" to its value. */
  tokens: Readonly<Record<string, string | number>>;
  /** A link's address as it is stored: the site's path for an address on the site's own hosts (LINK-1). */
  link?: (href: string) => string;
  rules?: ColorRules;
  /** The highlight themes the site defines. */
  themes: ReadonlySet<string>;
  /** Builder asset ids in the library: an image of one is a library image, anything else is said. */
  assets: ReadonlySet<string>;
  /** Called once per thing that couldn't come over, by kind ("iframe", "indent", "image on another host"…). */
  leftover(kind: string): void;
  /** PROSE-4: called once per inline style property the conversion doesn't keep, with its value. */
  droppedStyle?(property: string, value: string): void;
  /** Keeps a document of blank lines, for a field that must hold one (DESC-1). */
  keepBlank?: boolean;
  /**
   * A size token for the text live draws large (.richTextLarge > p and > ul > li) over a size its block stores: given
   * to the text of each paragraph at the top that holds no size of its own, and of each list item. Bare text has none.
   */
  large?: string;
}

/** The inline styles a text element's marks are read from (marksOf); any other property, and any on a block, goes. */
const READ_STYLES = new Set(["font-weight", "font-style", "text-decoration", "text-decoration-line", "color", "background-color", "background"]);

const attr = (node: HtmlNode, name: string) => node.attrs?.find((each) => each.name === name)?.value;
const classes = (node: HtmlNode) => (attr(node, "class") ?? "").split(/\s+/).filter(Boolean);
const styleOf = (node: HtmlNode) =>
  Object.fromEntries(
    (attr(node, "style") ?? "")
      .split(";")
      .map((part) => part.split(":"))
      .filter((pair) => pair.length >= 2)
      .map(([name, ...value]) => [name!.trim().toLowerCase(), value.join(":").trim()]),
  );
const inGroup = (tokens: RichTextOptions["tokens"], group: string | undefined) => Object.fromEntries(Object.entries(tokens).filter(([name]) => group && name.startsWith(`${group}.`)));
const QUILL_SIZES: Readonly<Record<string, string>> = { "ql-size-small": "small", "ql-size-large": "large", "ql-size-huge": "huge" };
const BLOCK_TAGS = new Set(["p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "hr", "table", "figure", "section", "article", "header", "footer"]);
const DROPPED = new Set(["script", "style", "iframe", "video", "audio", "object", "embed", "svg", "noscript", "form", "input", "button", "select", "textarea", "canvas"]);

/**
 * MAP-4: Quill's HTML as a rich text document, through the same rules as a paste (RT-3): colors are tokens, legacy
 * values or residue; Quill's size classes are size tokens; `data-highlight-theme`, or a class of a theme's name, is a highlight theme. Whatever has no
 * place in the document (indents, alignment, iframes, images that aren't in the library) is left out and said.
 */
export function htmlToDoc(html: string, options: RichTextOptions): { type: "doc"; content: Block[] } | undefined {
  const root = parseFragment(html) as unknown as HtmlNode;
  const { styles } = options;
  if (options.droppedStyle) {
    const count = (node: HtmlNode) => {
      const block = BLOCK_TAGS.has(node.tagName ?? "") || node.tagName === "img";
      for (const [property, value] of Object.entries(styleOf(node))) if (block || !READ_STYLES.has(property)) options.droppedStyle!(property.startsWith("--") ? "--* (custom properties)" : property, value);
      for (const child of node.childNodes ?? []) count(child);
    };
    count(root);
  }
  const colors = inGroup(options.tokens, styles.colors);
  const highlights = inGroup(options.tokens, styles.highlights);

  const large: Mark[] = options.large ? [{ type: "textSize", attrs: { token: options.large } }] : [];
  const sized = (node: HtmlNode): boolean => classes(node).some((name) => name.startsWith("ql-size-")) || (node.childNodes ?? []).some(sized);

  /** The marks an element adds to the text inside it. */
  const marksOf = (node: HtmlNode, marks: Mark[]): Mark[] => {
    // Each mark joins those the element has added so far.
    const add = (mark: Mark) => [...next.filter((each) => each.type !== mark.type), mark];
    let next = marks;
    const tag = node.tagName ?? "";
    const css = styleOf(node);
    if (tag === "strong" || tag === "b" || /^(bold|[6-9]00)$/.test(css["font-weight"] ?? "")) next = add({ type: "bold" });
    if (tag === "em" || tag === "i" || css["font-style"] === "italic") next = add({ type: "italic" });
    if (tag === "u" || /underline/.test(css["text-decoration"] ?? "")) next = add({ type: "underline" });
    if (tag === "s" || tag === "strike" || tag === "del" || /line-through/.test(css["text-decoration"] ?? "")) next = add({ type: "strike" });
    if (tag === "code") next = add({ type: "code" });
    if (tag === "sup") next = add({ type: "superscript" });
    if (tag === "sub") next = add({ type: "subscript" });
    if (tag === "a") {
      const given = attr(node, "href");
      // LINK-1: a link to the site's own hosts is the site's path.
      const href = given && options.link ? options.link(given) : given;
      if (href && safeHref(href)) next = add({ type: "link", attrs: { href } });
      else if (href) options.leftover("unsafe or empty link");
    }
    const color = css.color ?? (tag === "font" ? attr(node, "color") : undefined);
    if (color && styles.colors) {
      const outcome = classifyColor(color, "text", colors, options.rules);
      if ("token" in outcome) next = add({ type: "textColor", attrs: { token: outcome.token } });
      else if ("legacy" in outcome) next = add({ type: "textColor", attrs: { legacy: outcome.legacy } });
    }
    // Quill writes a theme's color beside the theme itself; the theme is the highlight (MARK-1).
    const background = css["background-color"] ?? css.background;
    const themed = Boolean(attr(node, "data-highlight-theme") && options.themes.has(attr(node, "data-highlight-theme")!));
    if (background && styles.highlights && !themed) {
      const outcome = classifyColor(background, "background", highlights, options.rules);
      if ("token" in outcome) next = add({ type: "highlight", attrs: { token: outcome.token } });
      else if ("legacy" in outcome) next = add({ type: "highlight", attrs: { legacy: outcome.legacy } });
    }
    const theme = attr(node, "data-highlight-theme");
    if (theme) {
      if (options.themes.has(theme) && styles.highlights) next = add({ type: "highlightTheme", attrs: { theme } });
      else options.leftover("highlight theme the site doesn't define");
    }
    for (const name of classes(node)) {
      // Quill's own sizes, and a site's sizes of its own where it has a size token of that name.
      const size = name.startsWith("ql-size-") ? (QUILL_SIZES[name] ?? name.slice("ql-size-".length)) : undefined;
      if (size && styles.sizes && (QUILL_SIZES[name] || `${styles.sizes}.${size}` in options.tokens)) next = add({ type: "textSize", attrs: { token: `${styles.sizes}.${size}` } });
      else if (name.startsWith("ql-font-")) options.leftover("font family");
      // A class that names one of the site's highlight themes is that theme: USAFacts marks a page's answer sentence so.
      else if (styles.highlights && options.themes.has(name.toUpperCase())) next = add({ type: "highlightTheme", attrs: { theme: name.toUpperCase() } });
    }
    return next;
  };

  /** A paragraph's or heading's own newlines are line breaks, as live's pre-wrap text draws them; bare text's are spaces. */
  const inline = (nodes: readonly HtmlNode[], marks: Mark[], out: Inline[], breaks = false): void => {
    const text = (value: string) => {
      if (value !== "") out.push(marks.length > 0 ? { type: "text", text: value, marks } : { type: "text", text: value });
    };
    for (const node of nodes) {
      if (node.nodeName === "#text") {
        const value = node.value ?? "";
        if (!breaks) text(value.replace(/[\r\n]+/g, " "));
        else
          value.split(/\r\n|\r|\n/).forEach((line, index) => {
            if (index > 0) out.push({ type: "hardBreak" });
            text(line);
          });
      } else if (node.nodeName === "#comment") continue;
      else if (node.tagName === "br") out.push({ type: "hardBreak" });
      else if (node.tagName === "img") options.leftover("image inside a paragraph");
      else if (DROPPED.has(node.tagName ?? "")) options.leftover(node.tagName!);
      else inline(node.childNodes ?? [], marksOf(node, marks), out, breaks);
    }
  };
  const paragraph = (content: Inline[]): Block => (content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" });
  /** Quill's indent: a list item's is how deeply it is nested; a paragraph's or heading's is RT-6's indent. */
  const indentOf = (node: HtmlNode) => {
    const steps = Number(classes(node).find((name) => /^ql-indent-\d+$/.test(name))?.slice("ql-indent-".length) ?? 0);
    return Math.min(steps, MAX_INDENT);
  };
  /** Sets a paragraph or heading in, where the field allows it, or says it couldn't. */
  const indented = (node: HtmlNode, block: Block): Block => {
    const steps = indentOf(node);
    if (steps === 0) return block;
    if (!styles.indent) {
      options.leftover("indent");
      return block;
    }
    return { ...block, attrs: { ...block.attrs, indent: steps } };
  };
  const blockNotes = (node: HtmlNode) => {
    for (const name of classes(node)) {
      if (name.startsWith("ql-indent-") && !["p", "li", "h1", "h2", "h3", "h4", "h5", "h6"].includes(node.tagName ?? "")) options.leftover("indent");
      else if (name.startsWith("ql-align-")) options.leftover("alignment");
    }
  };

  const blocks = (nodes: readonly HtmlNode[], top = false): Block[] => {
    const out: Block[] = [];
    let run: HtmlNode[] = [];
    let closing = 0;
    const flush = () => {
      if (run.length === 0) return;
      // PROSE-1: white space alone among the text's blocks, and after the last, draws in live's pre-wrap text
      // (rich-text.module.css) as a line for each newline or <br>, and one more for spaces after the last of them, or
      // for spaces alone. Live parses the text as a document first (rich-text.tsx, DOMParser), which drops white space
      // before the first element, so that draws nothing. Each line is an empty paragraph, which the editor shows and an
      // author can remove.
      if (run.every((node) => (node.nodeName === "#text" && /^\s*$/.test(node.value ?? "")) || node.tagName === "br")) {
        if (top && out.length === 0) while (run.length > 0 && run[0]!.nodeName === "#text") run.shift();
        const space = run.map((node) => (node.tagName === "br" ? "\n" : (node.value ?? "").replace(/\r\n?/g, "\n"))).join("");
        run = [];
        const lines = (space.match(/\n/g)?.length ?? 0) + (space.slice(space.lastIndexOf("\n") + 1) !== "" ? 1 : 0);
        for (let n = 0; n < lines; n++) out.push({ type: "paragraph" });
        return;
      }
      // Bare text in live's pre-wrap rich text: newlines that open it after a block are blank lines, and newlines that
      // close it before a block are too, less the one that ends its last line.
      const first = run[0]!, last = run[run.length - 1]!;
      const leading = out.length > 0 && first.nodeName === "#text" ? (/^[ \t]*(\n[ \t]*)*/.exec(first.value ?? "")![0].match(/\n/g)?.length ?? 0) : 0;
      const closingSpace = last.nodeName === "#text" ? /([ \t]*\n)*[ \t]*$/.exec(last.value ?? "")![0] : "";
      const newlines = closingSpace.match(/\n/g)?.length ?? 0;
      const trailing = Math.max(0, newlines - 1);
      // Spaces after the last newline are the text's last line in pre-wrap text, and don't hang off the line before.
      const lastLine = newlines > 0 ? /[ \t]*$/.exec(closingSpace)![0] : "";
      if (newlines > 0) run[run.length - 1] = { ...last, value: (last.value ?? "").slice(0, (last.value ?? "").length - closingSpace.length) };
      const content: Inline[] = [];
      inline(run, [], content);
      if (lastLine !== "") content.push({ type: "hardBreak" }, { type: "text", text: lastLine });
      run = [];
      if (!content.some((each) => each.type !== "text" || each.text.trim() !== "")) return;
      for (let n = 0; n < leading; n++) out.push({ type: "paragraph" });
      out.push(paragraph(content));
      closing = trailing;
    };
    /** An image of the export's own assets is an image block; one on another host can't be kept. */
    const image = (node: HtmlNode) => {
      const asset = new RegExp(ASSET_URL.source).exec(attr(node, "src") ?? "")?.[1];
      if (asset && options.assets.has(asset)) out.push({ type: "image", attrs: { asset } });
      else options.leftover("image on another host");
    };
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index]!;
      const tag = node.tagName ?? "";
      if (!BLOCK_TAGS.has(tag) && tag !== "img" && !DROPPED.has(tag)) {
        run.push(node);
        continue;
      }
      flush();
      // A block after bare text that ended in blank lines: they stand between them.
      for (; closing > 0; closing--) out.push({ type: "paragraph" });
      blockNotes(node);
      if (tag === "p" && (node.childNodes ?? []).some((child) => child.tagName === "img")) {
        // Quill puts an image inside a paragraph: the text on either side stays a paragraph around it (SAFE-12).
        let part: HtmlNode[] = [];
        const text = () => {
          const content: Inline[] = [];
          inline(part, [], content);
          part = [];
          if (content.some((each) => each.type !== "text" || each.text.trim() !== "")) out.push(indented(node, paragraph(content)));
        };
        for (const child of node.childNodes ?? []) {
          if (child.tagName !== "img") part.push(child);
          else {
            text();
            image(child);
          }
        }
        text();
      } else if (tag === "p") {
        const content: Inline[] = [];
        inline(node.childNodes ?? [], top && !sized(node) ? large : [], content, true);
        // PROSE-2: Quill's blank line (<p><br></p>) is a line; a paragraph with nothing in it, an empty styled mark
        // alone among it, draws nothing on live and is left out.
        if (content.length > 0) out.push(indented(node, paragraph(content.length === 1 && content[0]!.type === "hardBreak" ? [] : content)));
      } else if (/^h[1-6]$/.test(tag)) {
        const level = Number(tag[1]);
        const allowed = styles.headings ?? [2, 3, 4];
        const drawn: Inline[] = [];
        inline(node.childNodes ?? [], [], drawn, true);
        // PROSE-6: as a paragraph is (PROSE-2), a heading with nothing in it, an empty styled mark alone among it, draws
        // nothing on live and is left out. Live's text is pre-wrap, so one that holds white space or a line break is a line.
        if (drawn.length === 0) continue;
        const content = drawn.length === 1 && drawn[0]!.type === "hardBreak" ? [] : drawn;
        if (allowed.includes(level as never)) out.push(indented(node, content.length > 0 ? { type: "heading", attrs: { level }, content } : { type: "heading", attrs: { level } }));
        else {
          options.leftover(`heading ${level}`);
          out.push(indented(node, paragraph(content)));
        }
      } else if (tag === "ul" || tag === "ol") {
        // Quill writes every list as an <ol>, and says what each item is: a bullet or a number.
        // Quill 2 writes nested items flat, each with its depth as an indent: they become lists inside the item before.
        const items = (node.childNodes ?? []).filter((child) => child.tagName === "li");
        const open: { depth: number; list: Block }[] = [];
        for (const item of items) {
          const kind = attr(item, "data-list") ?? (tag === "ul" ? "bullet" : "ordered");
          const type = kind === "bullet" || kind === "unchecked" || kind === "checked" ? "bulletList" : "orderedList";
          const depth = indentOf(item);
          while (open.length > 0 && open.at(-1)!.depth > depth) open.pop();
          if (open.length > 0 && open.at(-1)!.depth === depth && open.at(-1)!.list.type !== type) open.pop();
          if (open.length === 0 || open.at(-1)!.depth < depth) {
            const list: Block = { type, content: [] };
            const parent = open.at(-1)?.list;
            if (!parent) out.push(list);
            else {
              if (parent.content!.length === 0) parent.content!.push({ type: "listItem", content: [paragraph([])] });
              (parent.content!.at(-1) as Block).content!.push(list);
            }
            open.push({ depth, list });
          }
          const nested = (item.childNodes ?? []).filter((child) => child.tagName === "ul" || child.tagName === "ol");
          const own = (item.childNodes ?? []).filter((child) => !nested.includes(child) && !(child.nodeName === "span" && classes(child).includes("ql-ui")));
          const content: Inline[] = [];
          inline(own, large, content);
          blockNotes(item);
          open.at(-1)!.list.content!.push({ type: "listItem", content: [paragraph(content), ...blocks(nested)] });
        }
      } else if (tag === "blockquote") {
        const inner = blocks(node.childNodes ?? []);
        out.push({ type: "blockquote", content: inner.length > 0 ? inner : [paragraph([])] });
      } else if (tag === "pre" || codeWithLabel(node)) {
        // PROSE-3: preformatted text is a code block, and a pasted one's label (a line above it in a box with it, as
        // /mcp's "json") is its language. Its pasted colors aren't kept.
        const labelled = tag === "pre" ? undefined : codeWithLabel(node)!;
        const text = textOf(labelled?.pre ?? node);
        const language = labelled ? textOf(labelled.label).trim() : undefined;
        out.push({ type: "codeBlock", ...(language ? { attrs: { language } } : {}), ...(text ? { content: [{ type: "text", text }] } : {}) });
      } else if (tag === "hr") out.push({ type: "horizontalRule" });
      else if (tag === "table") {
        const table = tableOf(node);
        if (table) out.push(table);
      } else if (tag === "img") image(node);
      else if (DROPPED.has(tag)) options.leftover(tag);
      else out.push(...blocks(node.childNodes ?? []));
    }
    flush();
    return out;
  };

  /** A box that holds a short line of text and then preformatted text: a pasted code block with its label. */
  const codeWithLabel = (node: HtmlNode): { label: HtmlNode; pre: HtmlNode } | undefined => {
    if (node.tagName !== "div") return undefined;
    const children = (node.childNodes ?? []).filter((child) => !(child.nodeName === "#text" && /^\s*$/.test(child.value ?? "")));
    if (children.length !== 2 || children[0]!.tagName !== "div" || children[1]!.tagName !== "pre") return undefined;
    const label = textOf(children[0]!).trim();
    return label && label.length <= 32 && !label.includes("\n") && !(children[0]!.childNodes ?? []).some((child) => BLOCK_TAGS.has(child.tagName ?? "")) ? { label: children[0]!, pre: children[1]! } : undefined;
  };

  const textOf = (node: HtmlNode): string => (node.nodeName === "#text" ? (node.value ?? "") : node.tagName === "br" ? "\n" : (node.childNodes ?? []).map(textOf).join(""));

  /** A table: a header row (its first, made so if it wasn't), then rows of cells of inline content (RT-4). */
  const tableOf = (node: HtmlNode): Block | undefined => {
    if (!styles.tables) {
      options.leftover("table");
      return undefined;
    }
    const rows: HtmlNode[] = [];
    const collect = (parent: HtmlNode) => {
      for (const child of parent.childNodes ?? []) {
        if (child.tagName === "tr") rows.push(child);
        else if (child.tagName === "thead" || child.tagName === "tbody" || child.tagName === "tfoot") collect(child);
      }
    };
    collect(node);
    if (rows.length === 0) return undefined;
    const width = Math.max(...rows.map((row) => (row.childNodes ?? []).filter((cell) => cell.tagName === "td" || cell.tagName === "th").length));
    if (width === 0) return undefined;
    return {
      type: "table",
      content: rows.map((row, index) => {
        const cells = (row.childNodes ?? []).filter((cell) => cell.tagName === "td" || cell.tagName === "th");
        return {
          type: "tableRow",
          content: Array.from({ length: width }, (_unused, at) => {
            const content: Inline[] = [];
            if (cells[at]) inline(cells[at]!.childNodes ?? [], [], content);
            return { type: index === 0 ? "tableHeader" : "tableCell", ...(content.length > 0 ? { content } : {}) };
          }),
        };
      }),
    };
  };

  const content = blocks(root.childNodes ?? [], true);
  // DESC-1: blank lines and nothing else, Quill's empty field, are no document, as live reads them.
  const lines = (node: { type: string; content?: unknown[] }): boolean => ["paragraph", "heading", "hardBreak", "text"].includes(node.type) && ((node.content ?? []) as { type: string }[]).every(lines);
  const doc = { type: "doc" as const, content };
  return content.length > 0 && (options.keepBlank || holdsText(doc) || !content.every(lines)) ? doc : undefined;
}
