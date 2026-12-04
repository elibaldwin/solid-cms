import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { islands } from "../../../islands";

export const archive = component(islands.Archive, {
  name: "Archive",
  mode: "interactive",
  group: "Content",
  props: {
    title: f.text({ required: true }),
    showArrow: f.boolean({
      help: "An arrow beside the title that folds the cards away and opens them. Without it, the cards always show.",
      default: false,
    }),
    showLine: f.boolean({ label: "Line above", default: false }),
    defaultState: f.select(["expanded", "collapsed"], { label: "Starts", help: "collapsed or expanded, when the title has its arrow.", default: "collapsed" }),
    cards: f.array(
      f.object({
        headline: f.text({ required: true }),
        items: f.array(f.object({ title: f.text({ required: true }), url: f.text(), date: f.datetime() }), {
          required: true,
        }),
      }),
    ),
  },
  // The cards are static HTML the island is given, and its data holds none (ISLAND-5).
  statics: { draw: deferred(() => import("./ArchiveCards")), props: ["cards"] },
});
