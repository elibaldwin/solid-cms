import type { PageDoc } from "@cms/core";
import { PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";

/** The site layout around a published page. Rendered on the server only. */
export default function App(props: { page: PageDoc | null }) {
  return (
    <>
      <nav>
        <a href="/">Home</a> <a href="/about">About</a> <a href="/shop">Shop</a> <a href="/tabs">Tabs</a>
      </nav>
      <main>
        <Show when={props.page} fallback={<p>Page not found.</p>}>
          {(page) => <PublishedBlocks config={config} blocks={page().blocks} />}
        </Show>
      </main>
    </>
  );
}
