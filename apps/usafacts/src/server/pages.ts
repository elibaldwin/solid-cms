"use server";

import { verifyPreviewToken, type PageResult } from "@cms/core/server";
import { site } from "./cms";
import { previewSecret } from "./preview";

/** A page by its address, with everything it references, in one query. A valid preview link reads the draft. */
export async function getPage(path: string, previewToken?: string | null, url: Record<string, string> = {}): Promise<PageResult<{}>> {
  return (await site.cms).fetchPage(path, { url, stage: verifyPreviewToken(previewSecret, path, previewToken) ? "draft" : "published" });
}
