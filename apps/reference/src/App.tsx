import type { MenuItem } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";
import SiteMenu from "./components/SiteMenu";
import PageView from "./PageView";

export interface SiteGlobals {
  settings: { siteName: string; tagline?: string | null; footerText?: string | null; footer?: { id: string; name: string } } | null;
  /** The header's menu, its links resolved to where each page is now. */
  nav?: { items?: MenuItem[] };
}

/** The blocks of the site-wide footer fragment, if the settings point at one. */
export const footerBlocks = (result: PageResult<SiteGlobals>) => result.fragments[result.globals.settings?.footer?.id ?? ""] ?? [];

/** The site layout around a published page. Rendered on the server only. */
export default function App(props: { result: PageResult<SiteGlobals> }) {
  return (
    <>
      <header>
        <a href="/">{props.result.globals.settings?.siteName}</a>
        {/* The header's links are a menu an editor keeps, read with the page. */}
        <SiteMenu menu={{ name: "Main", items: props.result.globals.nav?.items ?? [] }} />
      </header>
      <main>
        <Show when={props.result.page} fallback={<p>Page not found.</p>}>
          {(page) => (
            // A page type may show rich text from its own fields, and the blocks embedded in it are the config's too.
            <Embeds config={config}>
              <PageView type={page().type} fields={page().fields} queries={page().queries}>
                <PublishedBlocks config={config} blocks={page().blocks} />
              </PageView>
            </Embeds>
          )}
        </Show>
      </main>
      <footer>
        {props.result.globals.settings?.footerText}
        {/* The rest of the footer is a fragment an editor keeps. It was read with the page, and renders like the page's own blocks. */}
        <PublishedBlocks config={config} blocks={footerBlocks(props.result)} name="footer" />
      </footer>
    </>
  );
}
