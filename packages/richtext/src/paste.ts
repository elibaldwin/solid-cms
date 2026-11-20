import type { ColorRules, RichTextStyleOptions } from "@cms/core";
import { classifyColor } from "@cms/core/color";

export interface PasteOptions {
  /** What the field allows: its token groups for colors, highlights and sizes. */
  styles?: RichTextStyleOptions;
  tokens?: Readonly<Record<string, string | number>>;
  rules?: ColorRules;
}

const inGroup = (tokens: Readonly<Record<string, string | number>> | undefined, group: string | undefined) =>
  Object.fromEntries(Object.entries(tokens ?? {}).filter(([name]) => group && name.startsWith(`${group}.`)));

/**
 * Turns what Google Docs and Word put on the clipboard into plain semantic HTML, before the editor's own parser
 * reads it. Both describe formatting with inline styles on spans rather than with elements, wrap everything in
 * containers of their own, and Word adds comments, XML and paragraphs that only look like lists.
 */
export function cleanPastedHtml(html: string, options: PasteOptions = {}): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const body = doc.body;

  // Things that are never content: Word's styles and XML, comments, scripts, and pictures that aren't in the library.
  for (const node of body.querySelectorAll("style, script, meta, link, title, xml, img, picture, svg, iframe, object")) node.remove();
  const comments = doc.createTreeWalker(body, 128);
  const dead: Node[] = [];
  while (comments.nextNode()) dead.push(comments.currentNode);
  for (const node of dead) node.parentNode?.removeChild(node);
  for (const node of body.querySelectorAll("*")) if (node.localName.includes(":")) unwrap(node);

  wordLists(doc, body);

  // Formatting that is only a style becomes an element. Google Docs marks bold with font-weight: 700 on a span,
  // and wraps the whole clipping in a <b> whose weight is normal.
  for (const element of body.querySelectorAll<HTMLElement>("span, b, i, p, li, font")) {
    // A color or size copied from this editor is already what it should be.
    if (element.hasAttribute("data-mark")) continue;
    const style = element.getAttribute("style") ?? "";
    const weight = /font-weight:\s*([a-z0-9]+)/i.exec(style)?.[1]?.toLowerCase();
    const bold = weight ? weight === "bold" || weight === "bolder" || Number(weight) >= 600 : undefined;
    const italic = /font-style:\s*italic/i.test(style);
    const struck = /text-decoration[^;]*line-through/i.test(style);
    if (element.localName === "b" && bold === false) {
      unwrap(element);
      continue;
    }
    if (element.localName !== "span" && element.localName !== "font") continue;
    let inner: Element = element;
    // Colors and sizes go through the same rules as an import's (RT-3): residue is dropped, a token's value becomes
    // the token, anything else is kept as a legacy value to resolve. Only what the field allows is kept at all.
    const designs: [string, string, string][] = [];
    const color = /(?:^|;)\s*color:\s*([^;]+)/i.exec(style)?.[1] ?? (element.localName === "font" ? element.getAttribute("color") ?? undefined : undefined);
    const background = /background(?:-color)?:\s*([^;]+)/i.exec(style)?.[1];
    const size = /font-size:\s*([^;]+)/i.exec(style)?.[1]?.trim();
    const styles = options.styles ?? {};
    for (const [value, mark, kind, group] of [[color, "textColor", "text", styles.colors], [background, "highlight", "background", styles.highlights]] as const) {
      if (!value || !group) continue;
      const outcome = classifyColor(value, kind, inGroup(options.tokens, group), options.rules);
      if ("token" in outcome) designs.push([mark, "data-token", outcome.token]);
      else if ("legacy" in outcome) designs.push([mark, "data-legacy", outcome.legacy]);
    }
    if (size && styles.sizes) {
      const token = Object.entries(inGroup(options.tokens, styles.sizes)).find(([, value]) => String(value).trim() === size)?.[0];
      if (token) designs.push(["textSize", "data-token", token]);
    }
    for (const [mark, attribute, value] of designs) {
      const wrapper = doc.createElement(mark === "highlight" ? "mark" : "span");
      wrapper.setAttribute("data-mark", mark);
      wrapper.setAttribute(attribute, value);
      while (inner.firstChild) wrapper.append(inner.firstChild);
      inner.append(wrapper);
      inner = wrapper;
    }
    for (const [on, tag] of [[bold === true, "strong"], [italic, "em"], [struck, "s"]] as const) {
      if (!on) continue;
      const wrapper = doc.createElement(tag);
      while (inner.firstChild) wrapper.append(inner.firstChild);
      inner.append(wrapper);
      inner = wrapper;
    }
    unwrap(element);
  }

  // Quill sets text in with a class (RT-6); the editor reads it as data-indent, where the field allows it.
  for (const element of body.querySelectorAll("p, h1, h2, h3, h4, h5, h6")) {
    const steps = /(?:^|\s)ql-indent-(\d+)/.exec(element.getAttribute("class") ?? "")?.[1];
    if (steps) element.setAttribute("data-indent", steps);
  }
  // The editor has three heading levels. A pasted title is a heading, not a page title.
  for (const [from, to] of [["h1", "h2"], ["h5", "h4"], ["h6", "h4"]] as const) {
    for (const heading of body.querySelectorAll(from)) rename(doc, heading, to);
  }
  // Google Docs puts line breaks between blocks.
  for (const br of body.querySelectorAll("body > br, div > br:only-child")) br.remove();
  for (const element of body.querySelectorAll("*")) {
    for (const attribute of Array.from(element.attributes)) {
      const kept =
        (element.localName === "a" && attribute.name === "href") ||
        (element.hasAttribute("data-mark") && ["data-mark", "data-token", "data-legacy"].includes(attribute.name)) ||
        attribute.name === "data-highlight-theme" ||
        (attribute.name === "data-indent" && /^(p|h[1-6])$/.test(element.localName));
      if (!kept) element.removeAttribute(attribute.name);
    }
  }
  // Word fills an empty paragraph with a non-breaking space.
  for (const paragraph of body.querySelectorAll("p")) if ((paragraph.textContent ?? "").replace(/\xa0/g, "").trim() === "" && !paragraph.querySelector("br")) paragraph.remove();
  return body.innerHTML;
}

