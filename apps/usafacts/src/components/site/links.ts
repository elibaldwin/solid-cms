import { f } from "@cms/core";

/** A link in a menu: its words, and where it goes, as the site stores it (a path, or an address). */
export const menuLink = f.object({ title: f.text({ label: "Text", required: true }), url: f.text({ label: "Address", required: true }) });
export type MenuLink = { title?: string; url?: string };

/** The links of a list that have both words and an address. */
export const linksOf = (value: unknown): { title: string; url: string }[] =>
  (Array.isArray(value) ? (value as MenuLink[]) : []).filter((link): link is { title: string; url: string } => Boolean(link?.title && link.url));
