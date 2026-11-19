import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";
import PageView from "./PageView";
import type { SiteGlobals } from "./server/pages";

/** The site layout around a published page. Rendered on the server only. */
export default function App(props: { result: PageResult<SiteGlobals> }) {
  return (
    <>
      <header>
        <a href="/">{props.result.globals.settings?.siteName}</a>
        <nav>
          <a href="/about">About</a> <a href="/shop">Shop</a> <a href="/tabs">Tabs</a> <a href="/blog/hello">Blog</a>
        </nav>
      </header>
      <main>
        <Show when={props.result.page} fallback={<p>Page not found.</p>}>
          {(page) => (
            // A page type may show rich text from its own fields, and the blocks embedded in it are the config's too.
            <Embeds config={config}>
              <PageView type={page().type} fields={page().fields}>
                <PublishedBlocks config={config} blocks={page().blocks} />
              </PageView>
            </Embeds>
          )}
        </Show>
      </main>
      <footer>{props.result.globals.settings?.footerText}</footer>
    </>
  );
}
