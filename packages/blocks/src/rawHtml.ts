/** The hosts stored markup may load from, when a host has the raw HTML block keep to a list (QUIET-2). */
export interface RawHtmlHosts {
  /** Hosts whose scripts and frames may run: they run their own code on the page. */
  code: readonly string[];
  /** Hosts it may load images, video, audio and stylesheets from. */
  media: readonly string[];
  /** Hosts whose frames load as they are, though their scripts may not run on the page (a video player's). */
  frames?: readonly string[];
}

/** Whether raw HTML blocks render their markup in production, and from which hosts. Set by `rawHtmlBlock`, from the host's choice. */
export const rawHtmlPolicy: { allow: boolean; hosts?: RawHtmlHosts } = { allow: false };

interface Element {
  tagName: string;
  attributes: Iterable<[string, string]>;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  remove(): void;
  replace(content: string, options?: { html: boolean }): void;
}
interface Text {
  text: string;
  lastInTextNode: boolean;
  remove(): void;
  replace(content: string, options?: { html: boolean }): void;
}
interface Rewriter {
  on(selector: string, handlers: { element?(element: Element): void; text?(text: Text): void }): Rewriter;
  transform(html: string): string;
}

const URL_ATTRIBUTES = new Set(["href", "src", "action", "formaction", "poster", "data", "xlink:href", "background", "cite", "ping"]);
const escape = (value: string) => value.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const NAMED: Readonly<Record<string, string>> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", colon: ":", tab: "", newline: "" };
const codePoint = (code: number) => (code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "");
/** An attribute as the browser reads it: the parser hands it over with its character references still in. */
const decoded = (value: string) =>
  value
    .replace(/&#x([\da-f]+);?/gi, (_, hex: string) => codePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);?/g, (_, digits: string) => codePoint(Number(digits)))
    .replace(/&([a-z]+);/gi, (whole, name: string) => NAMED[name.toLowerCase()] ?? whole);

/** The host of an absolute http(s) address, "" for one on this site, and null for anything else (javascript:, data:). */
function hostOf(address: string): string | null {
  // Browsers drop tabs and line breaks anywhere in an address, and spaces and control characters around it.
  const value = [...decoded(address)]
    .filter((char) => char > " " && char !== "\x7f")
    .join("")
    .replaceAll("\\", "/");
  if (value === "") return "";
  if (value.startsWith("//")) return hostOf(`https:${value}`);
  if (!/^[a-z][a-z\d+.-]*:/i.test(value)) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.host : null;
  } catch {
    return null;
  }
}
const onList = (address: string, hosts: readonly string[]) => {
  const host = hostOf(address);
  return host !== null && host !== "" && hosts.includes(host);
};
const local = (address: string) => hostOf(address) === "";
const srcsetUrls = (value: string) => value.split(",").map((part) => part.trim().split(/\s+/)[0] ?? "").filter(Boolean);

/**
 * Stored markup with nothing in it that runs or loads from a host not on the list (QUIET-2). A script runs only from a
 * `code` host, and never inline; a frame from anywhere else becomes a link to it; images, media and stylesheets come
 * from this site or a `media` host; event handlers, `javascript:` addresses, `<base>` and `<meta>` go. Outside
 * Bun, which has the parser, nothing is written.
 */
export function sanitizeHtml(html: string, hosts: RawHtmlHosts): string {
  const Parser = (globalThis as { HTMLRewriter?: new () => Rewriter }).HTMLRewriter;
  if (!Parser) return "";
  const loads = [...hosts.code, ...hosts.media];
  let css = "";
  return new Parser()
    .on("*", {
      element(element) {
        for (const [name, value] of Array.from(element.attributes)) {
          const attribute = name.toLowerCase();
          if (attribute.startsWith("on") || attribute === "srcdoc") element.removeAttribute(name);
          else if (URL_ATTRIBUTES.has(attribute) && hostOf(value) === null) element.removeAttribute(name);
          else if (attribute === "style" && /url\s*\(|expression\s*\(/i.test(value)) element.removeAttribute(name);
        }
      },
    })
    .on("script", {
      element(element) {
        const src = element.getAttribute("src");
        if (!src || !onList(src, hosts.code)) element.remove();
      },
    })
    .on("iframe, frame, embed, object, portal", {
      element(element) {
        const src = element.getAttribute(element.tagName.toLowerCase() === "object" ? "data" : "src") ?? "";
        if (onList(src, hosts.code) || onList(src, hosts.frames ?? [])) return;
        const host = hostOf(src);
        if (!host) return element.remove();
        const title = element.getAttribute("title")?.trim();
        element.replace(`<a class="cms-raw-html-link" href="${escape(decoded(src).trim())}" rel="noopener">${escape(title || `Open the embed on ${host}`)}</a>`, { html: true });
      },
    })
    .on("img, source, video, audio, track, input, image, use", {
      element(element) {
        const addresses = ["src", "poster", "href", "xlink:href"].map((name) => element.getAttribute(name)).filter((value): value is string => value !== null);
        for (const name of ["srcset", "imagesrcset"]) addresses.push(...srcsetUrls(element.getAttribute(name) ?? ""));
        if (addresses.some((address) => !local(address) && !onList(address, loads))) element.remove();
      },
    })
    .on("link", {
      element(element) {
        const href = element.getAttribute("href") ?? "";
        if (!/^\s*stylesheet\s*$/i.test(element.getAttribute("rel") ?? "") || !(local(href) || onList(href, hosts.media))) element.remove();
      },
    })
    .on("base, meta", { element: (element) => element.remove() })
    .on("form", {
      element(element) {
        const action = element.getAttribute("action");
        if (action && !local(action) && !onList(action, hosts.code)) element.removeAttribute("action");
      },
    })
    .on("style", {
      text(text) {
        css += text.text;
        if (!text.lastInTextNode) return text.remove();
        const kept = css.replace(/@import[^;]*;?/gi, "").replace(/url\s*\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (whole, _quote: string, address: string) => (local(address) || onList(address, loads) ? whole : "none"));
        css = "";
        text.replace(kept.replace(/<\/?(style|script)|<!--/gi, ""), { html: true });
      },
    })
    .transform(html);
}
