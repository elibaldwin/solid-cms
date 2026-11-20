import type { EditorPlugin } from "@cms/editor";
import { lazy } from "solid-js";

/** A panel that says how long the page takes to read, and an action that names the page after its first heading. */
export const readingTime = (): EditorPlugin => ({
  name: "reading-time",
  editor: {
    // Behind `lazy`: the config is loaded by the server and the CLI too, which never draw the panel.
    panels: [{ id: "reading-time", title: "Reading time", component: lazy(() => import("./ReadingTimePanel")) }],
    actions: [
      {
        id: "title-from-heading",
        label: "Title from heading",
        run: (editor) => {
          const heading = editor.blocks.find((block) => block.type === "Heading");
          if (heading) editor.dispatch({ type: "setField", path: ["title"], value: heading.props.text });
        },
      },
    ],
  },
});
