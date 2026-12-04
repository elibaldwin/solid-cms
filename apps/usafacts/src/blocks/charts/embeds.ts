/** What a Datawrapper embed's stored code says: the chart's id, its image, its description and its height. */
export interface DatawrapperChart {
  id?: string;
  image?: string;
  alt?: string;
  height?: number;
}

const ENTITIES: Readonly<Record<string, string>> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
const decode = (text: string | undefined) =>
  text
    ?.replace(/&#x([\da-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, digits: string) => String.fromCodePoint(Number(digits)))
    .replace(/&([a-z]+);/gi, (whole, name: string) => ENTITIES[name.toLowerCase()] ?? whole);

/**
 * Reads a Datawrapper chart out of its stored embed code (CHART-5), as text: the code itself is never run. Both of
 * Datawrapper's shapes name the chart on its host: the script's `/<id>/embed.js`, or the frame's `/<id>/<version>/`.
 */
export function readDatawrapper(code: unknown): DatawrapperChart {
  const text = typeof code === "string" ? code : "";
  const id = text.match(/datawrapper\.dwcdn\.net\/([A-Za-z0-9]{3,12})\//)?.[1];
  const image = text.match(/https:\/\/datawrapper\.dwcdn\.net\/[A-Za-z0-9]{3,12}\/(?:\d+\/)?full\.png/)?.[0] ?? (id ? `https://datawrapper.dwcdn.net/${id}/full.png` : undefined);
  const alt = decode(text.match(/\balt="([^"]*)"/)?.[1] ?? text.match(/\btitle="([^"]*)"/)?.[1])?.trim();
  const height = Number(text.match(/min-height:\s*(\d+)px/)?.[1] ?? text.match(/\bheight="(\d+)"/)?.[1]);
  return { id, image, alt: alt || undefined, height: height > 0 ? height : undefined };
}

/** The chart's own page on Datawrapper's host, in a frame: its latest version, plain or without the logo if asked. */
export function datawrapperAddress(id: string | undefined, options: { plain?: boolean; hideLogo?: boolean }): string | undefined {
  if (!id) return undefined;
  const query = [options.plain ? "plain=true" : "", options.hideLogo ? "logo=off" : ""].filter(Boolean).join("&");
  return `https://datawrapper.dwcdn.net/${id}/${query ? `?${query}` : ""}`;
}

/** A Flourish visualisation's or story's public embed (CHART-6), which needs no key. */
export function flourishAddress(id: unknown, type: unknown = "visualisation"): string | undefined {
  const digits = String(id ?? "").trim();
  if (!/^\d+$/.test(digits)) return undefined;
  return `https://flo.uri.sh/${type === "story" ? "story" : "visualisation"}/${digits}/embed?auto=1`;
}
