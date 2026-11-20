import type { Block, MenuItem } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";
import PageView from "./PageView";

export interface SiteGlobals {
  /** The header and footer are fragments; their blocks come back with the page, in `fragments`. */
  settings: { siteName: string; header?: { id: string; name: string }; footer?: { id: string; name: string } } | null;
  sections?: { items?: MenuItem[] };
}

/** The blocks of the header and footer fragments the settings point at. */
export const layoutBlocks = (result: PageResult<SiteGlobals>, which: "header" | "footer"): Block[] => result.fragments[result.globals.settings?.[which]?.id ?? ""] ?? [];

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
