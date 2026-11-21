import type { Block } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";
import PageView from "./PageView";

export interface SiteGlobals {
  settings: { siteName: string } | null;
}

/** The published blocks of a layout region (LAYOUT-3), read with the page. */
export const layoutBlocks = (result: PageResult<SiteGlobals>, which: "header" | "footer"): Block[] => result.regions[which] ?? [];

/** The store's layout around a published page. Rendered on the server only. */
export default function App(props: { result: PageResult<SiteGlobals> }) {
  return (
    <>
      <a class="fern-skip" href="#content">
        Skip to content
      </a>
      <header class="fern-header">
        <PublishedBlocks config={config} blocks={layoutBlocks(props.result, "header")} name="header" />
      </header>
      <main id="content" class="fern-main">
        <Show
          when={props.result.page}
          fallback={
            <section class="fern-page-head">
              <h1>That page isn't here</h1>
              <p>
                It may have been moved or sold out for good. <a href="/">Back to the shop</a>.
              </p>
            </section>
          }
        >
          {(page) => (
            <Embeds config={config}>
              <PageView type={page().type} fields={page().fields}>
                <PublishedBlocks config={config} blocks={page().blocks} />
              </PageView>
            </Embeds>
          )}
        </Show>
      </main>
      <footer class="fern-footer">
        <PublishedBlocks config={config} blocks={layoutBlocks(props.result, "footer")} name="footer" />
      </footer>
    </>
  );
}
