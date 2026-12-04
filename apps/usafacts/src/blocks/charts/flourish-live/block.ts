import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const flourishLive = component(islands.FlourishLive, {
  name: "FlourishLive",
  label: "Flourish Live",
  mode: "interactive",
  group: "Charts",
  props: {
    json: f.json({ label: "Chart (JSON)", help: "The chart's template, data and settings, as Flourish's Live API takes them." }),
    remoteJsonUrl: f.external("flourish", {
      label: "Chart data address",
      help: "The address of the chart's JSON on the USAFacts static host, for a chart whose JSON isn't above. The page reads it when it is shown.",
    }),
    skeletonHeight: f.object(
      {
        mobile: f.text({ label: "Phone", default: "400px" }),
        tablet: f.text({ label: "Tablet", default: "400px" }),
        desktop: f.text({ label: "Desktop", default: "575px" }),
      },
      { label: "Height while loading", help: "The space kept for the chart until it has drawn, at each screen size: 400px, 32rem, or a number of pixels." },
    ),
    lazyLoad: f.boolean({
      label: "Wait until it scrolls into view",
      help: "Not used here: every chart starts with the page, as on the live site.",
      default: false,
    }),
  },
});
