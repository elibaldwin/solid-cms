import { FRAGMENT_TYPE } from "@cms/core";
import { Button, EmptyState, Icon, Input, Skeleton } from "@cms/ui";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Inbox, Plus, Search } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createStore } from "solid-js";
import { PageHeader } from "./AppShell";
import { useEnv } from "./env";
import { fieldLabel, typeLabel } from "./labels";
import { PublicationBadge } from "./Status";

const COLUMN_KINDS = ["text", "number", "boolean", "select", "date", "datetime"];
const PAGE_SIZE = 10;

const cell = (value: unknown) => (value === true ? "Yes" : value === false ? "No" : String(value ?? ""));

/** A table of one content type's entries, with search, sorting by column and pagination, all done by the server query. */
export function ContentList(props: { type: string }) {
  const env = useEnv();
  const [query, setQuery] = createStore<{ search: string; field: string; direction: "asc" | "desc"; page: number }>({
    search: "",
    field: "",
    direction: "asc",
    page: 1,
  });
  const fields = () => env.config.types.get(props.type)?.fields ?? {};
  const columns = () =>
    Object.entries(fields())
      .filter(([, field]) => COLUMN_KINDS.includes(field.kind))
      .slice(0, 5)
      .map(([name]) => name);
  const label = () => typeLabel(env.config, props.type);
  // Server function arguments travel as JSON, which has no undefined: optional keys are left out, not set to undefined.
  const result = createMemo(() =>
    env.api.listEntries(props.type, {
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
  // A fragment opens on the canvas, where its blocks are. A new one starts as a form, for its name.
  const entryUrl = (id: string) => (props.type === FRAGMENT_TYPE && id !== "new" ? `${env.basePath}/fragments/${encodeURIComponent(id)}` : `${env.basePath}/content/${props.type}/${encodeURIComponent(id)}`);

  return (
    <div class="cms-page">
      <PageHeader title={label()}>
        <a class="cms-button" data-variant="primary" {...env.router.link(entryUrl("new"))}>
          <Icon icon={Plus} />
          New {label().toLowerCase()}
        </a>
      </PageHeader>
      <div class="cms-list-tools">
        <Input
          type="search"
          aria-label={`Search ${label().toLowerCase()}`}
          placeholder="Search"
          leading={<Icon icon={Search} size="sm" />}
          onInput={(event) => {
            const search = event.currentTarget.value;
            setQuery((draft) => {
              draft.search = search;
              draft.page = 1;
            });
          }}
        />
      </div>
      <div class="cms-table-wrap">
        <Loading
          fallback={
            <div class="cms-table-loading">
              <Skeleton lines={6} />
            </div>
          }
        >
          <table class="cms-table">
            <thead>
              <tr>
                <For each={columns()}>
                  {(name) => (
                    <th scope="col" aria-sort={query.field === name ? (query.direction === "asc" ? "ascending" : "descending") : "none"}>
                      <button type="button" class="cms-table-sort" onClick={() => sortBy(name)}>
                        {fieldLabel(name, fields()[name])}
                        <Show when={query.field === name}>
                          <Icon icon={query.direction === "asc" ? ArrowUp : ArrowDown} size="sm" />
                        </Show>
                      </button>
                    </th>
                  )}
                </For>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              <For
                each={result().rows}
                fallback={
                  <tr>
                    <td colspan={columns().length + 1}>
                      <EmptyState icon={Inbox} title="No entries." description={query.search ? "Nothing matches the search." : `Create the first ${label().toLowerCase()}.`} />
                    </td>
                  </tr>
                }
              >
                {(row) => (
                  <tr>
                    <For each={columns()}>
                      {(name, index) => (
                        <td>
                          <Show when={index() === 0} fallback={cell(row.values[name])}>
                            <a class="cms-table-primary" {...env.router.link(entryUrl(row.id))}>
                              {String(row.values[name] ?? "Untitled")}
                            </a>
                          </Show>
                        </td>
                      )}
                    </For>
                    <td>
                      <PublicationBadge published={row.published} draft={row.draft} />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <div class="cms-pager">
            <span role="status" class="cms-muted">
              {result().total === 0 ? "0" : `${(query.page - 1) * PAGE_SIZE + 1}–${Math.min(query.page * PAGE_SIZE, result().total)}`} of {result().total}
            </span>
            <Button size="sm" icon={ChevronLeft} disabled={query.page === 1} onClick={() => setQuery((draft) => void (draft.page -= 1))}>
              Previous
            </Button>
            <Button size="sm" iconEnd={ChevronRight} disabled={query.page * PAGE_SIZE >= result().total} onClick={() => setQuery((draft) => void (draft.page += 1))}>
              Next
            </Button>
          </div>
        </Loading>
      </div>
    </div>
  );
}
