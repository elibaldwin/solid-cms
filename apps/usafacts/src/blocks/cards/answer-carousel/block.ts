import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const answerCarousel = component(islands.AnswerCarousel, {
  name: "AnswerCarousel",
  mode: "interactive",
  group: "Layout",
  props: {
    heading: f.text({ default: "Fast facts:" }),
    answerPages: f.array(
      f.object({
        answerPage: f.ref("answer-page", { select: { title: true, path: true, answerCard: true } }),
        customTitle: f.text(),
        ctaCopy: f.text({ label: "Call to action", default: "See the data" }),
      }),
    ),
  },
});
