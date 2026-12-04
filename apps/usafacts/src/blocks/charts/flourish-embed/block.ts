import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const flourishEmbed = component(islands["Flourish Embed"], {
  name: "Flourish Embed",
  mode: "interactive",
  group: "Charts",
  props: {
    flourishId: f.text({ label: "Flourish ID", help: "The number in the visualisation's or story's address on Flourish." }),
    flourishType: f.select(["story", "visualisation"], { label: "Kind", default: "visualisation" }),
  },
});
