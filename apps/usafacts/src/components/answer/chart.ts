import type { ImageAsset } from "@cms/solid/image";
import { createContext, useContext } from "solid-js";

/**
 * What a chart inside a wrapper knows of it: its title, the image of the chart for when the chart can't be drawn, and
 * the wrapper's own CSV of its data, if it has one.
 */
export const ChartContext = createContext<{ title?: string; image?: ImageAsset; csv?: string }>({});
export const useChart = () => useContext(ChartContext);

const quoted = (value: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
/** Rows as CSV, their columns in the first row's order. */
export function toCsv(rows: readonly Record<string, unknown>[]): string {
  const columns = Object.keys(rows[0] ?? {});
  return [columns, ...rows.map((row) => columns.map((column) => row[column]))].map((line) => line.map(quoted).join(",")).join("\n");
}

/**
 * A chart's image address as the import keeps it holds a token for which of its screenshots is meant (screenshots.ts):
 * "download" for the chart's own image and its download, "share" for a link preview.
 */
export const SCREENSHOT_TOKEN = "{%screenshot_type%}";
export const screenshot = (url: string | undefined, kind: "download" | "share" = "download") => url?.replaceAll(SCREENSHOT_TOKEN, kind);

/** A file name for what a chart offers to download. */
export const fileName = (title: string | undefined, kind: string) => `${(title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "chart"}-${kind}`;
