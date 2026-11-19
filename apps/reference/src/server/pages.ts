"use server";

import { verifyPreviewToken, type PageResult } from "@cms/core/server";
import { cms } from "./cms";
import { previewSecret } from "./preview";

export interface SiteGlobals {
  settings: { siteName: string; tagline?: string | null; footerText?: string | null } | null;
}

/**
 * A page, everything it references and the site settings, in one database round trip.
 * Published content, unless a valid preview token for this path asks for the draft.
 * `url` holds the query-string parameters the page's queries read, such as the page number of a list.
 */
export async function getPage(path: string, previewToken?: string | null, url: Record<string, string> = {}): Promise<PageResult<SiteGlobals>> {
  return (await cms).fetchPage<SiteGlobals>(path, {
    url,
    stage: verifyPreviewToken(previewSecret, path, previewToken) ? "draft" : "published",
    globals: { settings: { type: "siteSettings", select: { siteName: true, tagline: true, footerText: true } } },
  });
}
