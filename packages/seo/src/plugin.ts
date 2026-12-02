import { f } from "@cms/core";
import type { EditorPlugin } from "@cms/editor";
import { lazy } from "solid-js";

/** The heading the plugin's fields are shown under. */
export const SEO_GROUP = "Search engines";

/**
 * Adds what search engines and link previews read to every page type: a title and a description for the result,
 * the page's canonical address, a switch that keeps it out of search, the image a shared link shows, and structured
 * data as JSON-LD items. With a panel that shows the search
 * result as it will look, and an action beside the SEO title that fills it in from the page's own.
 */
export const seo = (): EditorPlugin => ({
  name: "seo",
  extendType: (_def, { page }) =>
    page
      ? {
          seoTitle: f.text({ label: "SEO title", group: SEO_GROUP, help: "Shown as the page title in search results. Defaults to the page's title." }),
          seoDescription: f.text({ label: "SEO description", group: SEO_GROUP, help: "One or two sentences for the search result." }),
          seoCanonical: f.text({ label: "Canonical address", group: SEO_GROUP }),
          seoNoindex: f.boolean({ label: "Hide from search engines", group: SEO_GROUP, default: false, help: "Removes the page from the sitemap and asks search engines not to list it." }),
          seoImage: f.image({ label: "Share image", group: SEO_GROUP, help: "Shown when the page is shared on social media or in a message." }),
          seoJsonLd: f.array(f.json(), { label: "Structured data", group: SEO_GROUP, help: "JSON-LD items for search engines, one object each." }),
        }
      : undefined,
  editor: {
    panels: [{ id: "seo-preview", title: "Search preview", component: lazy(() => import("./SeoPanel")) }],
    actions: [
      {
        id: "seo-title",
        label: "Use title for SEO",
        field: "seoTitle",
        description: "Copies the page's title into the SEO title.",
        value: (editor) => editor.fields.title,
      },
    ],
  },
});
