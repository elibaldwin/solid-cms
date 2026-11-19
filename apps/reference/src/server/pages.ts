"use server";

import type { PageResult } from "@cms/core/server";
import { cms } from "./cms";

export interface SiteGlobals {
  settings: { siteName: string; tagline?: string | null; footerText?: string | null } | null;
}

/** A published page, everything it references and the site settings, in one database round trip. */
export async function getPage(path: string): Promise<PageResult<SiteGlobals>> {
  return (await cms).fetchPage<SiteGlobals>(path, {
    globals: { settings: { type: "siteSettings", select: { siteName: true, tagline: true, footerText: true } } },
  });
}
