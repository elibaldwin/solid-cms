/** A site whose pages may be shown in a frame, and how one of its addresses becomes the address to frame. */
export interface EmbedProvider {
  name: string;
  /** The frame's address for a page address, or null if the page isn't this provider's. */
  src(url: URL): string | null;
  /** True for providers that play video, which the Video block accepts. */
  video?: boolean;
}

const id = (value: string | null | undefined) => (value && /^[\w-]{3,64}$/.test(value) ? value : null);

/** The providers the Embed block frames. Anything else is shown as a link: a frame runs the other site's code on the page. */
export const EMBED_PROVIDERS: readonly EmbedProvider[] = [
  {
    name: "YouTube",
    video: true,
    src(url) {
      const host = url.hostname.replace(/^(www|m)\./, "");
      const video =
        host === "youtu.be" ? id(url.pathname.slice(1)) : host === "youtube.com" || host === "youtube-nocookie.com" ? id(url.searchParams.get("v") ?? /^\/(embed|shorts|live)\/([\w-]+)/.exec(url.pathname)?.[2]) : null;
      // The address that sets no cookies until the visitor plays.
      return video ? `https://www.youtube-nocookie.com/embed/${video}` : null;
    },
  },
  {
    name: "Vimeo",
    video: true,
    src(url) {
      const video = /(^|\.)vimeo\.com$/.test(url.hostname) ? /^\/(?:video\/)?(\d{4,12})/.exec(url.pathname)?.[1] : undefined;
      return video ? `https://player.vimeo.com/video/${video}` : null;
    },
  },
  {
    name: "Google Maps",
    src(url) {
      if (!/^(www\.)?google\.[a-z.]{2,6}$/.test(url.hostname) || !url.pathname.startsWith("/maps")) return null;
      if (url.pathname.startsWith("/maps/embed")) return url.href;
      // A place search can be framed as it is; other map pages refuse to be.
      const place = url.searchParams.get("q") ?? /^\/maps\/place\/([^/]+)/.exec(url.pathname)?.[1];
      return place ? `https://www.google.com/maps?q=${encodeURIComponent(decodeURIComponent(place.replace(/\+/g, " ")))}&output=embed` : null;
    },
  },
  {
    name: "OpenStreetMap",
    src(url) {
      if (!/(^|\.)openstreetmap\.org$/.test(url.hostname)) return null;
      if (url.pathname === "/export/embed.html") return url.href;
      // A map link is "#map=zoom/lat/lon". The frame wants the box that view shows.
      const view = /map=(\d{1,2})\/(-?[\d.]+)\/(-?[\d.]+)/.exec(url.hash);
      if (!view) return null;
      const [zoom, lat, lon] = [Number(view[1]), Number(view[2]), Number(view[3])];
      const span = 360 / 2 ** zoom;
      const box = [lon - span, lat - span / 2, lon + span, lat + span / 2].map((value) => value.toFixed(5)).join(",");
      return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${lat},${lon}`;
    },
  },
  {
    name: "Spotify",
    src(url) {
      const found = url.hostname === "open.spotify.com" ? /^\/(?:embed\/)?(track|album|playlist|episode|show)\/([\w]+)/.exec(url.pathname) : null;
      return found ? `https://open.spotify.com/embed/${found[1]}/${found[2]}` : null;
    },
  },
];

/** The frame for an address, if one of the providers has one. Only https pages are framed. */
export function embedSrc(address: string | undefined, providers: readonly EmbedProvider[] = EMBED_PROVIDERS): { provider: string; src: string } | null {
  let url: URL;
  try {
    url = new URL(address ?? "");
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  for (const provider of providers) {
    const src = provider.src(url);
    if (src) return { provider: provider.name, src };
  }
  return null;
}
