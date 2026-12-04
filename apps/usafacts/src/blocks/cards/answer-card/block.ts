import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const answerCard = component(islands["Answer Card"], {
  name: "Answer Card",
  mode: "interactive",
  group: "Custom components",
  props: {
    // Names the card its picker may draw candidates as; the picker shows its table for now (CHOOSE-3).
    answerPage: f.ref("answer-page", { select: { title: true, path: true, answerCard: true, question: {} }, preview: { component: "Answer Card", prop: "answerPage" } }),
    openInSameWindow: f.boolean({ default: false }),
    backgroundColor: f.select(["white", "grey"], { default: "grey" }),
    size: f.select(["small", "large", "aside"], { label: "Variant", default: "large" }),
  },
});
