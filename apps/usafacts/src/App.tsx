import type { Block } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Page, Region } from "@cms/solid";

/** The published blocks of a layout region, read with the page (LAYOUT-3). */
export const layoutBlocks = (result: Pick<PageResult<unknown>, "regions">, which: "header" | "footer"): Block[] => result.regions[which] ?? [];

/** The site's layout (SHELL-1): the header and footer regions around the page, published and in the editor's preview. */
export default function App() {
  return (
    <>
      <a class="uf-skip" href="#content">
        Skip to content
      </a>
      <Region name="header" />
      <main id="content" class="uf-main">
        <Page fallback={<NotFound />} />
      </main>
      <Region name="footer" />
    </>
  );
}

function NotFound() {
  return (
    <section class="uf-not-found">
      <h1>We couldn't find that page</h1>
      <p>
        It may have moved. Go to <a href="/">the home page</a>.
      </p>
    </section>
  );
}
