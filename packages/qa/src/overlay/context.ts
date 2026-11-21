import type { Box, Context, Marked, Picked, Screen } from "../types";

/** The editor's screen for a path, as its router reads it. Pages outside /admin are the site. */
export function screenOf(pathname: string): Screen {
  if (pathname !== "/admin" && !pathname.startsWith("/admin/")) return { name: "site", params: { path: pathname } };
  const path = pathname.slice("/admin".length);
  const decode = (part: string) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  };
  const routes: [RegExp, string, string[]][] = [
    [/^\/_ui$/, "gallery", []],
    [/^\/preview$/, "preview", []],
    [/^\/assets$/, "assets", []],
    [/^\/scheduled$/, "scheduled", []],
    [/^\/assets\/([^/]+)$/, "asset", ["id"]],
    [/^\/pages\/([^/]+)\/fragments\/([^/]+)\/([^/]+)$/, "fragment", ["page", "instance", "id"]],
    [/^\/fragments\/([^/]+)$/, "fragment", ["id"]],
    [/^\/pages\/([^/]+)$/, "page", ["id"]],
    [/^\/content\/([^/]+)\/new$/, "entry", ["type"]],
    [/^\/content\/([^/]+)\/([^/]+)$/, "entry", ["type", "id"]],
    [/^\/content\/([^/]+)$/, "list", ["type"]],
  ];
  for (const [pattern, name, keys] of routes) {
    const match = pattern.exec(path);
    if (match) return { name, params: Object.fromEntries(keys.map((key, i) => [key, decode(match[i + 1]!)])) };
  }
  return { name: "pages", params: {} };
}

const quote = (value: string) => `"${value.replace(/["\\]/g, "\\$&").replace(/\n/g, "\\a ")}"`;
const unique = (selector: string, root: Document) => {
  try {
    return root.querySelectorAll(selector).length === 1;
  } catch {
    return false;
  }
};
const dataAttributes = (element: Element) => [...element.attributes].filter((attribute) => attribute.name.startsWith("data-") && !attribute.name.startsWith("data-qa") && attribute.value.length <= 80);
const attributeSelector = (attribute: Attr) => `[${attribute.name}${attribute.value ? `=${quote(attribute.value)}` : ""}]`;

/** A selector that finds this element alone: by a unique id, or by its data-* attributes. */
function own(element: Element, root: Document): string | undefined {
  if (element.id && unique(`#${CSS.escape(element.id)}`, root)) return `#${CSS.escape(element.id)}`;
  const data = dataAttributes(element);
  for (const attribute of data) {
    const selector = `${element.localName}${attributeSelector(attribute)}`;
    if (unique(selector, root)) return selector;
  }
  const all = element.localName + data.map(attributeSelector).join("");
  return data.length > 1 && unique(all, root) ? all : undefined;
}

const step = (element: Element) => {
  const siblings = element.parentElement ? [...element.parentElement.children].filter((child) => child.localName === element.localName) : [element];
  return siblings.length === 1 ? element.localName : `${element.localName}:nth-of-type(${siblings.indexOf(element) + 1})`;
};

/** A stable selector: an id if unique, else data-* attributes, else a short nth-of-type path from an anchor that has one. */
export function selectorOf(element: Element): string {
  const root = element.ownerDocument;
  const direct = own(element, root);
  if (direct) return direct;
  const path = [step(element)];
  for (let node = element.parentElement; node && node !== root.documentElement; node = node.parentElement) {
    const tail = path.join(" > ");
    const anchor = own(node, root);
    if (anchor && unique(`${anchor} > ${tail}`, root)) return `${anchor} > ${tail}`;
    if (unique(tail, root)) return tail;
    path.unshift(step(node));
  }
  return path.join(" > ");
}

const round = (rect: DOMRect): Box => ({ x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) });
const label = (element: Element) => element.localName + (element.id ? `#${element.id}` : "");

/** The picked element, as a comment keeps it. */
export function describe(element: Element): Picked {
  const marks: Marked[] = [];
  for (let node: Element | null = element; node && marks.length < 20; node = node.parentElement) {
    const attributes = Object.fromEntries(
      [...node.attributes].filter((attribute) => (attribute.name.startsWith("data-") && !attribute.name.startsWith("data-qa")) || attribute.name.startsWith("aria-") || attribute.name === "role").map((attribute) => [attribute.name, attribute.value.slice(0, 200)]),
    );
    if (Object.keys(attributes).length > 0) marks.push({ element: label(node), attributes });
  }
  const text = ((element as HTMLElement).innerText ?? element.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  return { selector: selectorOf(element), text, box: round(element.getBoundingClientRect()), marks };
}

/** Everything a comment captures about where it was left. */
export function capture(app: string, element: Picked | null, logs: Context["logs"]): Context {
  return {
    app,
    url: location.href,
    title: document.title,
    screen: screenOf(location.pathname),
    element,
    viewport: { width: innerWidth, height: innerHeight, devicePixelRatio, scrollX: Math.round(scrollX), scrollY: Math.round(scrollY) },
    scheme: { prefers: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light", colorScheme: getComputedStyle(document.documentElement).colorScheme },
    userAgent: navigator.userAgent,
    time: new Date().toISOString(),
    logs: [...logs],
  };
}
