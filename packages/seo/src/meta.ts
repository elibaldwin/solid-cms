/** What a page's head says about it to search engines and link previews. */
export interface PageMeta {
  title: string;
  description?: string;
  /** The page's address as search engines should list it. */
  canonical?: string;
  /** "noindex" for a page kept out of search. */
  robots?: string;
  /** Open Graph properties, by name: "og:title", "og:url"… */
  openGraph?: Record<string, string>;
  /** Twitter's card tags, by name: "twitter:card"… */
  twitter?: Record<string, string>;
  /** Structured data, each item written as its own JSON-LD script. */
  jsonLd?: unknown[];
}

interface PageLike {
  page: { type: string; path: string; fields: Record<string, unknown>; head?: { title: string; description?: string | undefined; image?: string | undefined; noindex?: boolean | undefined } | undefined } | null;
}

const text = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined);
/** An image field's address, as a page reads it ({ asset: { url } }) or as written, or an address. */
const imageUrl = (value: unknown): string | undefined => {
  if (typeof value === "string") return text(value);
  if (!value || typeof value !== "object") return undefined;
  if ("url" in value) return text((value as { url: unknown }).url);
  return "asset" in value ? imageUrl((value as { asset: unknown }).asset) : undefined;
};
const jsonItems = (value: unknown) => (Array.isArray(value) ? value.filter((item) => item !== null && typeof item === "object") : []);

/** An address as written in a field ("/about", "https://…") made absolute against the site's origin. */
export function absoluteUrl(href: string, origin: string): string {
  try {
    return new URL(href, `${origin.replace(/\/$/, "")}/`).href;
  } catch {
    return `${origin.replace(/\/$/, "")}/`;
  }
}

/**
 * The head of a page from the SEO plugin's fields: its title, description and share image when they are filled in,
 * and the site's own otherwise (`fallback`), a canonical address, robots, the Open Graph properties link previews read,
 * Twitter's card tags when the site asks for them, and the page's structured data.
 */
export function seoMeta<Result extends PageLike>(options: {
  siteName?: string;
  /** The site's public origin. The request's own by default. */
  origin?: string;
  /** The title, description and share image when the SEO fields are empty. The page's title by default. */
  fallback?: (result: Result) => { title: string; description?: string | undefined; image?: string | undefined };
  /** The Open Graph type: "article" for a story, "website" by default. */
  type?: (result: Result) => string;
  /** Write Twitter's card tags too, with the site's and the author's handles when given. */
  twitter?: boolean | { site?: string; creator?: string };
  /** The title as the head writes it, from the page's or the fallback's: "%s | Site", say. As it is by default. */
  title?: (title: string, result: Result) => string;
  /**
   * The canonical address when the page names none, from its path and the address's query: with a closing slash, or a
   * listing's page number, say. The path by default.
   */
  canonical?: (path: string, query: URLSearchParams, result: Result) => string;
  /** The page's structured data, from what its SEO field holds: what the site adds to it, or puts in its place. */
  structuredData?: (result: Result, authored: unknown[], origin: string) => unknown[];
}) {
  return (result: Result, request: { origin: string; query?: URLSearchParams }): PageMeta => {
    // A code page's head stands where a page's SEO fields would (ROUTE-1).
    const head = result.page?.head;
    const fields = head ? { title: head.title, seoTitle: head.title, seoDescription: head.description, seoImage: head.image, seoNoindex: head.noindex } : (result.page?.fields ?? {});
    const fallback = options.fallback?.(result) ?? { title: text(fields.title) ?? "Not found" };
    const plain = text(fields.seoTitle) ?? fallback.title;
    const title = options.title ? options.title(plain, result) : plain;
    const description = text(fields.seoDescription) ?? fallback.description;
    if (!result.page) return { title, ...(description ? { description } : {}) };
    const origin = options.origin ?? request.origin;
    const canonical = absoluteUrl(text(fields.seoCanonical) ?? (options.canonical ? options.canonical(result.page.path, request.query ?? new URLSearchParams(), result) : result.page.path), origin);
    const given = imageUrl(fields.seoImage) ?? fallback.image;
    const image = given ? absoluteUrl(given, origin) : undefined;
    const openGraph: Record<string, string> = { "og:type": options.type?.(result) ?? "website", "og:title": title, "og:url": canonical };
    if (description) openGraph["og:description"] = description;
    if (image) openGraph["og:image"] = image;
    if (options.siteName) openGraph["og:site_name"] = options.siteName;
    const handles = typeof options.twitter === "object" ? options.twitter : {};
    const twitter: Record<string, string> | undefined = options.twitter
      ? { "twitter:card": image ? "summary_large_image" : "summary", ...(handles.site ? { "twitter:site": handles.site } : {}), ...(handles.creator ? { "twitter:creator": handles.creator } : {}), "twitter:title": title, ...(description ? { "twitter:description": description } : {}), ...(image ? { "twitter:image": image } : {}) }
      : undefined;
    const authored = jsonItems(fields.seoJsonLd);
    const jsonLd = options.structuredData ? options.structuredData(result, authored, origin) : authored;
    return { title, ...(description ? { description } : {}), canonical, ...(fields.seoNoindex === true ? { robots: "noindex" } : {}), openGraph, ...(twitter ? { twitter } : {}), ...(jsonLd.length ? { jsonLd } : {}) };
  };
}
