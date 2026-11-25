import { ASSET_TYPE, type CmsConfig } from "@cms/core";
import type { IconNode } from "@cms/ui";
import { CalendarClock, Database, FileText, Images, LayoutTemplate, PanelsTopLeft, Settings2, Signpost } from "@cms/ui/icons";
import { typeIcon } from "./icons";
import { typeListLabel } from "./labels";

/** The `current` of the Scheduled screen, which lists no one type. */
export const SCHEDULED = "#scheduled";
/** The `current` of the Redirects screen. */
export const REDIRECTS = "#redirects";
/** The `current` of the Layout item, which is never a screen of its own. */
export const LAYOUT = "#layout";

/** One item of the editor's navigation. `current` is what the shell is given on that item's screen. */
export interface NavItem {
  href: string;
  label: string;
  icon: IconNode;
  current: string | null;
}

/** The editor's navigation, in order: what the shell draws, and what the server's frame draws before it (NAV-3). */
export function navItems(config: CmsConfig, basePath: string): NavItem[] {
  // Assets have a screen of their own.
  const structured = [...config.types.values()].filter((def) => !config.pages.has(def.name) && def.name !== ASSET_TYPE);
  return [
    { href: basePath, label: "Pages", icon: FileText, current: null },
    ...(config.regions.size > 0 ? [{ href: `${basePath}/layout`, label: "Layout", icon: PanelsTopLeft, current: LAYOUT }] : []),
    { href: `${basePath}/assets`, label: "Assets", icon: Images, current: ASSET_TYPE },
    { href: `${basePath}/scheduled`, label: "Scheduled", icon: CalendarClock, current: SCHEDULED },
    { href: `${basePath}/redirects`, label: "Redirects", icon: Signpost, current: REDIRECTS },
    ...structured.map((def) => ({ href: `${basePath}/content/${def.name}`, label: typeListLabel(config, def.name), icon: typeIcon(config, def.name) ?? (def.singleton ? Settings2 : Database), current: def.name })),
  ];
}

const escape = (text: string) => text.replace(/[&<>"]/g, (character) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[character]};`);
const iconHtml = (icon: IconNode) =>
  `<svg class="cms-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([, value]) => value !== undefined).map(([name, value]) => `${name}="${escape(String(value))}"`).join(" ")}/>`)
    .join("")}</svg>`;

/**
 * The editor's frame as the server draws it, for the screen at `path`, before the editor's script runs (NAV-3): the
 * page editor's top bar, or the shell's sidebar with its navigation, in the theme the head has already applied. The
 * script replaces it with the editor itself, in the same task, so no frame in between is blank.
 */
export function frameHtml(config: CmsConfig, basePath: string, path: string): string {
  const theme = config.editor.theme;
  const brand = `<span class="cms-brand">${theme?.logo ? `<img class="cms-brand-logo" src="${escape(theme.logo)}" alt="" />` : `<span class="cms-brand-mark" aria-hidden="true">${iconHtml(LayoutTemplate)}</span>`}<span class="cms-brand-name">${escape(theme?.productName ?? "CMS")}</span></span>`;
  const rest = path.slice(basePath.length);
  if (/^\/(pages|fragments)\/./.test(rest)) {
    return `<div class="cms-ui cms-app" data-cms-frame=""><div class="cms-editor"><header class="cms-topbar"><div class="cms-topbar-start">${brand}</div></header><div class="cms-workspace"></div></div></div>`;
  }
  const type = /^\/content\/([^/]+)/.exec(rest)?.[1];
  const current = rest.startsWith("/scheduled") ? SCHEDULED : rest.startsWith("/redirects") ? REDIRECTS : rest.startsWith("/assets") ? ASSET_TYPE : type ? decodeURIComponent(type) : rest === "" || rest === "/" ? null : undefined;
  const links = navItems(config, basePath)
    .map((item) => `<a class="cms-nav-link" href="${escape(item.href)}"${item.current === current ? ' aria-current="page"' : ""}>${iconHtml(item.icon)}${escape(item.label)}</a>`)
    .join("");
  return `<div class="cms-ui cms-app" data-cms-frame=""><div class="cms-shell"><div class="cms-sidebar"><a class="cms-sidebar-brand" href="${escape(basePath)}">${brand}</a><nav class="cms-nav" aria-label="Content">${links}</nav></div><main class="cms-main"></main></div></div>`;
}

