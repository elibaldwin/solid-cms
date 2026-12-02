import { imageSource, servedWidth } from "@cms/core";
import type { AssetRow } from "../../api";

export const assetName = (asset: AssetRow): string => asset.filename || asset.alt || asset.url.split("/").pop() || asset.id;
export const isImage = (asset: AssetRow): boolean => (asset.mime ?? "").startsWith("image/") || /\.(svg|png|jpe?g|webp|avif|gif)$/i.test(asset.url);

/** A small copy of an image, at a width the server makes, or the image itself when it can't be resized. Nothing for other files. */
export const thumbnail = (asset: AssetRow, width = 320): string | undefined => (isImage(asset) ? imageSource(asset, { widths: [servedWidth(width)] }).src : undefined);

export function formatBytes(bytes: number | undefined): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const kind = (asset: AssetRow) => (asset.mime ?? "").split("/")[1]?.replace("+xml", "").toUpperCase() ?? "";
/** "JPEG · 1600 × 1000 · 240 kB" */
export const assetFacts = (asset: AssetRow): string =>
  [kind(asset), asset.width && asset.height ? `${asset.width} × ${asset.height}` : "", formatBytes(asset.size)].filter(Boolean).join(" · ");
