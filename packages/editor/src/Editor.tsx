import type { CmsConfig } from "@cms/core";
import { render } from "@solidjs/web";
import { For, Match, Show, Switch, createMemo, onSettled } from "solid-js";
import type { EditorApi } from "./api";
import { ContentList } from "./ContentList";
import { EntryForm } from "./EntryForm";
import { PageEditor } from "./PageEditor";
import { PageList } from "./PageList";
import { createRouter } from "./router";
import { styles } from "./styles";

export interface EditorOptions {
  config: CmsConfig;
  api: EditorApi;
  /** Where the editor is mounted in the host app, e.g. "/admin". */
  basePath: string;
  /** The host route that serves the preview document. */
  previewUrl: string;
}

type Route = { view: "pages" } | { view: "page"; id: string } | { view: "list"; type: string } | { view: "entry"; type: string; id: string | null };

function parse(path: string): Route {
  const page = /^\/pages\/([^/]+)$/.exec(path);
  if (page) return { view: "page", id: decodeURIComponent(page[1]!) };
  const entry = /^\/content\/([^/]+)\/([^/]+)$/.exec(path);
  if (entry) return { view: "entry", type: entry[1]!, id: entry[2] === "new" ? null : decodeURIComponent(entry[2]!) };
  const list = /^\/content\/([^/]+)$/.exec(path);
  return list ? { view: "list", type: list[1]! } : { view: "pages" };
}

export function Editor(props: EditorOptions) {
  const router = createRouter();
  onSettled(() => router.dispose);
  const route = createMemo(() => parse(router.path().slice(props.basePath.length)));
  // A string that changes whenever the view has to be built afresh.
  const key = () => JSON.stringify(route());
  const structured = () => [...props.config.types.keys()].filter((name) => !props.config.pages.has(name));
  const view = <T extends Route["view"]>(name: T) => {
    const current = route();
    return current.view === name ? (current as Extract<Route, { view: T }>) : undefined;
  };

  return (
    <div class="cms-editor">
      <style>{styles}</style>
      <Show when={key()} keyed>
        {(_key) => (
          <Show when={view("page")} fallback={
            <div class="cms-shell">
              <nav class="cms-nav" aria-label="Content">
                <a {...router.link(props.basePath)}>Pages</a>
                <For each={structured()}>{(name) => <a {...router.link(`${props.basePath}/content/${name}`)}>{name}</a>}</For>
              </nav>
              <Switch fallback={<PageList api={props.api} router={router} basePath={props.basePath} />}>
                <Match when={view("list")}>{(list) => <ContentList config={props.config} api={props.api} router={router} basePath={props.basePath} type={list().type} />}</Match>
                <Match when={view("entry")}>
                  {(entry) => <EntryForm config={props.config} api={props.api} router={router} basePath={props.basePath} type={entry().type} id={entry().id} />}
                </Match>
              </Switch>
            </div>
          }>
            {(page) => <PageEditor id={page().id} config={props.config} api={props.api} router={router} basePath={props.basePath} previewUrl={props.previewUrl} />}
          </Show>
        )}
      </Show>
    </div>
  );
}

/** Mounts the editor into the host app. Returns a function that unmounts it. */
export function mountEditor(root: HTMLElement, options: EditorOptions): () => void {
  return render(() => <Editor {...options} />, root);
}
