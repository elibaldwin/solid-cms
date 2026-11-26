import type { EditorPlugin } from "@cms/editor";
import { lazy } from "solid-js";

/** ICON-5: a field marked `input: "icon"` is chosen from the site's icon set, by name and picture. */
export const iconInput = (): EditorPlugin => ({
  name: "icon-input",
  editor: {
    inputs: [{ match: (field) => field.kind === "text" && (field.options as { input?: string }).input === "icon", component: lazy(() => import("./IconInput")) }],
  },
});
