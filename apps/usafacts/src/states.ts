// COVER-2 and COMP-3: what a drawn component leaves out, or does without its service (QUIET-3). A component not listed
// here is "drawn" when it has a view, "not yet" when it is still a placeholder, and "excluded" when scope.ts says so.

export interface ComponentState {
  state: "inert" | "simplified";
  /** What it leaves out, and why. */
  note: string;
}

export const states: Readonly<Record<string, ComponentState>> = {
  GeoPickerTitle: { state: "simplified", note: "The location picker is a list that opens in place, with no script; the live site's search in it is left out. The banner's icon is one color: the live site keeps its black lines too." },
  "Chart wrapper": { state: "simplified", note: "The chart's text, the AI explanation and the chat entry are left out (CHART-4); its sources open in place rather than in a dialog." },
  BigNumberGroup: { state: "simplified", note: "Its sources open in place rather than in a dialog." },
};
