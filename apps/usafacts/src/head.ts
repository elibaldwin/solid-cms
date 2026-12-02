import type { Block } from "@cms/core";
import { seoMeta } from "@cms/seo";
import { screenshot } from "./components/answer/chart";

/** The live site's own head, under every page's (layout.tsx's metadata). */
export const SITE_HEAD = {
  title: "USAFacts | Nonpartisan Government Data",
  description: "Our nation, in numbers. USAFacts provides a comprehensive, nonpartisan view of the state of our union.",
  // The share image live's layout names (its Builder asset), as the import keeps it in the library.
  image: "/media/fe61ae53697f4dc1a1ee15336f82cf29/open-graph-1200x630.png",
};

/** Live's words for a topic listing whose category has no description of its own. */
const CATEGORY_INDEX_DESCRIPTION = "Fact-based answers to the questions we've all been asking and in depth analysis of trending topics";

type Result = { page: { type: string; path: string; fields: Record<string, unknown>; blocks?: readonly Block[] } | null };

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

/** A rich text's words, its blocks a space apart. */
function words(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const value = node as { text?: unknown; content?: unknown[] };
  if (typeof value.text === "string") return value.text;
  return (value.content ?? []).map(words).filter(Boolean).join(" ");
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
      case "category-index-page":
        return { description: text((fields.category as { description?: unknown } | undefined)?.description) ?? CATEGORY_INDEX_DESCRIPTION };
      default:
        return {};
    }
  })();
  return { title: text(fields.title) ?? SITE_HEAD.title, description: own.description ?? SITE_HEAD.description, image: own.image ?? SITE_HEAD.image };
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
  canonical: canonicalPath,
  twitter: { site: "@USAFacts", creator: "@USAFacts" },
});
