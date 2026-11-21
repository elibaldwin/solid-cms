import type { Block, MenuItem } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Page, Region } from "@cms/solid";

export interface SiteGlobals {
  settings: { siteName: string } | null;
  sections?: { items?: MenuItem[] };
}

/** The published blocks of a layout region (LAYOUT-3), read with the page. */
export const layoutBlocks = (result: Pick<PageResult<unknown>, "regions">, which: "header" | "footer"): Block[] => result.regions[which] ?? [];

/** The site's layout: around a published page, and around the page in the editor's preview (PREVIEW-1). */
export default function App() {
  return (
    <>
      <a class="ledger-skip" href="#content">
        Skip to the stories
      </a>
      <header class="ledger-header">
        <Region name="header" />
      </header>
      <main id="content" class="ledger-main">
        <Page fallback={<NotFound />} />
      </main>
      <footer class="ledger-footer">
        <Region name="footer" />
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
