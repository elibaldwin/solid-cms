import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const animatedHeadlineRotation = component(islands.AnimatedHeadlineRotation, {
  name: "AnimatedHeadlineRotation",
  label: "Homepage animated headline rotation",
  mode: "interactive",
  group: "Layout",
  props: {
    groups: f.array(
      f.object({
        headlines: f.array(
          f.object({
            line1Prefix: f.text({ label: "Line 1 — prefix" }),
            line1Highlight: f.text({ label: "Line 1 — highlighted text", required: true }),
            line1Suffix: f.text({ label: "Line 1 — suffix" }),
            line2Prefix: f.text({ label: "Line 2 — prefix" }),
            line2Highlight: f.text({ label: "Line 2 — highlighted text", required: true }),
            line2Suffix: f.text({ label: "Line 2 — suffix" }),
            highlightColor: f.select(["none", "blue", "green", "yellow", "lavender", "olive"], { label: "Highlight color", required: true }),
            ctaUrl: f.text({ address: true, label: "Explore data URL", required: true }),
          }),
          { label: "Headlines" },
        ),
      }),
      {
        label: "Headline Groups",
        help: "Each group contains exactly 3 topic headlines. Groups rotate in random order; the brand slot is inserted automatically after each group.",
      },
    ),
  },
});
