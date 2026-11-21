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
    scheme: schemeNow(),
    userAgent: navigator.userAgent,
    time: new Date().toISOString(),
    logs: [...logs],
  };
}

/** The relative luminance of a computed color, or nothing for a transparent or unreadable one. */
function luminance(color: string): number | undefined {
  const parts = /^rgba?\(([^)]+)\)$/.exec(color)?.[1]?.split(/[\s,/]+/).filter(Boolean).map(Number) ?? /^color\(srgb ([^)]+)\)$/.exec(color)?.[1]?.split(/[\s/]+/).map((each) => Number(each) * 255);
  if (!parts || parts.length < 3 || parts.some((each) => Number.isNaN(each)) || (parts[3] ?? 1) < 0.5) return undefined;
  const [r, g, b] = parts.slice(0, 3).map((each) => {
    const value = each / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The scheme on screen (QAT-3), as well as what the page declares and what the system prefers. A page that keeps a
 * reader's choice says so on its root; otherwise its background shows it, since a "light dark" declaration doesn't.
 */
function schemeNow(): Context["scheme"] {
  const root = document.documentElement;
  const prefers = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const colorScheme = getComputedStyle(root).colorScheme;
  for (const name of ["data-scheme", "data-theme", "data-color-scheme"]) {
    const value = root.getAttribute(name);
    if (value === "light" || value === "dark") return { shown: value, prefers, colorScheme };
  }
  const background = [document.body, root].map((element) => (element ? luminance(getComputedStyle(element).backgroundColor) : undefined)).find((each) => each !== undefined);
  if (background !== undefined) return { shown: background < 0.2 ? "dark" : "light", prefers, colorScheme };
  // A transparent page shows the canvas, which follows the declared schemes.
  const declared = colorScheme.split(/\s+/);
  return { shown: declared.includes(prefers) ? prefers : declared.includes("dark") ? "dark" : "light", prefers, colorScheme };
}
