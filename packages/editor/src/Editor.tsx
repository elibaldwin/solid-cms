import type { CmsConfig } from "@cms/core";
import { render } from "@solidjs/web";
import { Show, createMemo, onSettled } from "solid-js";
import type { EditorApi } from "./api";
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

export function Editor(props: EditorOptions) {
  const router = createRouter();
  onSettled(() => router.dispose);
  const pageId = createMemo(() => {
    const match = /\/pages\/([^/]+)$/.exec(router.path());
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  });
  return (
    <div class="cms-editor">
      <style>{styles}</style>
      <Show when={pageId()} keyed fallback={<PageList api={props.api} router={router} basePath={props.basePath} />}>
        {(id) => <PageEditor id={id} config={props.config} api={props.api} router={router} basePath={props.basePath} previewUrl={props.previewUrl} />}
      </Show>
    </div>
  );
}

/** Mounts the editor into the host app. Returns a function that unmounts it. */
export function mountEditor(root: HTMLElement, options: EditorOptions): () => void {
  return render(() => <Editor {...options} />, root);
}
