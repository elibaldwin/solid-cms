import { readDatawrapper } from "../charts/embeds";

const words = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined);

/**
 * LEGACY-3, as live's featured-visualization.tsx: where it leads (its destination, else the page it picked), what the
 * link is named for (its description, else its title, else the picked chart's title, else the page's), and a picked Datawrapper chart's
 * picture, which is shown in place of the image.
 */
export function featuredTarget(block: { url?: string; accessibleLabel?: string; title?: string; page?: { path?: unknown; title?: unknown }; chart?: unknown }) {
  const chart = block.chart as { kind?: unknown; title?: unknown; embedScript?: unknown } | undefined;
  return {
    href: words(block.url) ?? words(block.page?.path),
    named: words(block.accessibleLabel) ?? words(block.title) ?? words(chart?.title) ?? words(block.page?.title),
    picture: chart?.kind === "datawrapper" ? readDatawrapper(chart.embedScript).image : undefined,
  };
}
