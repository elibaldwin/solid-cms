import type { EditorPlugin } from "@cms/editor";
import { lazy } from "solid-js";

/** Replaces the default select for color tokens with a row of swatches. */
export const swatchInput = (): EditorPlugin => ({
  name: "swatch-input",
  editor: {
    inputs: [
      {
        match: (field) => field.kind === "token" && (field as unknown as { group: string }).group === "color",
        component: lazy(() => import("./SwatchInput")),
      },
    ],
  },
});
