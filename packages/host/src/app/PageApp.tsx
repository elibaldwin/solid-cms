import type { Block } from "@cms/core";
import type { CmsConfig } from "@cms/core";
import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks, type AnyComponent } from "@cms/solid";
import type { JSX } from "@solidjs/web";
import { Show, type Component } from "solid-js";

/** The layout an app without one of its own gets: its `PageView` around the page's blocks, in `<main>`. */
export function pageApp(config: CmsConfig<AnyComponent>, PageView: Component<{ type: string; fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>>; blocks?: readonly Block[]; children: JSX.Element }>) {
  return function App(props: { result: PageResult<unknown> }) {
    return (
      <main>
        <Show when={props.result.page} fallback={<h1>Not found</h1>}>
          {(page) => (
            <Embeds config={config}>
              <PageView type={page().type} fields={page().fields} queries={page().queries} blocks={page().blocks}>
                <PublishedBlocks config={config} blocks={page().blocks} />
              </PageView>
            </Embeds>
          )}
        </Show>
      </main>
    );
  };
}
