import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { richText } from "../../../schema/fields";

/** The starter's rich text, with Builder's notes on words in it (annotations). */
export const richTextBlock = component(deferred(() => import("./RichTextBlock")), {
  name: "RichText",
  mode: "static",
  group: "Content",
  props: {
    body: f.richText({ required: true, ...richText }),
    annotations: f.array(
      f.object({
        target: f.text({ label: "Words to explain", help: "The first place these words appear in the text is marked." }),
        content: f.richText({ label: "Note", ...richText }),
      }),
      { label: "Notes on words" },
    ),
  },
});
