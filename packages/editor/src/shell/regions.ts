import { regionsOf, type RegionDef } from "@cms/core";
import type { EditorEnv } from "./env";

const LAST_PAGE = "cms-last-page";

/** Notes the page being edited, so a region opened from elsewhere opens inside it (PREVIEW-3). */
export const rememberPage = (id: string) => sessionStorage.setItem(LAST_PAGE, id);

/** What the command palette calls opening a region (PREVIEW-4): "Edit site header". */
export const editRegionLabel = (region: RegionDef) => `Edit ${region.label.charAt(0).toLowerCase()}${region.label.slice(1)}`;

/**
 * Where a region is edited: from a page, never on its own (PREVIEW-3, REGION-4). The page the editor last had open, if
 * it draws the region (unless `home` asks for the home page), else the home page, else any page that draws it. A
 * component region is selected there; one composed from blocks opens in place. Undefined when no page draws it.
 */
export async function regionUrl(env: Pick<EditorEnv, "config" | "api" | "basePath">, region: RegionDef, options: { home?: boolean } = {}): Promise<string | undefined> {
  const pages = await env.api.listPages();
  const draws = (page: { type: string }) => regionsOf(env.config, page.type).some((each) => each.name === region.name);
  const last = options.home ? null : sessionStorage.getItem(LAST_PAGE);
  const page = pages.find((each) => each.id === last && draws(each)) ?? pages.find((each) => each.path === "/" && draws(each)) ?? pages.find(draws);
  if (!page) return undefined;
  const at = `${env.basePath}/pages/${encodeURIComponent(page.id)}`;
  return region.component ? `${at}?region=${encodeURIComponent(region.name)}` : `${at}/fragments/${encodeURIComponent(region.fragment)}/${encodeURIComponent(region.fragment)}`;
}