function unwrap(element: Element): void {
  element.replaceWith(...element.childNodes);
}

function rename(doc: Document, element: Element, tag: string): Element {
  const next = doc.createElement(tag);
  const indent = element.getAttribute("data-indent");
  if (indent) next.setAttribute("data-indent", indent);
  while (element.firstChild) next.append(element.firstChild);
  element.replaceWith(next);
  return next;
}

/**
 * Word writes a list as paragraphs of class MsoListParagraph with the bullet or number typed into the text.
 * Runs of them become real lists, and the typed marker goes.
 */
function wordLists(doc: Document, body: HTMLElement): void {
  const isItem = (node: Element | null): node is HTMLElement => !!node && node.localName === "p" && (/MsoListParagraph/.test(node.className) || /mso-list:/i.test(node.getAttribute("style") ?? ""));
  for (const first of body.querySelectorAll("p")) {
    if (!first.isConnected || !isItem(first)) continue;
    // Word numbers its lists (l0, l1): two lists typed one after the other are still two.
    const listOf = (node: HTMLElement) => /mso-list:\s*(l\d+)/i.exec(node.getAttribute("style") ?? "")?.[1];
    const items: HTMLElement[] = [];
    for (let node: Element | null = first; isItem(node) && listOf(node) === listOf(first); node = node.nextElementSibling) items.push(node);
    const marker = (items[0]!.textContent ?? "").trim();
    const list = doc.createElement(/^(\d+|[a-z])[.)]/i.test(marker) ? "ol" : "ul");
    first.before(list);
    for (const item of items) {
      // The marker and the gap after it are in a span Word labels as ignorable.
      for (const ignored of item.querySelectorAll<HTMLElement>("span")) if (/mso-list:\s*Ignore/i.test(ignored.getAttribute("style") ?? "")) ignored.remove();
      const li = doc.createElement("li");
      const paragraph = doc.createElement("p");
      while (item.firstChild) paragraph.append(item.firstChild);
      li.append(paragraph);
      list.append(li);
      item.remove();
    }
  }
}
