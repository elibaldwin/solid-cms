import { f } from "@cms/core";

/** The rich text the site's text fields offer. */
export const richText = {
  headings: [1, 2, 3, 4, 5, 6],
  colors: "palette",
  highlights: "highlight",
  sizes: "text",
  tables: true,
  indent: true,
} as const;

// A chart picked from a page, drawn live (IMP-9, SPOT-2). A Flourish chart's data address is read on the server, as an
// answer page's own chart's is.
export const pickedChart = (options: { label: string; help: string }) =>
  f.object(
    {
      kind: f.select(["flourish", "flourish-embed", "datawrapper"], { label: "Kind" }),
      title: f.text({ label: "Title" }),
      json: f.json({ label: "Flourish chart (JSON)" }),
      remoteJsonUrl: f.external("flourish", { label: "Flourish chart data address" }),
      id: f.number({ label: "Flourish ID" }),
      flourishId: f.text({ label: "Flourish embed ID" }),
      flourishType: f.select(["story", "visualisation"], { label: "Flourish embed kind" }),
      embedScript: f.text({ label: "Datawrapper embed code" }),
      hideHeaderFooter: f.boolean({ label: "Hide Datawrapper's header and footer" }),
      hideLogo: f.boolean({ label: "Hide Datawrapper's logo" }),
      sourceBlockId: f.text({ label: "Picked from block", help: "The block on the page the chart was picked from." }),
    },
    options,
  );
