// DUR-1: a video's length as YouTube gave it to the import (scripts/import/video-lengths.ts), written as the live site writes it.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const LENGTHS_FILE = join(resolve(import.meta.dir, "../.."), ".data/video-lengths/answers.json");

export interface LengthAnswer {
  id: string;
  status: number | null;
  at: string;
  seconds?: number;
  error?: string;
}

/** A YouTube video's id, from its address or as it is. */
export function youtubeId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  return /(?:youtube\.com\/(?:watch\?(?:[^&]*&)*v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(text)?.[1];
}

/** As the live site writes a length (featured-video.utils.ts): 9:33, or 1:02:05 from an hour; nothing for none. */
export function formatLength(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "";
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rounded % 60)}` : `${minutes}:${pad(rounded % 60)}`;
}

/** The kept lengths, by video id, read once. */
let kept: ReadonlyMap<string, number> | undefined;
export function keptLength(video: unknown): string | undefined {
  kept ??= new Map(
    Object.values(existsSync(LENGTHS_FILE) ? (JSON.parse(readFileSync(LENGTHS_FILE, "utf8")) as Record<string, LengthAnswer>) : {})
      .filter((answer) => answer.seconds !== undefined)
      .map((answer) => [answer.id, answer.seconds!]),
  );
  const id = youtubeId(video);
  const seconds = id ? kept.get(id) : undefined;
  return seconds ? formatLength(seconds) || undefined : undefined;
}
