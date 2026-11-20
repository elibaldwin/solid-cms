import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";
import PageView from "./PageView";

/** The layout around a published page. Rendered on the server only. */
export default function App(props: { result: PageResult<{}> }) {
  return (
    <main>
      <Show when={props.result.page} fallback={<h1>Not found</h1>}>
        {(page) => (
          <Embeds config={config}>
            <PageView type={page().type} fields={page().fields}>
              <PublishedBlocks config={config} blocks={page().blocks} />
            </PageView>
          </Embeds>
        )}
      </Show>
    </main>
  );
}
