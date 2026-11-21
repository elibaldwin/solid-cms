import { regionsOf, type RegionDef } from "@cms/core";
import type { EditorEnv } from "./env";

const LAST_PAGE = "cms-last-page";

/** Notes the page being edited, so a region opened from elsewhere opens inside it (PREVIEW-3). */
export const rememberPage = (id: string) => sessionStorage.setItem(LAST_PAGE, id);

/** What the command palette calls opening a region (PREVIEW-4): "Edit site header". */
export const editRegionLabel = (region: RegionDef) => `Edit ${region.label.charAt(0).toLowerCase()}${region.label.slice(1)}`;

/**
 * Where a region's fragment is edited: in place, never on its own (PREVIEW-3). Inside the page the editor last had
 * open, if that page draws the region (unless `home` asks for the home page), else the home page, else any page that
 * draws it. Undefined when none does.
 */
export async function regionUrl(env: Pick<EditorEnv, "config" | "api" | "basePath">, region: RegionDef, options: { home?: boolean } = {}): Promise<string | undefined> {
  const pages = await env.api.listPages();
  const draws = (page: { type: string }) => regionsOf(env.config, page.type).some((each) => each.name === region.name);
  const last = options.home ? null : sessionStorage.getItem(LAST_PAGE);
  const page = pages.find((each) => each.id === last && draws(each)) ?? pages.find((each) => each.path === "/" && draws(each)) ?? pages.find(draws);
  return page ? `${env.basePath}/pages/${encodeURIComponent(page.id)}/fragments/${encodeURIComponent(region.fragment)}/${encodeURIComponent(region.fragment)}` : undefined;
}
