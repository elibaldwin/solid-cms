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
}

interface PageLike {
  page: { type: string; path: string; fields: Record<string, unknown> } | null;
}

const text = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined);

/** An address as written in a field ("/about", "https://…") made absolute against the site's origin. */
export function absoluteUrl(href: string, origin: string): string {
  try {
    return new URL(href, `${origin.replace(/\/$/, "")}/`).href;
  } catch {
    return `${origin.replace(/\/$/, "")}/`;
  }
}

/**
 * The head of a page from the SEO plugin's fields: its title and description when they are filled in, and the
 * site's own otherwise (`fallback`), a canonical address, robots, and the Open Graph properties link previews read.
 */
export function seoMeta<Result extends PageLike>(options: {
  siteName?: string;
  /** The site's public origin. The request's own by default. */
  origin?: string;
  /** The title and description when the SEO fields are empty. The page's title by default. */
  fallback?: (result: Result) => { title: string; description?: string | undefined };
  /** The Open Graph type: "article" for a story, "website" by default. */
  type?: (result: Result) => string;
}) {
  return (result: Result, request: { origin: string }): PageMeta => {
    const fields = result.page?.fields ?? {};
    const fallback = options.fallback?.(result) ?? { title: text(fields.title) ?? "Not found" };
    const title = text(fields.seoTitle) ?? fallback.title;
    const description = text(fields.seoDescription) ?? fallback.description;
    if (!result.page) return { title, ...(description ? { description } : {}) };
    const canonical = absoluteUrl(text(fields.seoCanonical) ?? result.page.path, options.origin ?? request.origin);
    const openGraph: Record<string, string> = { "og:type": options.type?.(result) ?? "website", "og:title": title, "og:url": canonical };
    if (description) openGraph["og:description"] = description;
    if (options.siteName) openGraph["og:site_name"] = options.siteName;
    return { title, ...(description ? { description } : {}), canonical, ...(fields.seoNoindex === true ? { robots: "noindex" } : {}), openGraph };
  };
}
