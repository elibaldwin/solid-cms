// COVER-2 and COMP-3: what a drawn component leaves out, or does without its service (QUIET-3). A component not listed
// here is "drawn" when it has a view, "not yet" when it is still a placeholder, and "excluded" when scope.ts says so.

export interface ComponentState {
  state: "inert" | "simplified";
  /** What it leaves out, and why. */
  note: string;
}

export const states: Readonly<Record<string, ComponentState>> = {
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
