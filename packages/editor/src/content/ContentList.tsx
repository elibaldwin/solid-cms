import { FRAGMENT_TYPE } from "@cms/core";
import { Button, Checkbox, EmptyState, Icon, IconButton, Input, Menu, Skeleton, fullText, useToast, type MenuItem } from "@cms/ui";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3, Inbox, Plus, Search, X } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal, createStore } from "solid-js";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { fieldLabel, typeLabel, typeListLabel } from "../shell/labels";
import { ConfirmDialog } from "./ConfirmDialog";
import { PublicationBadge } from "./Status";

const COLUMN_KINDS = ["text", "number", "boolean", "select", "date", "datetime"];
const PAGE_SIZE = 10;

const cell = (value: unknown) => (value === true ? "Yes" : value === false ? "No" : String(value ?? ""));

/** A cell's value on one line; the whole of it in a tooltip when it doesn't fit. */
function CellText(props: { children: string }) {
  return (
    <span class="cms-truncate" ref={fullText()}>
      {props.children}
    </span>
  );
}

/** A table of one content type's entries, with search, sorting by column and pagination, all done by the server query. */
export function ContentList(props: { type: string }) {
  const env = useEnv();
  const toast = useToast();
  const [query, setQuery] = createStore<{ search: string; field: string; direction: "asc" | "desc"; page: number; version: number }>({
    search: "",
    field: "",
    direction: "asc",
    page: 1,
    version: 0,
  });
  const fields = () => env.config.types.get(props.type)?.fields ?? {};
  const listable = () =>
    Object.entries(fields())
      .filter(([, field]) => COLUMN_KINDS.includes(field.kind))
      .map(([name]) => name);
  // The columns each user chose for each type, kept with their preferences; the first five until they choose.
  const columnsKey = () => `list.columns.${props.type}`;
  const columns = () => {
    const chosen = env.preference(columnsKey());
    const kept = Array.isArray(chosen) ? listable().filter((name) => chosen.includes(name)) : [];
    return kept.length > 0 ? kept : listable().slice(0, 5);
  };
  const toggleColumn = (name: string) => {
    const now = columns();
    const next = now.includes(name) ? now.filter((each) => each !== name) : listable().filter((each) => each === name || now.includes(each));
    if (next.length > 0) env.setPreference(columnsKey(), next);
  };
  const columnMenu = (): MenuItem[] => listable().map((name) => ({ label: fieldLabel(name, fields()[name]), checked: columns().includes(name), onSelect: () => toggleColumn(name) }));
  // Searches a user keeps, by type: the words and the order.
  type Saved = { name: string; search: string; field: string; direction: "asc" | "desc" };
  const savedKey = () => `list.saved.${props.type}`;
  const saved = (): Saved[] => {
    const kept = env.preference(savedKey());
    return Array.isArray(kept) ? (kept as Saved[]) : [];
  };
  const saveSearch = () => {
    const name = query.search.trim();
    if (!name) return;
    env.setPreference(savedKey(), [...saved().filter((each) => each.name !== name), { name, search: query.search, field: query.field, direction: query.direction }]);
    toast?.show({ title: `Search “${name}” saved`, tone: "success" });
  };
  const applySaved = (each: Saved) =>
    setQuery((draft) => {
      draft.search = each.search;
      draft.field = each.field;
      draft.direction = each.direction;
      draft.page = 1;
    });
  const removeSaved = (name: string) => env.setPreference(savedKey(), saved().filter((each) => each.name !== name));
  // Rows chosen for a change to several at once.
  const [selected, setSelected] = createSignal<string[]>([]);
  const toggleRow = (id: string) => setSelected(selected().includes(id) ? selected().filter((each) => each !== id) : [...selected(), id]);
  // A change to several entries at once is asked about first, saying what it does (UNDO-4).
  const [confirming, setConfirming] = createSignal<"publish" | "unpublish" | null>(null);
  const bulk = async (action: "publish" | "unpublish") => {
    setConfirming(null);
    const ids = selected();
    const result = action === "publish" ? await env.api.publishEntries(ids) : await env.api.unpublishEntries(ids);
    if (result.done.length > 0) toast?.show({ title: `${action === "publish" ? "Published" : "Unpublished"} ${result.done.length} ${result.done.length === 1 ? "entry" : "entries"}`, tone: "success" });
    if (result.failed.length > 0) toast?.show({ title: `${result.failed.length} not ${action === "publish" ? "published" : "unpublished"}`, description: result.failed.map((each) => each.message).join(" "), tone: "danger" });
    setSelected(result.failed.map((each) => each.id));
    setQuery((draft) => void (draft.version += 1));
  };
  const label = () => typeLabel(env.config, props.type);
  // The fragments of regions composed from blocks come first, under their regions' names, and apart from the pages of
  // the rest (PREVIEW-3). A component region is no fragment to anyone: it isn't listed at all (REGION-4).
  const allRegions = () => (props.type === FRAGMENT_TYPE ? [...env.config.regions.values()] : []);
  const regions = () => allRegions().filter((region) => !region.component);
  const regionRows = createMemo(() => {
    void query.version;
    return Promise.all(regions().map(async (region) => ({ region, entry: await env.api.loadEntry(region.fragment) })));
  });
  const shownRegions = () => {
    const typed = query.search.trim().toLowerCase();
    return query.page === 1 ? regionRows().filter((row) => !typed || row.region.label.toLowerCase().includes(typed) || String(row.entry?.data.name ?? "").toLowerCase().includes(typed)) : [];
  };
  // Server function arguments travel as JSON, which has no undefined: optional keys are left out, not set to undefined.
  const result = createMemo(() => {
    // Read so that a change to several entries shows at once.
    void query.version;
    return env.api.listEntries(props.type, {
      ...(allRegions().length > 0 ? { exclude: allRegions().map((region) => region.fragment) } : {}),
      ...(query.search ? { search: query.search } : {}),
      ...(query.field ? { sort: { field: query.field, direction: query.direction } } : {}),
      page: query.page,
      pageSize: PAGE_SIZE,
    });
  });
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
      <PageHeader title={typeListLabel(env.config, props.type)}>
        <a class="cms-button" data-variant="primary" {...env.router.link(entryUrl("new"))}>
          <Icon icon={Plus} />
          New {label().toLowerCase()}
        </a>
      </PageHeader>
      <div class="cms-list-tools">
        <Input
          type="search"
          aria-label={`Search ${typeListLabel(env.config, props.type).toLowerCase()}`}
          placeholder="Search"
          leading={<Icon icon={Search} size="sm" />}
          value={query.search}
          onInput={(event) => {
            const search = event.currentTarget.value;
            setQuery((draft) => {
              draft.search = search;
              draft.page = 1;
            });
          }}
        />
        <Button variant="ghost" disabled={!query.search.trim()} onClick={saveSearch}>
          Save search
        </Button>
        <Menu label="Columns" items={columnMenu()} trigger={(trigger) => <Button variant="ghost" icon={Columns3} {...trigger}>Columns</Button>} />
      </div>
      <Show when={saved().length > 0}>
        <nav class="cms-saved-searches" aria-label="Saved searches">
          <For each={saved()}>
            {(each) => (
              <span class="cms-saved-search">
                <Button size="sm" variant="secondary" aria-pressed={query.search === each.search ? "true" : "false"} onClick={() => applySaved(each)}>
                  {each.name}
                </Button>
                <IconButton size="sm" icon={X} label={`Remove saved search “${each.name}”`} onClick={() => removeSaved(each.name)} />
              </span>
            )}
          </For>
        </nav>
      </Show>
      <Show when={selected().length > 0}>
        <div class="cms-bulk" role="toolbar" aria-label="Selected entries">
          <span>{selected().length} selected</span>
          <Button size="sm" variant="primary" onClick={() => setConfirming("publish")}>
            Publish…
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setConfirming("unpublish")}>
            Unpublish…
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
            Clear selection
          </Button>
        </div>
      </Show>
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
                <th scope="col" class="cms-table-select">
                  <Checkbox
                    aria-label="Select every entry on this page"
                    checked={result().rows.length > 0 && result().rows.every((row) => selected().includes(row.id))}
                    onChange={(event) => setSelected(event.currentTarget.checked ? [...new Set([...selected(), ...result().rows.map((row) => row.id)])] : selected().filter((id) => !result().rows.some((row) => row.id === id)))}
                  />
                </th>
                <For each={columns()}>
                  {(name, index) => (
                    <th scope="col" class={index() === 0 && columns().length > 2 ? "cms-table-wide" : undefined} aria-sort={query.field === name ? (query.direction === "asc" ? "ascending" : "descending") : "none"}>
                      <button type="button" class="cms-table-sort" onClick={() => sortBy(name)}>
                        <span class="cms-truncate" ref={fullText()}>
                          {fieldLabel(name, fields()[name])}
                        </span>
                        <Show when={query.field === name}>
                          <Icon icon={query.direction === "asc" ? ArrowUp : ArrowDown} size="sm" />
                        </Show>
                      </button>
                    </th>
                  )}
                </For>
                <th scope="col" class="cms-table-status">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              <For each={shownRegions()}>
                {(row) => (
                  <tr data-region={row.region.name}>
                    <td class="cms-table-select" />
                    <For each={columns()}>
                      {(name, index) => (
                        <td>
                          <Show when={index() === 0} fallback={<CellText>{cell(row.entry?.data[name])}</CellText>}>
                            {/* Its own address leads to it in place, inside a page. */}
                            <a class="cms-table-primary cms-truncate" ref={fullText()} {...env.router.link(`${env.basePath}/fragments/${encodeURIComponent(row.region.fragment)}`)}>
                              {`${row.region.label} · every page`}
                            </a>
                          </Show>
                        </td>
                      )}
                    </For>
                    <td>
                      <PublicationBadge published={row.entry?.published ?? false} draft={row.entry?.draft ?? false} />
                    </td>
                  </tr>
                )}
              </For>
              <For
                each={result().rows}
                fallback={
                  <Show when={shownRegions().length === 0}>
                    <tr>
                      <td colspan={columns().length + 2}>
                        <EmptyState icon={Inbox} title="No entries." description={query.search ? "Nothing matches the search." : `Create the first ${label().toLowerCase()}.`} />
                      </td>
                    </tr>
                  </Show>
                }
              >
                {(row) => (
                  <tr>
                    <td class="cms-table-select">
                      <Checkbox aria-label={`Select ${String(row.values[columns()[0] ?? ""] ?? row.id)}`} checked={selected().includes(row.id)} onChange={() => toggleRow(row.id)} />
                    </td>
                    <For each={columns()}>
                      {(name, index) => (
                        <td>
                          <Show when={index() === 0} fallback={<CellText>{cell(row.values[name])}</CellText>}>
                            <a class="cms-table-primary cms-truncate" ref={fullText()} {...env.router.link(entryUrl(row.id))}>
                              {String(row.values[name] ?? "Untitled")}
                            </a>
                          </Show>
                        </td>
                      )}
                    </For>
                    <td>
                      <PublicationBadge published={row.published} draft={row.draft} scheduled={row.scheduled} />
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
      <ConfirmDialog
        open={confirming() !== null}
        title={`${confirming() === "publish" ? "Publish" : "Unpublish"} ${selected().length} ${selected().length === 1 ? "entry" : "entries"}?`}
        confirm={confirming() === "publish" ? "Publish" : "Unpublish"}
        danger={confirming() === "unpublish"}
        onConfirm={() => void bulk(confirming()!)}
        onClose={() => setConfirming(null)}
      >
        <p>
          {confirming() === "publish"
            ? "The current draft of each entry goes live right away. Earlier versions stay in each entry's history."
            : "Visitors will stop seeing these right away. They aren't deleted. They stay here as drafts, and their history is retained."}
        </p>
      </ConfirmDialog>
    </div>
  );
}
