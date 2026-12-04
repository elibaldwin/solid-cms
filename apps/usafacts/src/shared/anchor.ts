import type { ImageAsset } from "@cms/solid/image";

/** A section's anchor: the block's own, else its title as a slug, so the shell's jump list and the section agree. */
export const sectionAnchor = (anchor: string | undefined, title: string | undefined): string | undefined =>
  anchor?.trim() ||
  (title
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") ||
    undefined);

/** A category's name as the live site shortens it in a trail or an eyebrow: its first word. */
export const firstWord = (name: string | undefined) => name?.trim().split(/\s+/)[0];

/** "1 article", "6 articles", or nothing for none. */
export const articleCount = (count: number | undefined) => (count ? `${count} ${count === 1 ? "article" : "articles"}` : undefined);

/** An image field's value as a page's fields or a query's results hold it, or as a block's props have it already. */
export function imageOf(value: unknown): ImageAsset | undefined {
  const image = value as { url?: unknown; asset?: unknown; alt?: unknown } | null | undefined;
  if (!image || typeof image !== "object") return undefined;
  if (typeof image.url === "string" && image.url) return image as ImageAsset;
  const asset = image.asset as { url?: unknown } | null | undefined;
  if (asset && typeof asset === "object" && typeof asset.url === "string" && asset.url) return { ...(asset as ImageAsset), ...(typeof image.alt === "string" && image.alt ? { alt: image.alt } : {}) };
  return undefined;
}
