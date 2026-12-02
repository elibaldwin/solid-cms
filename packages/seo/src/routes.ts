import type { Cms } from "@cms/core/server";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { absoluteUrl } from "./meta";
import { feedXml, robotsTxt, sitemapXml, type FeedItem } from "./xml";

/** A feed of the newest entries of one type: whichever type has a title and a date. */
export interface FeedDef {
  /** Where it is served, e.g. "/feed.xml". */
  path: string;
  type: string;
  format?: "rss" | "atom";
  title: string;
  description?: string;
  /** How many entries, newest first. 30 by default. */
  limit?: number;
  /** The fields that hold each entry's title and date, and a summary if there is one. */
  fields: { title: string; date: string; summary?: string };
  /** An entry's address. Its `path` by default, which a page type has. */
  link?: (entry: Record<string, unknown>) => string;
  /** More fields `link` reads. */
  select?: readonly string[];
}

export interface SeoRoutes {
  /** The site's public origin. The request's own by default. */
  origin?: string;
  /** Serve /sitemap.xml with every published page that isn't hidden from search. On by default. */
  sitemap?: boolean;
  /** Serve /robots.txt. On by default. */
  robots?: boolean;
  /** A page's address in the sitemap, from its path, shaped as its canonical address is: with a closing slash, say. */
  canonical?: (path: string) => string;
  feeds?: readonly FeedDef[];
}

const xml = (body: string, type: string) => new Response(body, { headers: { "content-type": `${type}; charset=utf-8` } });

/**
 * The addresses of every published page of every public page type, except those hidden from search engines; and of the
 * pages built into the site (ROUTE-2): one at a fixed address unless its head says noindex, one with a pattern by its `paths`.
 */
export async function publishedUrls(cms: Cms, origin: string, canonical: (path: string) => string = (path) => path): Promise<string[]> {
  const lists = await Promise.all(
    [...cms.config.pages.values()].filter((def) => def.public !== false).map(async (def) => {
      const hidable = def.fields.seoNoindex?.kind === "boolean";
      const pages = await cms.find(def.name, { select: hidable ? { path: true, seoNoindex: true } : { path: true }, orderBy: { path: "asc" } });
      return pages.filter((page) => page.seoNoindex !== true).map((page) => String(page.path));
    }),
  );
  const coded = await Promise.all(
    [...cms.config.codePages.values()].map(async (def) => {
      if (def.paths) return def.paths(cms);
      if (def.address.includes(":")) return [];
      return (await cms.fetchPage(def.address)).page?.head?.noindex ? [] : [def.address];
    }),
  );
  return [...new Set([...lists.flat(), ...coded.flat()])].map((path) => absoluteUrl(canonical(path), origin));
}

/** The newest entries of a feed's type, as feed items. */
export async function feedItems(cms: Cms, feed: FeedDef, origin: string): Promise<FeedItem[]> {
  const { title, date, summary } = feed.fields;
  const hasPath = cms.config.types.get(feed.type)?.fields.path !== undefined;
  const select = Object.fromEntries([title, date, ...(summary ? [summary] : []), ...(hasPath ? ["path"] : []), ...(feed.select ?? [])].map((name) => [name, true as const]));
  const entries = await cms.find(feed.type, { select, orderBy: { [date]: "desc" }, limit: feed.limit ?? 30 });
  // An entry with no date yet has no place in a list by date.
  return entries.filter((entry) => !Number.isNaN(new Date(String(entry[date])).getTime())).map((entry) => ({
    title: String(entry[title] ?? ""),
    link: absoluteUrl(feed.link ? feed.link(entry) : String(entry.path ?? "/"), origin),
    date: new Date(String(entry[date])),
    ...(summary && typeof entry[summary] === "string" && entry[summary] ? { summary: entry[summary] as string } : {}),
  }));
}

/**
 * Serves what search engines and feed readers ask a site for, from published content: a sitemap, robots.txt, and
 * RSS or Atom feeds of any type. Nothing here is cached: each answer is a query or two.
 */
export function seoRoutes(site: { cms: Promise<Cms> }, options: SeoRoutes = {}): StartMiddleware {
  const feeds = new Map((options.feeds ?? []).map((feed) => [feed.path, feed]));
  return async (event, next) => {
    const url = new URL(event.request.url);
    const origin = (options.origin ?? url.origin).replace(/\/$/, "");
    const sitemap = options.sitemap !== false;
    if (url.pathname === "/sitemap.xml" && sitemap) return xml(sitemapXml(await publishedUrls(await site.cms, origin, options.canonical)), "application/xml");
    if (url.pathname === "/robots.txt" && options.robots !== false) return new Response(robotsTxt(sitemap ? `${origin}/sitemap.xml` : undefined), { headers: { "content-type": "text/plain; charset=utf-8" } });
    const feed = feeds.get(url.pathname);
    if (!feed) return next();
    const format = feed.format ?? "rss";
    const items = await feedItems(await site.cms, feed, origin);
    const body = feedXml(format, { title: feed.title, ...(feed.description ? { description: feed.description } : {}), link: `${origin}/`, self: `${origin}${feed.path}` }, items);
    return xml(body, format === "rss" ? "application/rss+xml" : "application/atom+xml");
  };
}
