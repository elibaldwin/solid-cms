const ENTITIES: Record<string, string> = { "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" };
export const escapeXml = (value: string) => value.replace(/[<>&'"]/g, (char) => ENTITIES[char]!);

/** A sitemap of absolute addresses. */
export function sitemapXml(urls: readonly string[]): string {
  const entries = urls.map((url) => `<url><loc>${escapeXml(url)}</loc></url>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`;
}

export interface FeedItem {
  title: string;
  /** Absolute. */
  link: string;
  date: Date;
  summary?: string;
}

export interface FeedChannel {
  title: string;
  description?: string;
  /** The site's address. */
  link: string;
  /** The feed's own address. */
  self: string;
}

/** An RSS 2.0 or Atom feed, newest first as given. */
export function feedXml(format: "rss" | "atom", channel: FeedChannel, items: readonly FeedItem[]): string {
  const x = escapeXml;
  if (format === "rss") {
    const entries = items
      .map((item) => `<item><title>${x(item.title)}</title><link>${x(item.link)}</link><guid>${x(item.link)}</guid><pubDate>${item.date.toUTCString()}</pubDate>${item.summary ? `<description>${x(item.summary)}</description>` : ""}</item>`)
      .join("");
    return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${x(channel.title)}</title><link>${x(channel.link)}</link><description>${x(channel.description ?? channel.title)}</description><atom:link href="${x(channel.self)}" rel="self" type="application/rss+xml"/>${entries}</channel></rss>`;
  }
  const updated = (items[0]?.date ?? new Date(0)).toISOString();
  const entries = items
    .map((item) => `<entry><title>${x(item.title)}</title><id>${x(item.link)}</id><link href="${x(item.link)}"/><updated>${item.date.toISOString()}</updated>${item.summary ? `<summary>${x(item.summary)}</summary>` : ""}</entry>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>${x(channel.title)}</title>${channel.description ? `<subtitle>${x(channel.description)}</subtitle>` : ""}<id>${x(channel.self)}</id><link href="${x(channel.link)}"/><link rel="self" href="${x(channel.self)}"/><updated>${updated}</updated>${entries}</feed>`;
}

/** Lets crawlers in, keeps them out of the editor, and points at the sitemap. */
export const robotsTxt = (sitemap: string | undefined) => `User-agent: *\nDisallow: /admin\n${sitemap ? `Sitemap: ${sitemap}\n` : ""}`;
