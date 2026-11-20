import type { EditorPlugin } from "@cms/editor";
import { lazy } from "solid-js";

/**
 * The commerce platform in the editor: fields that hold one of its products (`f.external("commerce")`) get a search
 * of the platform's catalog instead of a text box. The server side is the "commerce" source in src/server/commerce.ts.
 */
export const commercePlugin = (): EditorPlugin => ({
  name: "commerce",
  editor: {
    inputs: [
      {
        match: (field) => field.kind === "external" && (field as unknown as { source: string }).source === "commerce",
        component: lazy(() => import("./ExternalProductInput")),
      },
    ],
  },
});
