// The icon set's files (ICON-1), read as they are, and the names the content and the components use for them (ICON-2,
// ICON-4). Plain functions, so the tools and their tests can use them without Vite.

/** One file of the set: its root's own attributes and what is inside it. */
export interface IconFile {
  viewBox?: string;
  fill?: string;
  preserveAspectRatio?: string;
  width?: number;
  height?: number;
  inner: string;
}

const number = (value: string | undefined) => (value === undefined || value === "" || Number.isNaN(Number(value)) ? undefined : Number(value));

export function parseIcon(text: string): IconFile | undefined {
  const match = /<svg\b([^>]*)>([\s\S]*)<\/svg>/.exec(text);
  if (!match) return undefined;
  const attrs = Object.fromEntries([...match[1]!.matchAll(/([\w:-]+)="([^"]*)"/g)].map((pair) => [pair[1]!, pair[2]!]));
  return { viewBox: attrs.viewBox, fill: attrs.fill, preserveAspectRatio: attrs.preserveAspectRatio, width: number(attrs.width), height: number(attrs.height), inner: match[2]!.trim() };
}

/** A file's name in the set, from its path: ".../search-16.svg" is "search-16". */
export const iconNameOf = (path: string) => path.replace(/^.*\//, "").replace(/\.svg$/, "");

/**
 * The size an icon is drawn at. A name ending in a number carries its width ("search-16" is 16 wide), and the height
 * keeps the file's own proportions; a name without one is drawn at the file's own size, or its view box's.
 */
export function iconSize(name: string, file: IconFile): { width?: number; height?: number } {
  const box = file.viewBox?.trim().split(/[\s,]+/).map(Number);
  const natural = file.width && file.height ? { width: file.width, height: file.height } : box?.[2] && box[3] ? { width: box[2], height: box[3] } : undefined;
  const named = number(/-(\d+)$/.exec(name)?.[1]);
  if (!named) return natural ?? {};
  if (!natural) return { width: named, height: named };
  return { width: named, height: Math.round((natural.height * named * 100) / natural.width) / 100 };
}

/**
 * A button's stored icon is a name without its size (as on the live site): a small button draws the 16 one, the others
 * the 22 one, and a name the set has only once is drawn as it is. Nothing when the set has none of them.
 */
export function buttonIconName(stored: string | undefined, size: string | undefined, has: (name: string) => boolean): string | undefined {
  const base = stored?.trim();
  if (!base) return undefined;
  const sized = `${base}-${size === "Small" || size === "small" ? 16 : 22}`;
  return has(sized) ? sized : has(base) ? base : undefined;
}

const SOCIAL: readonly [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)facebook\.com$/, "facebook"],
  [/(^|\.)(x|twitter)\.com$/, "twitter"],
  [/(^|\.)linkedin\.com$/, "linkedin"],
  [/(^|\.)threads\.(net|com)$/, "threads"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "youtube"],
  [/(^|\.)reddit\.com$/, "reddit"],
];

/** The icon for a link to a social site, by its address. */
export function socialIconName(url: string | undefined): string | undefined {
  let host: string;
  try {
    host = new URL(url ?? "").hostname.toLowerCase();
  } catch {
    return undefined;
  }
  return SOCIAL.find(([pattern]) => pattern.test(host))?.[1];
}
