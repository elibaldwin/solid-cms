import { For, Loading, createMemo } from "solid-js";
import type { EditorApi } from "./api";
import type { Router } from "./router";

export function PageList(props: { api: EditorApi; router: Router; basePath: string }) {
  const pages = createMemo(() => props.api.listPages());
  return (
    <div class="cms-list">
      <h1>Pages</h1>
      <Loading fallback={<p>Loading…</p>}>
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Path</th>
              <th>Type</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <For each={pages()}>
              {(page) => (
                <tr>
                  <td>
                    <a {...props.router.link(`${props.basePath}/pages/${encodeURIComponent(page.id)}`)}>{page.title}</a>
                  </td>
                  <td>{page.path}</td>
                  <td>{page.type}</td>
                  <td>{page.published ? (page.draft ? "Published, with draft changes" : "Published") : "Draft"}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </Loading>
    </div>
  );
}
