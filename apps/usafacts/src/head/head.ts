import type { Block } from "@cms/core";
import type { IconLink } from "@cms/host/render";
import { absoluteUrl, seoMeta } from "@cms/seo";
import { structuredData, type DatedPage } from "./structured-data";
import { screenshot } from "../components/answer/chart";
import { TAG_INDEX_DESCRIPTION, tagIndexTitle, tagOf } from "../pages/tag-index-page/tag-index";

/** The live site's own head, under every page's (layout.tsx's metadata). */
export const SITE_HEAD = {
  title: "USAFacts | Nonpartisan Government Data",
  description: "Our nation, in numbers. USAFacts provides a comprehensive, nonpartisan view of the state of our union.",
  // The share image live's layout names (its Builder asset), as the import keeps it in the library.
  image: "/media/fe61ae53697f4dc1a1ee15336f82cf29/open-graph-1200x630.png",
};

/**
 * BRAND-1: live layout's icon links, in its order, to the files kept in public/ at live's paths. Its browserconfig.xml
 * wasn't fetched, so the meta that names it is left out.
 */
export const SITE_ICONS: readonly IconLink[] = [
  { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
  { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
  { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
  { rel: "apple-touch-icon-precomposed", href: "/apple-touch-icon-precomposed.png" },
  { rel: "apple-touch-icon-precomposed", sizes: "152x152", href: "/apple-touch-icon-152x152-precomposed.png" },
  { rel: "mask-icon", href: "/safari-pinned-tab.svg", color: "#E1197A" },
  { rel: "icon", type: "image/png", sizes: "192x192", href: "/android-chrome-192x192.png" },
  { rel: "icon", type: "image/png", sizes: "512x512", href: "/android-chrome-512x512.png" },
  { rel: "msapplication-TileImage", href: "/mstile-150x150.png" },
];

type Result = { page: DatedPage | null };

const text = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined);
/** An image's address, as a page reads an image field ({ asset: { url } }), or as written. */
const urlOf = (value: unknown): string | undefined => {
  if (typeof value === "string") return text(value);
  if (!value || typeof value !== "object") return undefined;
  if ("url" in value) return text((value as { url: unknown }).url);
  return "asset" in value ? urlOf((value as { asset: unknown }).asset) : undefined;
};

/** Every block in reading order, slots included. */
function* walk(blocks: readonly Block[] | undefined): Generator<Block> {
  for (const block of blocks ?? []) {
    yield block;
    for (const slot of Object.values(block.slots ?? {})) yield* walk(slot as Block[]);
  }
}

/** A rich text's words, its blocks a space apart and the runs inside one together, line breaks dropped as live's. */
function words(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const value = node as { type?: unknown; text?: unknown; content?: unknown[] };
  if (typeof value.text === "string") return value.text;
  const inline = value.type === "paragraph" || value.type === "heading";
  return (value.content ?? []).map(words).filter(Boolean).join(inline ? "" : " ");
}

/** An answer's description, as live's: the words of its first text. */
const firstText = (blocks: readonly Block[] | undefined) => {
  for (const block of walk(blocks)) if (block.type === "RichText") return text(words(block.props.body).replace(/\s+/g, " "));
  return undefined;
};

/** An answer's or explainer's share image, as live's: the first chart wrapper's share image, or its image's share screenshot. */
const chartShareImage = (blocks: readonly Block[] | undefined) => {
  for (const block of walk(blocks)) {
    if (block.type !== "Chart wrapper") continue;
    const own = urlOf(block.props.shareImage);
    const image = own ?? urlOf(block.props.image);
    if (image) return own ? image : screenshot(image, "share");
  }
  return undefined;
};

/** What a page type says of itself, under its SEO fields (SEO-5): as the live site's page routes compute it. */
function fallback(result: Result): { title: string; description?: string; image?: string } {
  const page = result.page;
  if (!page) return { title: SITE_HEAD.title, description: SITE_HEAD.description };
  const fields = page.fields;
  const own = (() => {
    switch (page.type) {
      case "answer-page":
        return { description: firstText(page.blocks), image: chartShareImage(page.blocks) };
      case "explanser-page":
        return { image: chartShareImage(page.blocks) };
      case "article-page":
        return { description: text(fields.description), image: urlOf(fields.image) };
      case "guide-page":
        return { description: text(fields.description), image: urlOf(fields.thumbnail) };
      case "snapshot-guide-page":
        return { description: text(fields.description) };
      // Made from its tag, whatever the entry is called, as live's (tags/[tag]/index/page.tsx).
      case "tag-index-page":
        return { title: `US ${tagIndexTitle(tagOf(fields))}`, description: text(fields.description) ?? TAG_INDEX_DESCRIPTION };
      default:
        return {};
    }
  })();
  return { title: own.title ?? text(fields.title) ?? SITE_HEAD.title, description: own.description ?? SITE_HEAD.description, image: own.image ?? SITE_HEAD.image };
}

/** A page's canonical address from its path, as the live site writes it: with a closing slash. */
export const canonicalPath = (path: string) => (path === "/" ? "/" : `${path}/`);

/**
 * The head of a page (SEO-5): the site's defaults, then what the page type computes from its own fields, then the SEO
 * plugin's fields, as the live site merges them; its title in the site's template, its canonical address with a
 * closing slash, and Twitter's card with the site's handle.
 */
export const pageHead = seoMeta<Result>({
  siteName: "USAFacts",
  ...(process.env.CMS_PUBLIC_ORIGIN ? { origin: process.env.CMS_PUBLIC_ORIGIN } : {}),
  fallback,
  title: (title) => (title === SITE_HEAD.title ? title : `${title} | USAFacts`),
  // A tag index past its first page is listed with its page number, as live's.
  canonical: (path, query, result) => {
    const page = Number.parseInt(query.get("page") ?? "", 10);
    return result.page?.type === "tag-index-page" && page > 1 ? `${canonicalPath(path)}?page=${page}` : canonicalPath(path);
  },
  twitter: { site: "@USAFacts", creator: "@USAFacts" },
  // LD-1: an article's image is its own; an answer's or explainer's is its share image, else its first chart's.
  structuredData: (result, authored, origin) =>
    structuredData(result.page, authored, origin, (page) => {
      const image = page.type === "article-page" ? urlOf(page.fields.image) : (urlOf(page.fields.seoImage) ?? chartShareImage(page.blocks));
      return image ? absoluteUrl(image, origin) : undefined;
    }),
});
