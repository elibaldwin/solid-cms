import { f } from "@cms/core";
import type { EditorPlugin } from "@cms/editor";
import { lazy } from "solid-js";

/** Adds search-result fields to every page type, a panel that previews the snippet, and a shortcut to fill the title in. */
export const seoPlugin = (): EditorPlugin => ({
  name: "seo",
  extendType: (_def, { page }) =>
    page
      ? {
          seoTitle: f.text({ label: "SEO title", help: "Shown as the page title in search results. Defaults to the page's title." }),
          seoDescription: f.text({ label: "SEO description", help: "One or two sentences for the search result." }),
        }
      : undefined,
  editor: {
    panels: [{ id: "seo-preview", title: "Search preview", component: lazy(() => import("./SeoPanel")) }],
    actions: [
      {
        id: "seo-title",
        label: "Use title for SEO",
        run: (editor) => editor.dispatch({ type: "setField", path: ["seoTitle"], value: editor.fields.title }),
      },
    ],
  },
});
