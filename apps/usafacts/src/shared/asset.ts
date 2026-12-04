import type { ImageAsset } from "@cms/solid/image";

/**
 * An image as a page's nested fields give it: `{ asset: { url, … } }`, where a block's prop gives the asset itself.
 * Either way, the asset.
 */
export function assetOf(value: unknown): ImageAsset | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const inner = (value as { asset?: unknown }).asset;
  const asset = typeof inner === "object" && inner !== null ? inner : value;
  return typeof (asset as ImageAsset).url === "string" ? (asset as ImageAsset) : undefined;
}
