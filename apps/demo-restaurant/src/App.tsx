import type { Block } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Page, Region } from "@cms/solid";

export interface SiteGlobals {
  settings: { siteName: string } | null;
}

/** The published blocks of a layout region (LAYOUT-3), read with the page. */
export const layoutBlocks = (result: Pick<PageResult<unknown>, "regions">, which: "header" | "footer"): Block[] => result.regions[which] ?? [];

/** The restaurants' layout: around a published page, and around the page in the editor's preview (PREVIEW-1). */
export default function App() {
  return (
    <>
      <a class="salt-skip" href="#content">
        Skip to content
      </a>
      <header class="salt-header">
        <Region name="header" />
      </header>
      <main id="content" class="salt-main">
        <Page
          fallback={
            <section class="salt-page-head">
              <h1>That page isn't here</h1>
              <p>
                It may have moved, or the menu changed. <a href="/">Back to the start</a>.
              </p>
            </section>
          }
        />
      </main>
      <footer class="salt-footer">
        <Region name="footer" />
      </footer>
    </>
  );
}
