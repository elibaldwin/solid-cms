import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const datawrapper = component(islands.Datawrapper, {
  name: "Datawrapper",
  mode: "interactive",
  group: "Charts",
  props: {
    embedScript: f.text({
      label: "Embed code",
      help: "Paste the chart's embed code from Datawrapper. The page reads the chart's address from it, and never runs it.",
    }),
    hideHeaderFooter: f.boolean({ label: "Hide the chart's title and notes", default: false }),
    hideLogo: f.boolean({ label: "Hide the Datawrapper logo", default: false }),
  },
});
