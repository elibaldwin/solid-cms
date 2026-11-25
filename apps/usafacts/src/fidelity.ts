import { blockMarks } from "@cms/solid";

export type PartName = "header" | "footer" | "banner" | "byline" | "date-rail" | "sources" | "related" | "parent-guides";

/**
 * FID-1: names a part of the page's shell in the measurement mode, so the fidelity tool can pair it with the live
 * site's; readers get nothing.
 */
export const part = (name: PartName): Record<string, string> => (blockMarks() ? { "data-fid-part": name } : {});
