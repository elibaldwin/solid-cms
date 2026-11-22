// COVER-2 and COMP-3: what a drawn component leaves out, or does without its service (QUIET-3). A component not listed
// here is "drawn" when it has a view, "not yet" when it is still a placeholder, and "excluded" when scope.ts says so.

export interface ComponentState {
  state: "inert" | "simplified";
  /** What it leaves out, and why. */
  note: string;
}

export const states: Readonly<Record<string, ComponentState>> = {
  GeoPickerTitle: { state: "simplified", note: "The location picker is a list that opens in place, with no script; the live site's search in it is left out. The banner's icon is one color: the live site keeps its black lines too." },
  BigNumberGroup: { state: "simplified", note: "Its sources open in place rather than in a dialog." },
  Table: { state: "simplified", note: "Sorting by a column is left out. Its sources open in place rather than in a dialog. A row links to its place's page only when that page is in the question's first 500 places (the siblings query's limit)." },
  Group: { state: "simplified", note: "The analytics tag it adds to link clicks isn't sent (QUIET-2)." },
  ABTestWrapper: { state: "inert", note: "The control is drawn and the variant isn't: no A/B test service is called (QUIET-3). The editor shows the variant under a note." },
  PCMEntry: { state: "inert", note: "Drawn with its question, which can't be changed or sent: the AI chat isn't called (QUIET-3). The live site hides it behind a feature flag." },
  "Chart wrapper": {
    state: "simplified",
    note: "The chart's text and the sources open in place instead of in a dialog; the downloads are links under the chart. Left out: the AI disclaimer, sharing, the chat entry (QUIET-3), and the sources from a CSV file (sourcesCSV), which aren't read.",
  },
  FlourishLive: {
    state: "simplified",
    note: "Drawn with Flourish's Live API when the key is set, starting as it nears the screen whatever lazyLoad says; without the key, or when Flourish fails, the wrapper's image, else a table of the data (CHART-3). A remote chart's JSON is read on the server and kept (CHART-8). No analytics events.",
  },
  RawHtml: {
    state: "simplified",
    note: "Stored markup runs scripts and frames only from the hosts on the list (src/hosts.ts): Datawrapper. Inline scripts and event handlers never run; a frame from another host is a link to it; images come from the image hosts (QUIET-2).",
  },
};
