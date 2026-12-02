import { ASSET_TYPE, FRAGMENT_TYPE, PAGE_TYPE_COLUMN, PUBLISHED_COLUMN, STATUS_COLUMN, UPDATED_COLUMN, canSort, hasEveryWord, isFilterGroup, isRef, labelField, searchWords, listColumns, type AnyField, type Filter, type FilterCondition } from "@cms/core";
import { Button, Callout, DataTable, EmptyState, Icon, IconButton, Input, Menu, MultiSelect, Pager, SegmentedControl, Select, SelectionBar, Skeleton, fullText, tooltip, useToast, type TableColumn } from "@cms/ui";
import { Columns3, Copy, Ellipsis, FileText, Inbox, LayoutGrid, List, Plus, Search, Trash2, X } from "@cms/ui/icons";
import { For, Loading, Show, createEffect, createMemo, createSignal } from "solid-js";
import type { ListRow } from "../api";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { fieldLabel, typeLabel, typeListLabel } from "../shell/labels";
import { BulkDeleteDialog } from "./BulkDelete";
import { ConfirmDialog } from "./ConfirmDialog";
import { AddFilter, FilterRows, createFilterEditor, describe, lastCondition, withoutLast, type FilterContext } from "./FilterBar";
import { FragmentGallery } from "./FragmentGallery";
import { DeletePageDialog, DuplicateDialog, onceFields, NewPageDialog } from "./PageDialogs";
import { PublicationBadge, shortTime } from "./Status";
import { PAGE_SIZES, readView, rememberView, writeView, type ListView } from "./view";

/** The kinds of field a cell can show; a reference shows the name of what it refers to (TABLE-6). */
const CELL_KINDS = ["text", "number", "boolean", "select", "date", "datetime", "ref"];
const isCell = (field: AnyField) => CELL_KINDS.includes(field.kind) && !(isRef(field) && field.targets.includes(ASSET_TYPE));
/** How many rows a page of a page list has until a person chooses: a site of 37k pages lists in pages of a hundred (SCALE-3). */
export const PAGE_LIST_SIZE = 100;
/** And of a structured type's list (TABLE-3). */
export const ENTRY_LIST_SIZE = 50;

/** Where a person's choice of table or gallery for the Fragments list is kept. */
const SHOW_KEY = "list.show.fragment";

const cell = (value: unknown) => (value === true ? "Yes" : value === false ? "No" : String(value ?? ""));
/** The times every entry has, offered as columns after its fields (SMALL-7). */
const TIMES = [UPDATED_COLUMN, PUBLISHED_COLUMN];
const HIDDEN_UPDATED = `-${UPDATED_COLUMN}`;
const rowValue = (row: ListRow, name: string, tight: boolean, labels: Record<string, string>) =>
  name === UPDATED_COLUMN
    ? shortTime(row.updatedAt, tight)
    : name === PUBLISHED_COLUMN
      ? shortTime(row.publishedAt, tight)
      : typeof row.values[name] === "string" && labels[row.values[name] as string] !== undefined
        ? labels[row.values[name] as string]!
        : cell(row.values[name]);

/** A row of the list: an entry, or a region's fragment listed first (PREVIEW-3). */
type Row = ListRow & { region?: { name: string; label: string; fragment: string } };

/** An address, a path or a web address, whose end is the part that tells one from another. */
const ADDRESS = /^(\/|https?:\/\/)\S+$/;

