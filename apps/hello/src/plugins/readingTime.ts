import type { EditorPlugin } from "@cms/editor";
import { lazy } from "solid-js";

/** A panel that says how long the page takes to read, and an action beside the title that names the page after its first heading. */
export const readingTime = (): EditorPlugin => ({
  name: "reading-time",
  editor: {
    // Behind `lazy`: the config is loaded by the server and the CLI too, which never draw the panel.
    panels: [{ id: "reading-time", title: "Reading time", component: lazy(() => import("./ReadingTimePanel")) }],
    actions: [
      {
        id: "title-from-heading",
        label: "Title from heading",
        field: "title",
        description: "Copies the first heading's text into the title.",
        value: (editor) => editor.blocks.find((block) => block.type === "Heading")?.props.text,
      },
    ],
  },
});
