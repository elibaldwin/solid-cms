const words = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined);

/**
 * LEGACY-3, as live's featured-visualization.tsx: where it leads (its destination, else the page it picked), what the
 * link is named for (its description, else its title, else the picked chart's title, else the page's).
 */
export function featuredTarget(block: { url?: string; accessibleLabel?: string; title?: string; page?: { path?: unknown; title?: unknown }; chart?: unknown }) {
  const chart = block.chart as { title?: unknown } | undefined;
  return {
    href: words(block.url) ?? words(block.page?.path),
    named: words(block.accessibleLabel) ?? words(block.title) ?? words(chart?.title) ?? words(block.page?.title),
  };
}

export interface PickedChart {
  kind?: string;
  json?: unknown;
  remoteJsonUrl?: unknown;
  id?: unknown;
  flourishId?: string;
  flourishType?: string;
  embedScript?: string;
  hideHeaderFooter?: boolean;
  hideLogo?: boolean;
}

/** Whether a picked chart has what its kind needs to be drawn live. */
export function isDrawable(chart: PickedChart | undefined): boolean {
  if (!chart) return false;
  if (chart.kind === "flourish") return Boolean(chart.json || chart.remoteJsonUrl || typeof chart.id === "number");
  if (chart.kind === "flourish-embed") return Boolean(chart.flourishId);
  if (chart.kind === "datawrapper") return Boolean(chart.embedScript);
  return false;
}
