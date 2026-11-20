"use server";

import type { MenuItem } from "@cms/core";
import { verifyPreviewToken, type PageResult } from "@cms/core/server";
import { site } from "./cms";
import { previewSecret } from "./preview";

export interface SiteGlobals {
  /** The header and footer are fragments; their blocks come back with the page, in `fragments`. */
  settings: { siteName: string; header?: { id: string; name: string }; footer?: { id: string; name: string } } | null;
  sections?: { items?: MenuItem[] };
}

/** A page, everything it references, its queries' results, and the header and footer, in one database round trip. */
export async function getPage(path: string, previewToken?: string | null, url: Record<string, string> = {}): Promise<PageResult<SiteGlobals>> {
  return (await site.cms).fetchPage<SiteGlobals>(path, {
    url,
    stage: verifyPreviewToken(previewSecret, path, previewToken) ? "draft" : "published",
    globals: { settings: { type: "siteSettings", select: { siteName: true, header: { name: true }, footer: { name: true } } } },
  });
}
