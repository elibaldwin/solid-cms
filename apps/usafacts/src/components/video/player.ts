const YOUTUBE = /(?:youtube\.com\/(?:watch\?(?:[^&]*&)*v=|embed\/|shorts\/|live\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([\w-]{11})/;

/** A YouTube video's id, from an address or the id itself. */
export function youtubeId(value: string | undefined): string | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  if (/^[\w-]{11}$/.test(text)) return text;
  return YOUTUBE.exec(text)?.[1] ?? (/^([\w-]{11})[&?]/.exec(text)?.[1]);
}

/** YouTube's no-cookie player for a video, started, with nothing of the host's loaded before (QUIET-1, QUIET-3). */
export const youtubePlayer = (id: string) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3`;

/** A YouTube video's thumbnail, from YouTube's image host (allowed as an image, DECISIONS 0149), for an address or id. */
export function youtubeThumbnail(value: string | undefined): string | undefined {
  const id = youtubeId(value);
  return id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : undefined;
}
