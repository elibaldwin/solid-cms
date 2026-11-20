import type { Block } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";
import PageView from "./PageView";

export interface SiteGlobals {
  /** The header and footer are fragments; their blocks come back with the page, in `fragments`. */
  settings: { siteName: string; header?: { id: string; name: string }; footer?: { id: string; name: string } } | null;
}

/** The blocks of the header and footer fragments the settings point at. */
export const layoutBlocks = (result: PageResult<SiteGlobals>, which: "header" | "footer"): Block[] => result.fragments[result.globals.settings?.[which]?.id ?? ""] ?? [];

/** The restaurants' layout around a published page. Rendered on the server only. */
export default function App(props: { result: PageResult<SiteGlobals> }) {
  return (
    <>
      <a class="salt-skip" href="#content">
        Skip to content
      </a>
      <header class="salt-header">
        <PublishedBlocks config={config} blocks={layoutBlocks(props.result, "header")} name="header" />
      </header>
      <main id="content" class="salt-main">
        <Show
          when={props.result.page}
          fallback={
            <section class="salt-page-head">
              <h1>That page isn't here</h1>
              <p>
                It may have moved, or the menu changed. <a href="/">Back to the start</a>.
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
      <footer class="salt-footer">
        <PublishedBlocks config={config} blocks={layoutBlocks(props.result, "footer")} name="footer" />
      </footer>
    </>
  );
}
