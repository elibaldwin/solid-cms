import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const quiz = component(islands.Quiz, {
  name: "Quiz",
  mode: "interactive",
  group: "Content",
  props: {
    question: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      required: true,
    }),
    options: f.array(f.text(), { required: true }),
    answer: f.text({ required: true }),
    successText: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      label: "Right answer message",
      help: "Shown after a right answer. Leave empty for \"Nice work, that's right!\"",
    }),
    errorText: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      label: "Wrong answer message",
      help: "Shown after a wrong answer, followed by \"The correct value is\" and the answer. Leave empty for \"Oops, better dig into the data.\"",
    }),
    tiktokVideoId: f.text(),
  },
});
