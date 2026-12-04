import { remoteHosts } from "../schema/tokens";

// QUIET-1: every host a public page may request, and when. Nothing else is asked for: no search, sign-up, analytics,
// telemetry, consent or chat service. The render sweep and the hosts test read this list.

export type HostUse = "images" | "charts" | "embeds" | "video";

export interface AllowedHost {
  host: string;
  use: HostUse;
  /** "key": only when the Flourish key is set. "play": only after the reader presses play. */
  when?: "key" | "play";
}

/**
 * What a drawn Flourish chart requests: its template, the visualisation and its styles (DECISIONS 0139). Some of its
 * templates load their fonts from Google, or a library from jsDelivr, from inside Flourish's own frame: they come with
 * the chart (the owner allowed jsDelivr, DECISIONS 0149).
 */
export const flourishHosts = ["public.flourish.studio", "flourish-api.com", "flo.uri.sh", "tiles.flourish.studio", "fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"] as const;

/** Datawrapper's charts, for its embeds (CHART-5). */
export const datawrapperHosts = ["datawrapper.dwcdn.net"] as const;

/**
 * What Datawrapper's frame asks besides its chart (CHART-9): static.dwcdn.net, its fonts and scripts, and pt.dwcdn.net, a
 * stylesheet named for the chart that counts its views, which the owner accepted (v8 section 2, row 11).
 */
export const datawrapperFrameHosts = ["static.dwcdn.net", "pt.dwcdn.net"] as const;

/** Whether a Datawrapper chart is framed: it is (CHART-9), its image showing until the frame draws, and if it fails. */
export const datawrapperFrames = true;

/** Flourish's public embed (CHART-6), which needs no key: the frame, the visualisation, and the fonts and libraries some templates load. */
export const flourishEmbedHosts = ["flo.uri.sh", "public.flourish.studio", "fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"] as const;

/** YouTube's thumbnails, shown as images before anyone presses play (the owner allowed them, DECISIONS 0149). */
export const videoImageHosts = ["i.ytimg.com"] as const;

/** The players a video opens once the reader presses play, and not before. */
export const videoHosts = ["www.youtube-nocookie.com", "www.youtube.com", "player.vimeo.com", "i.vimeocdn.com"] as const;

/** Where a remote chart's JSON is: the server reads it (CHART-8), and the page never asks for it. */
export const chartDataHosts = ["staticweb.usafacts.org"] as const;
/** Where a remote chart's JSON is kept, and the address on this origin it is served at (DECISIONS 0139, 0144). */
export const CHART_DATA = { dir: ".data/flourish", servedAt: "/chart-data" } as const;

/**
 * YouTube's players in stored markup load as they are, as on the live site: the owner's exception to QUIET-3
 * (2026-11-25). What the player's own page then loads is YouTube's, inside its frame.
 */
export const markupVideoFrames = ["www.youtube.com", "www.youtube-nocookie.com"] as const;

/** Frames stored markup may load besides the players: USAFacts' own static file host (the owner's choice, 2026-11-25). */
export const markupFrames = [...markupVideoFrames, "usafactsstatic.blob.core.windows.net"] as const;

export const allowedHosts: readonly AllowedHost[] = [
  ...remoteHosts.map((host): AllowedHost => ({ host, use: "images" })),
  ...videoImageHosts.map((host): AllowedHost => ({ host, use: "images" })),
  ...flourishHosts.map((host): AllowedHost => ({ host, use: "charts", when: "key" })),
  ...datawrapperHosts.map((host): AllowedHost => ({ host, use: "embeds" })),
  ...datawrapperFrameHosts.map((host): AllowedHost => ({ host, use: "embeds" })),
  ...flourishEmbedHosts.map((host): AllowedHost => ({ host, use: "charts" })),
  ...videoHosts.filter((host) => !(markupVideoFrames as readonly string[]).includes(host)).map((host): AllowedHost => ({ host, use: "video", when: "play" })),
  ...markupFrames.map((host): AllowedHost => ({ host, use: "embeds" })),
];

/**
 * The hosts a page may request besides its own origin: the image hosts, Datawrapper, Flourish's public embed, Flourish's
 * Live API when the key is set, and the video players once the reader has pressed play.
 */
export function pageHosts(options: { flourishKey: boolean; played?: boolean }): Set<string> {
  return new Set(allowedHosts.filter((entry) => (entry.when === "key" ? options.flourishKey : entry.when === "play" ? options.played === true : true)).map((entry) => entry.host));
}

/** What stored markup may run or load (QUIET-2): scripts and frames from the embed hosts, YouTube's players, images from the image hosts. */
export const rawHtmlHosts: { code: readonly string[]; media: readonly string[]; frames: readonly string[] } = { code: [...datawrapperHosts], media: [...remoteHosts], frames: [...markupFrames] };
