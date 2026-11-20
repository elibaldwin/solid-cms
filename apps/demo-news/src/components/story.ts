import type { ImageAsset } from "@cms/solid/image";

/** A story as lists show it. */
export interface Teaser {
  id: string;
  title: string;
  dek?: string;
  path: string;
  publishedAt: string;
  hero?: ImageAsset;
  section?: { title: string; path: string };
  authors?: { title: string }[];
}

/** A page of a query's results. */
export interface StoryPage {
  items: Teaser[];
  total: number;
  page: number;
  pages: number;
  params?: Record<string, string>;
}

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

/** "Nov 12, 2026". The same on the server and in the editor's preview: the zone is fixed. */
export const formatDay = (iso: string) => day.format(new Date(iso));
export const formatTime = (iso: string) => time.format(new Date(iso));
