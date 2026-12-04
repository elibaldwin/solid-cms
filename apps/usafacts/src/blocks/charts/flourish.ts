/** A Flourish Live chart's options, as the content stores them: its template, data, bindings and state. */
export type FlourishJson = Record<string, unknown> & { state?: unknown; data?: unknown };
export type SkeletonHeight = { mobile?: string; tablet?: string; desktop?: string };
type Rows = Record<string, unknown>[];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The chart's own options, when they are inline in the content. */
export const chartJson = (json: unknown): FlourishJson | undefined => (isObject(json) ? json : undefined);

/**
 * Where a remote chart's options are on this origin: the server read and kept them, and handed over the kept copy's
 * address in place of the remote one (CHART-8). An address that wasn't read, or failed, isn't an object here.
 */
export const chartHref = (remote: unknown): string | undefined => (isObject(remote) && typeof remote.href === "string" ? remote.href : undefined);

/** The first list of rows in a chart's data, for the plain table a chart falls back to. */
export function chartRows(json: FlourishJson | undefined): Rows | undefined {
  const data = isObject(json?.data) ? json.data : {};
  for (const rows of Object.values(data)) if (Array.isArray(rows) && rows.length > 0 && isObject(rows[0])) return rows as Rows;
  return undefined;
}

/**
 * The chart's state with its backgrounds made transparent, so it sits on the wrapper's own, as on the live site; and,
 * for a chart drawn small (an aside's card), Flourish's simplified form, as live asks for it (ASIDE-1).
 */
export function liveState(state: unknown, options: { simplified?: boolean } = {}): Record<string, unknown> {
  const own = isObject(state) ? state : {};
  return {
    ...own,
    ...(options.simplified ? { simplified: true } : {}),
    layout: { ...(isObject(own.layout) ? own.layout : {}), background_color_enabled: false },
    color_background: "rgba(255,255,255,0)",
    chart_bg: { background_color_enabled: false },
  };
}

/** The box a chart is drawn in, per breakpoint: the content's heights (a bare number is pixels), else the live site's. */
const DEFAULT_HEIGHTS = { mobile: "400px", tablet: "400px", desktop: "575px" };
const height = (value: string | undefined, fallback: string) => {
  const text = (value ?? "").trim();
  if (/^\d+(\.\d+)?$/.test(text)) return `${text}px`;
  return /^\d+(\.\d+)?(px|pt|in|cm|mm|vw|vh|svh|dvh|em|rem)$/.test(text) ? text : fallback;
};
export const skeletonHeights = (heights: SkeletonHeight | undefined) => ({
  "--uf-flourish-height": height(heights?.mobile, DEFAULT_HEIGHTS.mobile),
  "--uf-flourish-height-md": height(heights?.tablet, DEFAULT_HEIGHTS.tablet),
  "--uf-flourish-height-lg": height(heights?.desktop, DEFAULT_HEIGHTS.desktop),
});