/** Where an address is cut: before its last two parts, so "/answers/how-are-…/state/alabama" keeps what differs. */
function addressParts(address: string): { head: string; tail: string } {
  const query = address.search(/[?#]/);
  const path = query < 0 ? address : address.slice(0, query);
  const origin = /^https?:\/\/[^/]+/.exec(path)?.[0].length ?? 0;
  const slashes = [...path.slice(origin).matchAll(/\/(?=[^/])/g)].map((match) => match.index + origin);
  const at = slashes.length > 2 ? slashes.at(-2)! : slashes.length === 2 ? slashes[1]! : address.length;
  return { head: address.slice(0, at), tail: address.slice(at) };
}

/** A cell's value on one line; the whole of it in a tooltip when it doesn't fit. An address is cut in its middle. */
function CellText(props: { children: string }) {
  let head: HTMLElement | undefined;
  const whole = tooltip(() => (head && head.scrollWidth > head.clientWidth ? head.parentElement?.textContent?.trim() || undefined : undefined));
  return (
    <Show
      when={ADDRESS.test(props.children)}
      fallback={
        <span class="cms-truncate" ref={fullText()}>
          {props.children}
        </span>
      }
    >
      <span class="cms-truncate cms-truncate-middle" ref={whole}>
        <span class="cms-truncate-head" ref={(element) => (head = element)}>
          {addressParts(props.children).head}
        </span>
        <span class="cms-truncate-tail">{addressParts(props.children).tail}</span>
      </span>
    </Show>
  );
}

/** A search a person keeps: the whole view (FILTER-6). Those saved before filters have only the words and the order. */
interface Saved {
  name: string;
  search: string;
  field: string;
  direction: "asc" | "desc";
  filter?: Filter;
  columns?: string[];
}

/**
 * The one list (FILTER-4): a type's entries, a page type's pages, or every page without a type. Filters, the text
 * search, the sort, the columns, paging and the bulk actions are the same for all, done by the server's query, and the
 * whole view is in the address (URL-1). A page list is in its tree's order until sorted (TYPES-2); every page's has the
 * page type as a quick choice.
 */
export function EntryList(props: { type?: string }) {
  const env = useEnv();
  const toast = useToast();
  /** Every page, of every type. */
  const allPages = () => props.type === undefined;
  /** A list of pages: every page's, or a page type's (TYPES-2). */
  const pages = () => allPages() || env.config.pages.has(props.type!);
  const key = () => props.type ?? "";
  const listKey = () => props.type ?? "$pages";
  const types = () => (allPages() ? [...env.config.pages.keys()] : [props.type!]);
  const columns = createMemo(() => listColumns(env.config, types(), { pages: allPages() }));
  // One object for the list's life: its config and API never change, and the rest is read where it is used.
  const context: FilterContext = {
    config: env.config,
    api: env.api,
    get columns() {
      return columns();
    },
    get pages() {
      return pages();
    },
  };

  // The fields a cell can show: for every page, those all page types have.
  const fields = () => env.config.types.get(types()[0] ?? "")?.fields ?? {};
  const listable = createMemo(() =>
    Object.entries(fields())
      .filter(([name, field]) => isCell(field) && types().every((type) => env.config.types.get(type)?.fields[name]?.kind === field.kind))
      .map(([name]) => name),
  );
  /** Fields that name a row: every one but a reference, the one the type names its entries by first (CHOOSE-4). */
  const naming = () => {
    const all = listable().filter((name) => !isRef(fields()[name]!));
    const def = env.config.types.get(types()[0] ?? "");
    const named = def ? labelField(def) : undefined;
    return named && all.includes(named) ? [named, ...all.filter((name) => name !== named)] : all;
  };
  const offered = () => [...listable(), ...TIMES];
  const sortable = (field: string) => naming().includes(field) || columns().some((column) => column.name === field && column.store === "entry" && canSort(column));

  // The view is the address's (URL-1): Back and Forward move between views, and a copied address opens the same one.
  const read = createMemo(() => readView(env.router.search(), columns(), sortable));
  const view = () => read().view;
  // What is typed in the search box, ahead of the address it is written to.
  const [searchDraft, setSearchDraft] = createSignal(() => view().search);
  // What a click or a keystroke changes is the address as it is now: while a list loads, the memo above still has the
  // view the screen shows, and a change made from that would undo one not yet drawn.
  const latest = () => readView(location.search, columns(), sortable).view;
  createEffect(
    () => [key(), env.router.search()] as const,
    ([list, search]) => void rememberView(list, search),
  );
  const here = () => `${env.basePath}${allPages() ? "" : `/content/${props.type}`}`;

  // Rows a page (TABLE-3): the address's, else the size the person chose for this list, else the list's own.
  const defaultSize = () => (pages() ? PAGE_LIST_SIZE : ENTRY_LIST_SIZE);
  const sizeKey = () => `list.size.${listKey()}`;
  const chosenSize = () => {
    const stored = env.preference(sizeKey());
    return typeof stored === "number" && PAGE_SIZES.includes(stored) ? stored : undefined;
  };
  const pageSize = () => view().size ?? chosenSize() ?? defaultSize();
  // Typing in the search box changes the address in place: one history entry for the words, not one a letter (URL-2).
  let typing = false;
  const show = (next: ListView, options: { typing?: boolean } = {}) => {
    const url = here() + writeView({ ...next, size: next.size ?? latest().size ?? chosenSize() }, defaultSize());
    if (options.typing && typing) env.router.replace(url);
    else env.router.navigate(url);
    typing = options.typing ?? false;
  };
  const change = (patch: Partial<ListView>) => show({ ...latest(), page: 1, ...patch });
  const setFilter = (filter: Filter) => change({ filter });
  const filters = createFilterEditor(context, () => view().filter, setFilter);

  // The columns each person chose for each list, in the order they put them (TABLE-5), kept with their preferences; the
  // first five until they choose. A saved search that names its columns shows those, in its order, while it is in the address.
  const columnsKey = () => `list.columns.${listKey()}`;
  // The first column is the entry's name, so it is always a field that names it: the first such is moved there.
  const withField = (names: string[]) => {
    const unique = [...new Set(names)];
    const lead = unique.find((name) => naming().includes(name));
    return lead === undefined ? [] : [lead, ...unique.filter((name) => name !== lead)];
  };
  const shown = () => {
    const named = withField(view().columns?.filter((name) => offered().includes(name)) ?? []);
    if (named.length) return named;
    const chosen = env.preference(columnsKey());
    // A choice made before Last changed was offered shows it too; one that took it away says so.
    const stored = Array.isArray(chosen) ? (chosen as string[]) : [];
    const wanted = stored.includes(UPDATED_COLUMN) || stored.includes(HIDDEN_UPDATED) ? stored : [...stored, UPDATED_COLUMN];
    const kept = withField(wanted.filter((name) => offered().includes(name)));
    if (kept.length > 0) return kept;
    return [...(pages() ? listable().filter((name) => name === "title" || name === "path") : naming().slice(0, 5)), UPDATED_COLUMN];
  };
  const setColumns = (next: string[]) => {
    const chosen = withField(next);
    if (chosen.length === 0) return;
    env.setPreference(columnsKey(), chosen.includes(UPDATED_COLUMN) ? chosen : [...chosen, HIDDEN_UPDATED]);
    if (latest().columns) show({ ...latest(), columns: undefined });
  };
  const header = (name: string) =>
    name === UPDATED_COLUMN ? "Last changed" : name === PUBLISHED_COLUMN ? "Published on" : pages() && name === "path" ? "Address" : fieldLabel(name, fields()[name]!);
  const typeColumn = () => allPages() && types().length > 1;

  // The widths a person dragged the columns to, for each list (TABLE-4).
  const widthsKey = () => `list.widths.${listKey()}`;
  const widths = (): Record<string, number> => {
    const stored = env.preference(widthsKey());
    return stored && typeof stored === "object" && !Array.isArray(stored) ? (stored as Record<string, number>) : {};
  };
  const resize = (column: string, width: number | undefined) => {
    const { [column]: _, ...rest } = widths();
    env.setPreference(widthsKey(), width === undefined ? rest : { ...rest, [column]: width });
  };


  // Searches a person keeps, by list: the whole view (FILTER-6).
  const savedKey = () => `list.saved.${listKey()}`;
  const saved = (): Saved[] => {
    const kept = env.preference(savedKey());
    return Array.isArray(kept) ? (kept as Saved[]) : [];
  };
  const asSaved = (current: ListView): Omit<Saved, "name"> => ({
    search: current.search,
    field: current.sort?.field ?? "",
    direction: current.sort?.direction ?? "asc",
    ...(current.filter.items.length > 0 ? { filter: current.filter } : {}),
  });
  const savedName = () => {
    const words = view().search.trim();
    if (words) return words;
    const first = view().filter.items[0];
    const named = first && !isFilterGroup(first) ? describe(context, first) : "Filtered";
    const more = view().filter.items.length - 1;
    return more > 0 ? `${named} and ${more} more` : named;
  };
  const canSave = () => view().search.trim() !== "" || view().filter.items.length > 0;
  const saveSearch = () => {
    const name = savedName();
    env.setPreference(savedKey(), [...saved().filter((each) => each.name !== name), { name, ...asSaved(latest()), columns: shown() }]);
    toast?.show({ title: `Search “${name}” saved`, tone: "success" });
  };
  const sameView = (each: Saved) => JSON.stringify({ ...asSaved(view()) }) === JSON.stringify({ search: each.search, field: each.field, direction: each.direction, ...(each.filter?.items.length ? { filter: each.filter } : {}) });
  const applySaved = (each: Saved) =>
    show({
      search: each.search,
      page: 1,
      filter: each.filter ?? { match: "all", items: [] },
      ...(each.field ? { sort: { field: each.field, direction: each.direction } } : {}),
      ...(each.columns?.length ? { columns: each.columns } : {}),
    });
  const removeSaved = (name: string) => env.setPreference(savedKey(), saved().filter((each) => each.name !== name));

  // The page type, offered as the quick choice it always was: a condition like any other (FILTER-4).
  const quickType = () => {
    const found = view().filter.items.filter((item): item is FilterCondition => !isFilterGroup(item) && item.column === PAGE_TYPE_COLUMN);
    return view().filter.match === "all" && found.length === 1 && (found[0]!.value as string[]).length === 1 ? (found[0]!.value as string[])[0]! : "";
  };
  const chooseType = (type: string) => {
    const filter = latest().filter;
    const rest = filter.items.filter((item) => isFilterGroup(item) || item.column !== PAGE_TYPE_COLUMN);
    setFilter({ match: filter.match, items: type ? [...rest, { column: PAGE_TYPE_COLUMN, op: "anyOf", value: [type] }] : rest });
  };

  // Rows chosen for a change to several at once (SEL-2): kept while paging, searching and filtering, and cleared on
  // leaving the list or once an action on them is done.
  const [selected, setSelected] = createSignal<string[]>([]);
  const toggleRow = (id: string) => setSelected(selected().includes(id) ? selected().filter((each) => each !== id) : [...selected(), id]);
  createEffect(key, () => void setSelected([]));
  const [visible, setVisible] = createSignal<string[]>([]);
  const hidden = () => selected().filter((id) => !visible().includes(id)).length;
  const [version, setVersion] = createSignal(0);
  const reload = () => setVersion(version() + 1);
  // A change to several entries at once is asked about first, saying what it does (UNDO-4).
  const [confirming, setConfirming] = createSignal<"publish" | "unpublish" | null>(null);
  const noun = (count: number) => (pages() ? (count === 1 ? "page" : "pages") : count === 1 ? "entry" : "entries");
  const [bulkDeleting, setBulkDeleting] = createSignal<string[] | null>(null);
  const bulk = async (action: "publish" | "unpublish") => {
    setConfirming(null);
    const ids = selected();
    const result = action === "publish" ? await env.api.publishEntries(ids) : await env.api.unpublishEntries(ids);
    if (result.done.length > 0) toast?.show({ title: `${action === "publish" ? "Published" : "Unpublished"} ${result.done.length} ${noun(result.done.length)}`, tone: "success" });
    if (result.failed.length > 0) toast?.show({ title: `${result.failed.length} not ${action === "publish" ? "published" : "unpublished"}`, description: result.failed.map((each) => each.message).join(" "), tone: "danger" });
    setSelected([]);
    reload();
  };

  // The fragments of regions composed from blocks come first, under their regions' names, and apart from the pages of
  // the rest (PREVIEW-3). A component region is no fragment to anyone: it isn't listed at all (REGION-4).
  const allRegions = () => (props.type === FRAGMENT_TYPE ? [...env.config.regions.values()] : []);
  const regions = () => allRegions().filter((region) => !region.component);
  const regionRows = createMemo(() => {
    void version();
    return Promise.all(regions().map(async (region) => ({ region, entry: await env.api.loadEntry(region.fragment) })));
  });
  const shownRegions = () => {
    const words = searchWords(view().search);
    return view().page === 1 && view().filter.items.length === 0 ? regionRows().filter((row) => hasEveryWord([row.region.label, String(row.entry?.data.name ?? "")], words)) : [];
  };

  // Server function arguments travel as JSON, which has no undefined: optional keys are left out, not set to undefined.
  const result = createMemo(() => {
    void version();
    const current = view();
    return env.api.listView({
      ...(allPages() ? {} : { type: props.type! }),
      ...(allRegions().length > 0 ? { exclude: allRegions().map((region) => region.fragment) } : {}),
      ...(current.search ? { search: current.search } : {}),
      ...(current.filter.items.length > 0 ? { filter: current.filter } : {}),
      ...(current.sort ? { sort: current.sort } : {}),
      page: current.page,
      pageSize: pageSize(),
    });
  });
  createEffect(
    () => result().rows.map((row) => row.id),
    (ids) => void setVisible(ids),
  );
  // A sorted column goes up, then down, then back to the list's own order.
  const sortBy = (field: string) => {
    const now = latest().sort;
    change({ sort: now?.field !== field ? { field, direction: "asc" } : now.direction === "asc" ? { field, direction: "desc" } : undefined });
  };
  const rowUrl = (row: ListRow) =>
    pages() ? `${env.basePath}/pages/${encodeURIComponent(row.id)}` : props.type === FRAGMENT_TYPE ? `${env.basePath}/fragments/${encodeURIComponent(row.id)}` : `${env.basePath}/content/${props.type}/${encodeURIComponent(row.id)}`;
  const rowName = (row: ListRow) => String(row.values[pages() ? "title" : (shown()[0] ?? "")] ?? "") || "Untitled";
  const label = () => (allPages() ? "page" : typeLabel(env.config, props.type!).toLowerCase());
  const listName = () => (allPages() ? "Pages" : typeListLabel(env.config, props.type!));
  const filtered = () => view().search.trim() !== "" || view().filter.items.length > 0;

  // Pages are made in a dialog and copied or deleted from their row.
  const [creating, setCreating] = createSignal(false);
  const [deleting, setDeleting] = createSignal<ListRow | null>(null);
  const [asking, setAsking] = createSignal<ListRow | null>(null);
  const copied = (row: ListRow) => {
    toast?.show({ title: `Copied “${rowName(row)}”`, description: "Saved as a draft with a new address.", tone: "success" });
    reload();
  };
  const duplicate = async (row: ListRow) => {
    if (Object.keys(onceFields(env.config.types.get(row.type)?.fields)).length > 0) return setAsking(row);
    const made = await env.api.duplicateEntry(row.id);
    if (made.ok) copied(row);
    else toast?.show({ title: "Couldn't copy the page", description: made.issues.map((issue) => issue.message).join("; "), tone: "danger" });
  };

  const rows = (): Row[] => [
    ...shownRegions().map((row) => ({
      id: row.region.fragment,
      type: FRAGMENT_TYPE,
      published: row.entry?.published ?? false,
      draft: row.entry?.draft ?? false,
      updatedAt: row.entry?.updatedAt ?? "",
      values: row.entry?.data ?? {},
      region: row.region,
    })),
    ...result().rows,
  ];
  const labels = () => result().labels ?? {};
  const galleryName = (row: Row) => (row.region ? `${row.region.label} · every page` : rowName(row));

  // The name column takes the width the others leave; the shown fields after it fit what they hold, each up to a share
  // (ED-1); the times, the type and the status fit theirs whole.
  const tableColumns = createMemo((): TableColumn<Row>[] => [
    ...shown().map(
      (name, index): TableColumn<Row> => ({
        id: name,
        header: header(name),
        sortable: sortable(name),
        fill: index === 0,
        capped: index > 0 && !TIMES.includes(name),
        ...(pages() && name === "path" ? { cellClass: "cms-mono cms-muted" } : {}),
        cell: (row, layout) =>
          index > 0 ? (
            <CellText>{rowValue(row, name, layout.tight, labels())}</CellText>
          ) : row.region ? (
            // Its own address leads to it in place, inside a page.
            <a class="cms-table-primary cms-truncate" ref={fullText()} {...env.router.link(`${env.basePath}/fragments/${encodeURIComponent(row.region.fragment)}`)}>
              {`${row.region.label} · every page`}
            </a>
          ) : (
            // A page under another page is set in from it, so the list reads as the site's tree.
            <a class="cms-table-primary cms-page-title cms-truncate" ref={fullText()} style={{ "--cms-depth": String(row.depth ?? 0) }} {...env.router.link(rowUrl(row))}>
              {String(row.values[name] ?? "") || "Untitled"}
            </a>
          ),
      }),
    ),
    ...(typeColumn() ? [{ id: PAGE_TYPE_COLUMN, header: "Type", sortable: true, cellClass: "cms-muted", cell: (row: Row) => <CellText>{typeLabel(env.config, row.type)}</CellText> }] : []),
    { id: STATUS_COLUMN, header: "Status", sortable: true, cell: (row, layout) => <PublicationBadge published={row.published} draft={row.draft} scheduled={row.scheduled} short={layout.tight} /> },
    ...(pages()
      ? [
          {
            id: "$actions",
            header: "Actions",
            hidden: true,
            fixed: true,
            class: "cms-table-actions",
            cell: (row: Row) => (
              <Menu
                label={`Actions for ${rowName(row)}`}
                placement="bottom-end"
                items={[
                  { label: "Duplicate", icon: Copy, onSelect: () => void duplicate(row) },
                  { separator: true },
                  { label: "Delete…", icon: Trash2, danger: true, onSelect: () => setDeleting(row) },
                ]}
                trigger={(trigger) => <IconButton icon={Ellipsis} size="sm" label={`Actions for ${rowName(row)}`} {...trigger} />}
              />
            ),
          },
        ]
      : []),
  ]);

  const empty = () => (
    <Show
      when={view().filter.items.length > 0 ? lastCondition(view().filter) : undefined}
      fallback={
        <EmptyState
          icon={pages() ? FileText : Inbox}
          title={pages() ? (filtered() ? "No pages match" : "No pages yet") : "No entries."}
          description={filtered() ? (allPages() ? "Try a different search or page type." : "Nothing matches the search.") : pages() ? "Create a page to get started." : `Create the first ${label()}.`}
        />
      }
    >
      {(condition) => (
        // A filter that matches nothing says so, and offers to take back its last condition (FILTER-8).
        <EmptyState
          icon={pages() ? FileText : Inbox}
          title={pages() ? "No pages match" : "No entries match"}
          description={`Nothing matches every condition of the filter${view().search.trim() ? " and the search" : ""}.`}
        >
          <Button size="sm" onClick={() => setFilter(withoutLast(latest().filter))}>
            {`Remove “${describe(context, condition())}”`}
          </Button>
        </EmptyState>
      )}
    </Show>
  );
  // The Fragments list can be a gallery of the fragments drawn small (PROTO-3). The table stays the first layout.
  const [gallery, setGallery] = createSignal(() => env.preference(SHOW_KEY) === "gallery");
  const pager = () => (
    <Pager
      page={view().page}
      size={pageSize()}
      total={result().total}
      sizeLabel={gallery() && props.type === FRAGMENT_TYPE ? "Per page" : undefined}
      onPage={(page) => show({ ...latest(), page })}
      onSize={(size) => {
        env.setPreference(sizeKey(), size);
        show({ ...latest(), page: 1, size });
      }}
    />
  );
  const notShown = () => (hidden() > 0 ? ` ${hidden()} of them ${hidden() === 1 ? "isn't" : "aren't"} shown in the list now.` : "");

  return (
    <div class="cms-page" data-list="">
      <PageHeader title={listName()} description={allPages() ? "All pages. Open one to edit it." : undefined}>
        <Show
          when={pages()}
          fallback={
            <a class="cms-button" data-variant="primary" {...env.router.link(`${env.basePath}/content/${props.type}/new`)}>
              <Icon icon={Plus} />
              New {label()}
            </a>
          }
        >
          <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
            New {label()}
          </Button>
        </Show>
      </PageHeader>
      <SelectionBar
        count={selected().length}
        hidden={hidden()}
        label={pages() ? "Selected pages" : "Selected entries"}
        onClear={() => setSelected([])}
        tools={
          <>
            <Input
              type="search"
              aria-label={`Search ${listName().toLowerCase()}`}
              placeholder={pages() ? "Search by title or address" : "Search"}
              leading={<Icon icon={Search} size="sm" />}
              value={searchDraft()}
              onInput={(event) => {
                setSearchDraft(event.currentTarget.value);
                show({ ...latest(), page: 1, search: event.currentTarget.value }, { typing: true });
              }}
              onBlur={() => void (typing = false)}
            />
            <Show when={typeColumn()}>
              <Select aria-label="Page type" value={quickType()} options={[{ value: "", label: "All types" }, ...types().map((type) => ({ value: type, label: typeLabel(env.config, type) }))]} onChange={(event) => chooseType(event.currentTarget.value)} />
            </Show>
            <AddFilter editor={filters} />
            <Show when={props.type === FRAGMENT_TYPE}>
              <SegmentedControl
                size="sm"
                label="Show as"
                value={gallery() ? "gallery" : "table"}
                options={[
                  { value: "table", label: "Table", icon: List },
                  { value: "gallery", label: "Gallery", icon: LayoutGrid },
                ]}
                onChange={(layout) => {
                  setGallery(layout === "gallery");
                  env.setPreference(SHOW_KEY, layout);
                }}
              />
            </Show>
            <Button variant="ghost" disabled={!canSave()} onClick={saveSearch}>
              Save search
            </Button>
            <MultiSelect
              label="Columns"
              reorder
              options={offered().map((name) => ({ value: name, label: header(name) }))}
              value={shown()}
              onChange={setColumns}
              trigger={(trigger) => (
                <Button variant="ghost" icon={Columns3} {...trigger}>
                  Columns
                </Button>
              )}
            />
          </>
        }
      >
        <Button size="sm" variant="primary" onClick={() => setConfirming("publish")}>
          Publish…
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setConfirming("unpublish")}>
          Unpublish…
        </Button>
        <Button size="sm" variant="danger" onClick={() => setBulkDeleting([...selected()])}>
          Delete…
        </Button>
      </SelectionBar>
      <FilterRows editor={filters} />
      <Show when={read().dropped.length > 0}>
        <Callout tone="warning">Couldn't use part of this view, so it was left out: {read().dropped.join("; ")}.</Callout>
      </Show>
      <Show when={saved().length > 0}>
        <nav class="cms-saved-searches" aria-label="Saved searches">
          <For each={saved()}>
            {(each) => (
              <span class="cms-saved-search">
                <Button size="sm" variant="secondary" aria-pressed={sameView(each) ? "true" : "false"} onClick={() => applySaved(each)}>
                  {each.name}
                </Button>
                <IconButton size="sm" icon={X} label={`Remove saved search “${each.name}”`} onClick={() => removeSaved(each.name)} />
              </span>
            )}
          </For>
        </nav>
      </Show>
      <Loading
        fallback={
          <div class="cms-table-wrap">
            <div class="cms-table-loading">
              <Skeleton lines={6} />
            </div>
          </div>
        }
      >
        <Show
          when={gallery() && props.type === FRAGMENT_TYPE}
          fallback={
            <DataTable
              label={listName()}
              layoutKey={key()}
              columns={tableColumns()}
              rows={rows()}
              rowKey={(row) => row.id}
              rowAttrs={(row) => ({ "data-depth": row.depth, "data-region": row.region?.name })}
              sort={view().sort ? { column: view().sort!.field, direction: view().sort!.direction } : undefined}
              onSort={sortBy}
              widths={widths()}
              onResize={resize}
              selection={{
                has: (id) => selected().includes(id),
                selectable: (row) => !row.region,
                toggle: (row) => toggleRow(row.id),
                page: (on) => {
                  const ids = result().rows.map((row) => row.id);
                  setSelected(on ? [...new Set([...selected(), ...ids])] : selected().filter((id) => !ids.includes(id)));
                },
                rowLabel: rowName,
                pageLabel: pages() ? "Select every page shown" : "Select every entry shown",
              }}
              empty={empty()}
              footer={pager()}
            />
          }
        >
          <FragmentGallery label={listName()} rows={rows()} name={(row) => galleryName(row as Row)} href={rowUrl} empty={empty()} footer={pager()} />
        </Show>
      </Loading>
      <BulkDeleteDialog
        ids={bulkDeleting()}
        pages={pages()}
        hidden={hidden()}
        onClose={() => setBulkDeleting(null)}
        onDone={() => {
          setSelected([]);
          reload();
        }}
      />
      <ConfirmDialog
        open={confirming() !== null}
        title={`${confirming() === "publish" ? "Publish" : "Unpublish"} ${selected().length} ${noun(selected().length)}?`}
        confirm={confirming() === "publish" ? "Publish" : "Unpublish"}
        danger={confirming() === "unpublish"}
        onConfirm={() => void bulk(confirming()!)}
        onClose={() => setConfirming(null)}
      >
        <p>
          {confirming() === "publish"
            ? `The current draft of each ${pages() ? "page" : "entry"} goes live right away. Earlier versions stay in each one's history.`
            : "Visitors will stop seeing these right away. They aren't deleted. They stay here as drafts, and their history is retained."}
          {notShown()}
        </p>
      </ConfirmDialog>
      <Show when={pages()}>
        <NewPageDialog open={creating()} type={allPages() ? undefined : props.type} onClose={() => setCreating(false)} />
        <DuplicateDialog
          page={asking() ? { id: asking()!.id, type: asking()!.type, title: rowName(asking()!) } : null}
          onClose={() => setAsking(null)}
          onMade={() => {
            const row = asking();
            if (row) copied(row);
          }}
        />
        <DeletePageDialog
          page={deleting() ? { id: deleting()!.id, title: rowName(deleting()!) } : null}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            toast?.show({ title: "Page deleted" });
            setDeleting(null);
            reload();
          }}
        />
      </Show>
    </div>
  );
}
