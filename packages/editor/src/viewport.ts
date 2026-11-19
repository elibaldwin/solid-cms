import { breakpointsOf, type CmsConfig, type ViewportPreset } from "@cms/core";

/** The size the page is previewed at. Without a height the preview is as tall as the canvas allows. */
export interface Viewport {
  width: number;
  height: number | null;
}
export type Zoom = "fit" | number;
export const ZOOMS: readonly Zoom[] = ["fit", 0.5, 0.75, 1, 1.25];
export type Scheme = "system" | "light" | "dark";

export interface Preset extends ViewportPreset {
  /** Where it comes from: derived from the site's breakpoints, declared by the host, or saved by this user. */
  source: "default" | "host" | "user";
}

export interface Breakpoint {
  name: string;
  /** In px. */
  min: number;
}

const px = (length: string) => (/rem$|em$/.test(length.trim()) ? Number.parseFloat(length) * 16 : Number.parseFloat(length));

export const breakpointsPx = (config: Pick<CmsConfig, "tokens">): Breakpoint[] => breakpointsOf(config).map((breakpoint) => ({ name: breakpoint.name, min: px(breakpoint.minWidth) }));

/**
 * Desktop, Tablet and Mobile, placed by the site's own breakpoints so each one shows a different layout:
 * Mobile sits under the first breakpoint, Tablet on the breakpoint nearest 768px, Desktop at or above the widest.
 */
export function defaultPresets(breakpoints: readonly Breakpoint[]): Preset[] {
  const first = breakpoints[0]?.min ?? Infinity;
  const widest = breakpoints.at(-1)?.min ?? 0;
  const tabletRange = breakpoints.filter((breakpoint) => breakpoint.min >= 600 && breakpoint.min < 1024);
  const tablet = tabletRange.sort((a, b) => Math.abs(a.min - 768) - Math.abs(b.min - 768))[0]?.min ?? 768;
  return [
    { name: "Desktop", width: Math.max(1440, widest), source: "default" },
    { name: "Tablet", width: tablet, height: 1024, source: "default" },
    { name: "Mobile", width: Math.min(390, first - 1), height: 844, source: "default" },
  ];
}

export function presetsOf(config: Pick<CmsConfig, "tokens" | "editor">, saved: readonly ViewportPreset[] = []): Preset[] {
  return [
    ...(config.editor.defaultViewports === false ? [] : defaultPresets(breakpointsPx(config))),
    ...(config.editor.viewports ?? []).map((preset) => ({ ...preset, source: "host" as const })),
    ...saved.map((preset) => ({ ...preset, source: "user" as const })),
  ];
}

export const samePreset = (preset: ViewportPreset, viewport: Viewport) => preset.width === viewport.width && (preset.height ?? null) === viewport.height;

/** The breakpoint whose rules are the widest ones applying at a width. "" is the base, below every breakpoint. */
export const activeBreakpoint = (breakpoints: readonly Breakpoint[], width: number): string => breakpoints.filter((breakpoint) => breakpoint.min <= width).at(-1)?.name ?? "";

/** The width that shows a breakpoint: its own threshold, or for the base a width under the first one. */
export function widthFor(breakpoints: readonly Breakpoint[], name: string): number {
  const found = breakpoints.find((breakpoint) => breakpoint.name === name);
  return found ? found.min : Math.min(390, (breakpoints[0]?.min ?? Infinity) - 1);
}

/** Pulls a width onto a breakpoint threshold when it is within a few pixels of one. */
export function snapWidth(breakpoints: readonly Breakpoint[], width: number, tolerance = 8): number {
  const near = breakpoints.find((breakpoint) => Math.abs(breakpoint.min - width) <= tolerance);
  return near ? near.min : width;
}

export const MIN_WIDTH = 240;
export const MAX_WIDTH = 3840;
export const MIN_HEIGHT = 240;
export const clampWidth = (width: number) => Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width)));
export const clampHeight = (height: number) => Math.round(Math.min(MAX_WIDTH, Math.max(MIN_HEIGHT, height)));

/** The scale the preview is drawn at. "fit" shrinks it to the room there is, and never enlarges it. */
export function scaleFor(zoom: Zoom, viewport: Viewport, room: { width: number; height: number }): number {
  if (zoom !== "fit") return zoom;
  const byWidth = room.width > 0 ? room.width / viewport.width : 1;
  const byHeight = viewport.height && room.height > 0 ? room.height / viewport.height : 1;
  return Math.min(1, byWidth, byHeight);
}

/** The view as it is kept in the editor's URL, so a shared link shows the same thing. */
export function readView(search: string): { viewport?: Viewport; zoom?: Zoom; scheme?: Scheme } {
  const params = new URLSearchParams(search);
  const width = Number(params.get("w"));
  const height = Number(params.get("h"));
  const zoom = params.get("zoom");
  const scheme = params.get("scheme");
  return {
    ...(width >= MIN_WIDTH ? { viewport: { width: clampWidth(width), height: height >= MIN_HEIGHT ? clampHeight(height) : null } } : {}),
    ...(zoom === "fit" ? { zoom: "fit" as const } : ZOOMS.includes(Number(zoom) / 100) ? { zoom: Number(zoom) / 100 } : {}),
    ...(scheme === "light" || scheme === "dark" || scheme === "system" ? { scheme } : {}),
  };
}

export function writeView(search: string, view: { viewport: Viewport; zoom: Zoom; scheme: Scheme }): string {
  const params = new URLSearchParams(search);
  // Removed first, so the four always come in the same order whatever was there before.
  for (const key of ["w", "h", "zoom", "scheme"]) params.delete(key);
  params.set("w", String(view.viewport.width));
  if (view.viewport.height) params.set("h", String(view.viewport.height));
  params.set("zoom", view.zoom === "fit" ? "fit" : String(Math.round(view.zoom * 100)));
  params.set("scheme", view.scheme);
  return `?${params.toString()}`;
}
