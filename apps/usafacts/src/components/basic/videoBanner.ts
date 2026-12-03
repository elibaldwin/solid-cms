import type { Block } from "@cms/core";
import { assetOf } from "../article/asset";

/** The id a basic page's own video banner is hydrated under (TOP-1): no block's id has a dash in this form. */
export const PAGE_VIDEO_BANNER = "page-video-banner";

const text = (value: unknown) => (typeof value === "string" ? value : undefined);

/**
 * A basic page's video banner from its own fields, as live's route draws it (page-video-banner.utils.ts): for the video
 * detail page format, or any page with a video address. Undefined when the page has none. The export's pages keep
 * the flat fields only; none holds the nested `videoBanner`.
 */
export function pageVideoBanner(fields: Record<string, unknown>): Record<string, unknown> | undefined {
  const videoUrl = text(fields.videoUrl)?.trim();
  if (fields.contentFormat !== "video-detail-page" && !videoUrl) return undefined;
  const byline = Array.isArray(fields.byline) ? (fields.byline as { avatar?: unknown; text?: unknown }[]).map((person) => ({ avatar: assetOf(person?.avatar), text: text(person?.text) })) : undefined;
  return {
    title: text(fields.title),
    videoUrl,
    videoThumbnail: assetOf(fields.videoThumbnail),
    description: text(fields.description),
    byline,
    episodeNumber: text(fields.episodeNumber),
    currentPage: text(fields.currentPage),
    currentPageUrl: text(fields.currentPageUrl),
    breadcrumbPages: Array.isArray(fields.breadcrumbPages) ? fields.breadcrumbPages : undefined,
    jumpLinkText: text(fields.jumpLinkText),
    jumpLinkAnchorId: text(fields.jumpLinkAnchorId),
    // LD-3: live's video page writes its trail as a BreadcrumbList; its banner block doesn't.
    pageTrail: true,
  };
}

/** The banner as a block, for the host to count among the page's interactive ones: its script is then loaded. */
export const pageVideoBannerBlocks = (page: { type: string; fields: Record<string, unknown> } | null | undefined): Block[] =>
  page?.type === "basic-page" && pageVideoBanner(page.fields) ? [{ id: PAGE_VIDEO_BANNER, type: "VideoBanner", props: {} }] : [];
