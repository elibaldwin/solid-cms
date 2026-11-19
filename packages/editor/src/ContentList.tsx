import type { CmsConfig } from "@cms/core";
import { For, Loading, Show, createMemo, createStore } from "solid-js";
import type { EditorApi } from "./api";
import type { Router } from "./router";

const COLUMN_KINDS = ["text", "number", "boolean", "select", "date", "datetime"];
const PAGE_SIZE = 10;

/** A table of one content type's entries, with search, sorting by column and pagination, all done by the server query. */
export function ContentList(props: { config: CmsConfig; api: EditorApi; router: Router; basePath: string; type: string }) {
  const [query, setQuery] = createStore<{ search: string; field: string; direction: "asc" | "desc"; page: number }>({
    search: "",
    field: "",
    direction: "asc",
    page: 1,
  });
  const columns = () =>
    Object.entries(props.config.types.get(props.type)?.fields ?? {})
      .filter(([, field]) => COLUMN_KINDS.includes(field.kind))
      .slice(0, 5)
      .map(([name]) => name);
  // Server function arguments travel as JSON, which has no undefined: optional keys are left out, not set to undefined.
  const result = createMemo(() =>
    props.api.listEntries(props.type, {
      ...(query.search ? { search: query.search } : {}),
      ...(query.field ? { sort: { field: query.field, direction: query.direction } } : {}),
      page: query.page,
      pageSize: PAGE_SIZE,
    }),
  );
  const sortBy = (field: string) =>
    setQuery((draft) => {
      draft.direction = draft.field === field && draft.direction === "asc" ? "desc" : "asc";
      draft.field = field;
      draft.page = 1;
    });
  const entryUrl = (id: string) => `${props.basePath}/content/${props.type}/${encodeURIComponent(id)}`;

  return (
    <div class="cms-list">
      <h1>{props.type}</h1>
      <div class="cms-list-tools">
        <input
          type="search"
          aria-label={`Search ${props.type}`}
          placeholder="Search"
          onInput={(event) => {
            const search = event.currentTarget.value;
            setQuery((draft) => {
              draft.search = search;
              draft.page = 1;
            });
          }}
        />
        <a class="cms-button" {...props.router.link(entryUrl("new"))}>
          New {props.type}
        </a>
      </div>
      <Loading fallback={<p>Loading…</p>}>
        <table>
          <thead>
            <tr>
              <For each={columns()}>
                {(name) => (
                  <th aria-sort={query.field === name ? (query.direction === "asc" ? "ascending" : "descending") : "none"}>
                    <button type="button" onClick={() => sortBy(name)}>
                      {name}
                    </button>
                  </th>
                )}
              </For>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <For each={result().rows} fallback={<tr><td>No entries.</td></tr>}>
              {(row) => (
                <tr>
                  <For each={columns()}>
                    {(name, index) => (
                      <td>
                        <Show when={index() === 0} fallback={String(row.values[name] ?? "")}>
                          <a {...props.router.link(entryUrl(row.id))}>{String(row.values[name] ?? row.id)}</a>
                        </Show>
                      </td>
                    )}
                  </For>
                  <td>{row.published ? (row.draft ? "Published, with draft changes" : "Published") : "Draft"}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
        <div class="cms-pager">
          <button type="button" disabled={query.page === 1} onClick={() => setQuery((draft) => void (draft.page -= 1))}>
            Previous
          </button>
          <span role="status">
            {result().total === 0 ? "0" : `${(query.page - 1) * PAGE_SIZE + 1}–${Math.min(query.page * PAGE_SIZE, result().total)}`} of {result().total}
          </span>
          <button type="button" disabled={query.page * PAGE_SIZE >= result().total} onClick={() => setQuery((draft) => void (draft.page += 1))}>
            Next
          </button>
        </div>
      </Loading>
    </div>
  );
}
