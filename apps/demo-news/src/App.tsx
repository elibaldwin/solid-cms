import type { Block, MenuItem } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";
import PageView from "./PageView";

export interface SiteGlobals {
  settings: { siteName: string } | null;
  sections?: { items?: MenuItem[] };
}

/** The published blocks of a layout region (LAYOUT-3), read with the page. */
export const layoutBlocks = (result: PageResult<SiteGlobals>, which: "header" | "footer"): Block[] => result.regions[which] ?? [];

/** The site's layout around a published page. Rendered on the server only. */
export default function App(props: { result: PageResult<SiteGlobals> }) {
  return (
    <>
      <a class="ledger-skip" href="#content">
        Skip to the stories
      </a>
      <header class="ledger-header">
        <PublishedBlocks config={config} blocks={layoutBlocks(props.result, "header")} name="header" />
      </header>
      <main id="content" class="ledger-main">
        <Show when={props.result.page} fallback={<NotFound />}>
          {(page) => (
            <Embeds config={config}>
              <PageView type={page().type} fields={page().fields}>
                <PublishedBlocks config={config} blocks={page().blocks} />
              </PageView>
            </Embeds>
          )}
        </Show>
      </main>
      <footer class="ledger-footer">
        <PublishedBlocks config={config} blocks={layoutBlocks(props.result, "footer")} name="footer" />
      </footer>
    </>
  );
}

function NotFound() {
  return (
    <header class="ledger-page-head">
      <h1>We couldn't find that page</h1>
      <p class="ledger-lead-dek">
        It may have moved. Try <a href="/search">searching the Ledger</a> or go to <a href="/">the front page</a>.
      </p>
    </header>
  );
}
