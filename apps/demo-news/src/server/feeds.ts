import type { StartMiddleware } from "@solidjs/vite-plugin";
import { site } from "./cms";

const escape = (text: string) => text.replace(/[<>&'"]/g, (char) => `&#${char.charCodeAt(0)};`);

/**
 * An RSS feed of the newest stories and a sitemap of every published page, built from the CMS's queries.
 * Both are answered from published content only, so they can be cached like pages.
 */
export const feeds: StartMiddleware = async (event, next) => {
  const url = new URL(event.request.url);
  if (url.pathname !== "/feed.xml" && url.pathname !== "/sitemap.xml") return next();
  const cms = await site.cms;
  const origin = url.origin;
  if (url.pathname === "/feed.xml") {
    const stories = await cms.find("article", { select: { title: true, dek: true, path: true, publishedAt: true }, orderBy: { publishedAt: "desc" }, limit: 30 });
    const items = stories
      .map((story) => {
        const link = `${origin}${String(story.path)}`;
        return `<item><title>${escape(String(story.title))}</title><link>${link}</link><guid>${link}</guid><pubDate>${new Date(String(story.publishedAt)).toUTCString()}</pubDate><description>${escape(String(story.dek ?? ""))}</description></item>`;
      })
      .join("");
    const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>The Harbor Ledger</title><link>${origin}/</link><description>News from Wrenmouth and the Ossory Sound.</description>${items}</channel></rss>`;
    return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
  }
  const types = ["homepage", "section", "article", "author", "tag", "landing"];
  const pages = (await Promise.all(types.map((type) => cms.find(type, { select: { path: true } })))).flat();
  const urls = pages.map((page) => `<url><loc>${origin}${escape(String(page.path))}</loc></url>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { "content-type": "application/xml; charset=utf-8" },
  });
};
