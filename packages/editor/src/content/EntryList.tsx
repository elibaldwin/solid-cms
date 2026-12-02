import { FRAGMENT_TYPE, PAGE_TYPE_COLUMN, PUBLISHED_COLUMN, STATUS_COLUMN, UPDATED_COLUMN, canSort, isFilterGroup, listColumns, type Filter, type FilterCondition } from "@cms/core";
import { Button, Callout, Checkbox, EmptyState, Icon, IconButton, Input, Menu, Select, Skeleton, fullText, tooltip, useToast, type MenuItem } from "@cms/ui";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Copy, Ellipsis, FileText, Inbox, Plus, Search, Trash2, X } from "@cms/ui/icons";
import { For, Loading, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import type { ListRow } from "../api";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { fieldLabel, typeLabel, typeListLabel } from "../shell/labels";
import { BulkDeleteDialog } from "./BulkDelete";
import { ConfirmDialog } from "./ConfirmDialog";
import { AddFilter, FilterChips, describe, lastCondition, withoutLast, type FilterContext } from "./FilterBar";
import { DeletePageDialog, NewPageDialog } from "./PageDialogs";
import { PublicationBadge } from "./Status";
import { readView, rememberView, writeView, type ListView } from "./view";

/** The kinds of field a cell can show. */
const CELL_KINDS = ["text", "number", "boolean", "select", "date", "datetime"];
/** How many rows a page of the list has: a site of 37k pages lists in pages of a hundred (SCALE-3). */
export const PAGE_LIST_SIZE = 100;
const ENTRY_LIST_SIZE = 10;

const cell = (value: unknown) => (value === true ? "Yes" : value === false ? "No" : String(value ?? ""));
/** The times every entry has, offered as columns after its fields (SMALL-7). */
const TIMES = [UPDATED_COLUMN, PUBLISHED_COLUMN];
const HIDDEN_UPDATED = `-${UPDATED_COLUMN}`;
const year = new Date().getFullYear();
/** A time in a list, without its hour when the list is short of room (SMALL-13). */
const shortTime = (iso: string | undefined, tight: boolean) => {
  if (!iso) return "";
  const date = new Date(iso);
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", ...(date.getFullYear() === year ? {} : { year: "numeric" }), ...(tight ? {} : { hour: "numeric", minute: "2-digit" }) }).format(date);
};
const rowValue = (row: ListRow, name: string, tight: boolean) =>
  name === UPDATED_COLUMN ? shortTime(row.updatedAt, tight) : name === PUBLISHED_COLUMN ? shortTime(row.publishedAt, tight) : cell(row.values[name]);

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
 * The one list (FILTER-4): a type's entries, or every page without a type. Filters, the text search, the sort, the
 * columns, paging and the bulk actions are the same for both, all done by the server's query, and the whole view is in
 * the address (URL-1). The page list is in its tree's order until sorted, with its page type as a quick choice.
 */
export function EntryList(props: { type?: string }) {
  const env = useEnv();
  const toast = useToast();
  const pages = () => props.type === undefined;
  const key = () => props.type ?? "";
  const types = () => (pages() ? [...env.config.pages.keys()] : [props.type!]);
  const pageSize = () => (pages() ? PAGE_LIST_SIZE : ENTRY_LIST_SIZE);
  const columns = createMemo(() => listColumns(env.config, types(), { pages: pages() }));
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
      .filter(([name, field]) => CELL_KINDS.includes(field.kind) && types().every((type) => env.config.types.get(type)?.fields[name]?.kind === field.kind))
      .map(([name]) => name),
  );
  const offered = () => [...listable(), ...TIMES];
  const sortable = (field: string) => listable().includes(field) || columns().some((column) => column.name === field && column.store === "entry" && canSort(column));

  // The view is the address's (URL-1): Back and Forward move between views, and a copied address opens the same one.
  const read = createMemo(() => readView(env.router.search(), columns(), sortable));
  const view = () => read().view;
  // What a click or a keystroke changes is the address as it is now: while a list loads, the memo above still has the
  // view the screen shows, and a change made from that would undo one not yet drawn.
  const latest = () => readView(location.search, columns(), sortable).view;
  createEffect(
    () => [key(), env.router.search()] as const,
    ([list, search]) => void rememberView(list, search),
  );
  const here = () => `${env.basePath}${pages() ? "" : `/content/${props.type}`}`;
  // Typing in the search box changes the address in place: one history entry for the words, not one a letter (URL-2).
  let typing = false;
  const show = (next: ListView, options: { typing?: boolean } = {}) => {
    const url = here() + writeView(next);
    if (options.typing && typing) env.router.replace(url);
    else env.router.navigate(url);
    typing = options.typing ?? false;
  };
  const change = (patch: Partial<ListView>) => show({ ...latest(), page: 1, ...patch });
  const setFilter = (filter: Filter) => change({ filter });

  // The columns each person chose for each list, kept with their preferences; the first five until they choose. A saved
  // search that names its columns shows those while it is in the address.
  const columnsKey = () => `list.columns.${props.type ?? "$pages"}`;
  // The first column is the entry's name, so it is always a field.
  const withField = (names: string[]) => (names.some((name) => listable().includes(name)) ? names : []);
  const shown = () => {
    const named = withField(view().columns?.filter((name) => offered().includes(name)) ?? []);
    if (named.length) return named;
    const chosen = env.preference(columnsKey());
    // A choice made before Last changed was offered shows it too; one that took it away says so.
    const stored = Array.isArray(chosen) ? (chosen as string[]) : [];
    const wanted = stored.includes(UPDATED_COLUMN) || stored.includes(HIDDEN_UPDATED) ? stored : [...stored, UPDATED_COLUMN];
    const kept = withField(offered().filter((name) => wanted.includes(name)));
    if (kept.length > 0) return kept;
    return [...(pages() ? listable().filter((name) => name === "title" || name === "path") : listable().slice(0, 5)), UPDATED_COLUMN];
  };
  const toggleColumn = (name: string) => {
    const now = shown();
    const next = now.includes(name) ? now.filter((each) => each !== name) : offered().filter((each) => each === name || now.includes(each));
    if (withField(next).length === 0) return;
    env.setPreference(columnsKey(), next.includes(UPDATED_COLUMN) ? next : [...next, HIDDEN_UPDATED]);
    if (latest().columns) show({ ...latest(), columns: undefined });
  };
  const header = (name: string) =>
    name === UPDATED_COLUMN ? "Last changed" : name === PUBLISHED_COLUMN ? "Published on" : pages() && name === "path" ? "Address" : fieldLabel(name, fields()[name]!);
  const columnMenu = (): MenuItem[] => offered().map((name) => ({ label: header(name), checked: shown().includes(name), onSelect: () => toggleColumn(name) }));
  const typeColumn = () => pages() && types().length > 1;


  // Searches a person keeps, by list: the whole view (FILTER-6).
  const savedKey = () => `list.saved.${props.type ?? "$pages"}`;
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

  // Rows chosen for a change to several at once.
  const [selected, setSelected] = createSignal<string[]>([]);
  const toggleRow = (id: string) => setSelected(selected().includes(id) ? selected().filter((each) => each !== id) : [...selected(), id]);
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
    setSelected(result.failed.map((each) => each.id));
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
    const typed = view().search.trim().toLowerCase();
    return view().page === 1 && view().filter.items.length === 0 ? regionRows().filter((row) => !typed || row.region.label.toLowerCase().includes(typed) || String(row.entry?.data.name ?? "").toLowerCase().includes(typed)) : [];
  };

  // Server function arguments travel as JSON, which has no undefined: optional keys are left out, not set to undefined.
  const result = createMemo(() => {
    void version();
    const current = view();
    return env.api.listView({
      ...(pages() ? {} : { type: props.type! }),
      ...(allRegions().length > 0 ? { exclude: allRegions().map((region) => region.fragment) } : {}),
      ...(current.search ? { search: current.search } : {}),
      ...(current.filter.items.length > 0 ? { filter: current.filter } : {}),
      ...(current.sort ? { sort: current.sort } : {}),
      page: current.page,
      pageSize: pageSize(),
    });
  });
  const last = () => Math.max(1, Math.ceil(result().total / pageSize()));
  // A sorted column goes up, then down, then back to the list's own order.
  const sortBy = (field: string) => {
    const now = latest().sort;
    change({ sort: now?.field !== field ? { field, direction: "asc" } : now.direction === "asc" ? { field, direction: "desc" } : undefined });
  };
  const rowUrl = (row: ListRow) =>
    pages() ? `${env.basePath}/pages/${encodeURIComponent(row.id)}` : props.type === FRAGMENT_TYPE ? `${env.basePath}/fragments/${encodeURIComponent(row.id)}` : `${env.basePath}/content/${props.type}/${encodeURIComponent(row.id)}`;
  const rowName = (row: ListRow) => String(row.values[pages() ? "title" : (shown()[0] ?? "")] ?? "") || "Untitled";
  const label = () => (pages() ? "page" : typeLabel(env.config, props.type!).toLowerCase());
  const listName = () => (pages() ? "Pages" : typeListLabel(env.config, props.type!));
  const filtered = () => view().search.trim() !== "" || view().filter.items.length > 0;
  const span = () => shown().length + 2 + (typeColumn() ? 1 : 0) + (pages() ? 1 : 0);

  // Pages are made in a dialog and copied or deleted from their row.
  const [creating, setCreating] = createSignal(false);
  const [deleting, setDeleting] = createSignal<ListRow | null>(null);
  const duplicate = async (row: ListRow) => {
    const made = await env.api.duplicateEntry(row.id);
    if (made.ok) {
      toast?.show({ title: `Copied “${rowName(row)}”`, description: "Saved as a draft with a new address.", tone: "success" });
      reload();
    } else toast?.show({ title: "Couldn't copy the page", description: made.issues.map((issue) => issue.message).join("; "), tone: "danger" });
  };

  // The columns after the title fit what the rows hold, the shown fields each up to two parts of what the fixed columns
  // leave where the title has three. While the same list is searched, filtered or paged a column only grows, so the
  // columns hold still (ED-1); a different list, other columns or another width measure afresh.
  let table: HTMLTableElement | undefined;
  const [tableWidth, setTableWidth] = createSignal(0);
  const resized = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver((entries) => setTableWidth(Math.round(entries[0]?.contentRect.width ?? 0)));
  onCleanup(() => resized?.disconnect());
  // Short of room for a readable title, the times drop their hour and the status its detail, before the table scrolls (SMALL-13).
  const [tight, setTight] = createSignal(false);
  const columnSet = () => `${shown().join(",")}|${typeColumn() ? "type" : ""}`;
  let loose = { columns: "", width: 0 };
  const layoutKey = () => `${key()}|${columnSet()}|${tableWidth()}|${tight() ? "tight" : ""}`;
  type Held = { key: string; cap: number; widths: Record<string, number> };
  let measured: Held = { key: "", cap: 0, widths: {} };
  const [held, setHeld] = createSignal<Held>(measured);
  const current = () => (held().key === layoutKey() ? held() : undefined);
  const heldWidth = (column: string) => {
    const width = current()?.widths[column];
    return width ? `${width}px` : undefined;
  };
  createEffect(
    () => [result(), layoutKey(), tight(), columnSet()] as const,
    ([, at, isTight, columns]) => {
      if (!table) return;
      // Observed once it is in the page: a ref runs before the table has a parent (SMALL-13).
      if (table.parentElement) resized?.observe(table.parentElement);
      const head = [...table.querySelectorAll<HTMLElement>("thead th")];
      const width = table.parentElement?.clientWidth ?? table.clientWidth;
      if (isTight && (loose.columns !== columns || width >= loose.width)) {
        setTight(false);
        return;
      }
      const widths = measured.key === at ? { ...measured.widths } : {};
      let fixed = 0;
      for (const cell of head.filter((each) => each.hasAttribute("data-fit") && !each.hasAttribute("data-capped"))) {
        const width = Math.ceil(cell.getBoundingClientRect().width);
        if (cell.dataset.hold) widths[cell.dataset.hold] = Math.max(widths[cell.dataset.hold] ?? 0, width);
        fixed += Math.max(width, widths[cell.dataset.hold ?? ""] ?? 0);
      }
      const capped = head.filter((each) => each.hasAttribute("data-capped"));
      // A cut value's whole width: its text's, and its own inset (a page set in under its parent).
      // An address cut in its middle is two runs of text, each measured whole.
      const textWidth = (cell: HTMLElement | undefined) => {
        const text = cell?.querySelector<HTMLElement>(".cms-truncate");
        if (!text) return 0;
        let width = 0;
        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          width += range.getBoundingClientRect().width;
        }
        return width + parseFloat(getComputedStyle(text).paddingInlineStart);
      };
      const bodyRows = [...table.tBodies[0]!.rows].filter((row) => row.cells.length === head.length);
      const padding = capped[0] ? parseFloat(getComputedStyle(capped[0]).paddingInlineStart) + parseFloat(getComputedStyle(capped[0]).paddingInlineEnd) : 0;
      // The title's share, and what it leaves unused when every title is shorter, go to the fields after it.
      const lead = head.findIndex((each) => each.hasAttribute("data-fill"));
      const leadNeed = Math.max(...[head[lead], ...bodyRows.map((row) => row.cells[lead])].map(textWidth)) + padding;
      const room = width - fixed;
      const leadMin = parseFloat(getComputedStyle(head[lead]!).minInlineSize) || 0;
      const capMin = leadMin / 3;
      if (!isTight && room < leadMin + capped.length * (capMin + padding)) {
        loose = { columns, width: fixed + leadMin + capped.length * (capMin + padding) };
        setTight(true);
        return;
      }
      const share = Math.max((room * 2) / (3 + 2 * capped.length), (room - leadNeed) / capped.length);
      const cap = capped.length === 0 ? 0 : Math.max(capMin, Math.floor(Math.min(share, (room - leadMin) / capped.length) - padding));
      for (const cell of capped) {
        const index = head.indexOf(cell);
        const need = Math.max(...[cell, ...bodyRows.map((row) => row.cells[index])].map(textWidth));
        widths[cell.dataset.hold!] = Math.max(widths[cell.dataset.hold!] ?? 0, Math.ceil(Math.min(need, cap) + padding));
      }
      measured = { key: at, cap, widths };
      setHeld(measured);
    },
  );

  // Every header that sorts says so: a quiet mark at rest, its direction once sorted (SMALL-6).
  const sortHeader = (field: string, text: string) => (
    <button type="button" class="cms-table-sort" data-sorted={view().sort?.field === field ? "" : undefined} onClick={() => sortBy(field)}>
      <span class="cms-truncate" ref={fullText()}>
        {text}
      </span>
      <Icon class="cms-table-sort-mark" icon={view().sort?.field !== field ? ArrowUpDown : view().sort?.direction === "asc" ? ArrowUp : ArrowDown} size="sm" />
    </button>
  );
  const ariaSort = (field: string) => (view().sort?.field === field ? (view().sort?.direction === "asc" ? "ascending" : "descending") : "none");

  return (
    <div class="cms-page" data-list="">
      <PageHeader title={listName()} description={pages() ? "All pages. Open one to edit it." : undefined}>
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
            New page
          </Button>
        </Show>
      </PageHeader>
      <div class="cms-list-tools">
        <Input
          type="search"
          aria-label={`Search ${listName().toLowerCase()}`}
          placeholder={pages() ? "Search by title or address" : "Search"}
          leading={<Icon icon={Search} size="sm" />}
          value={view().search}
          onInput={(event) => show({ ...latest(), page: 1, search: event.currentTarget.value }, { typing: true })}
          onBlur={() => void (typing = false)}
        />
        <Show when={typeColumn()}>
          <Select aria-label="Page type" value={quickType()} options={[{ value: "", label: "All types" }, ...types().map((type) => ({ value: type, label: typeLabel(env.config, type) }))]} onChange={(event) => chooseType(event.currentTarget.value)} />
        </Show>
        <AddFilter context={context} filter={() => latest().filter} onChange={setFilter} />
        <Button variant="ghost" disabled={!canSave()} onClick={saveSearch}>
          Save search
        </Button>
        <Menu label="Columns" items={columnMenu()} trigger={(trigger) => <Button variant="ghost" icon={Columns3} {...trigger}>Columns</Button>} />
      </div>
      <FilterChips context={context} filter={view().filter} latest={() => latest().filter} onChange={setFilter} />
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
      <Show when={selected().length > 0}>
        <div class="cms-bulk" role="toolbar" aria-label={pages() ? "Selected pages" : "Selected entries"}>
          <span>{selected().length} selected</span>
          <Button size="sm" variant="primary" onClick={() => setConfirming("publish")}>
            Publish…
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setConfirming("unpublish")}>
            Unpublish…
          </Button>
          <Button size="sm" variant="danger" onClick={() => setBulkDeleting([...selected()])}>
            Delete…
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
          {/* Every column but the first fits what it holds, the shown fields up to a share of the width; the first takes the rest. */}
          <table
            ref={(element) => {
              table = element;
            }}
            class="cms-table"
            data-fit=""
            style={{ "--cms-cap": current() ? `${current()!.cap}px` : undefined }}
          >
            <thead>
              <tr>
                <th scope="col" class="cms-table-select" data-fit="">
                  <Checkbox
                    aria-label={pages() ? "Select every page shown" : "Select every entry shown"}
                    checked={result().rows.length > 0 && result().rows.every((row) => selected().includes(row.id))}
                    onChange={(event) => setSelected(event.currentTarget.checked ? [...new Set([...selected(), ...result().rows.map((row) => row.id)])] : selected().filter((id) => !result().rows.some((row) => row.id === id)))}
                  />
                </th>
                <For each={shown()}>
                  {(name, index) => (
                    <th
                      scope="col"
                      data-fill={index() === 0 ? "" : undefined}
                      data-fit={index() === 0 ? undefined : ""}
                      data-capped={index() === 0 || TIMES.includes(name) ? undefined : ""}
                      data-hold={index() === 0 ? undefined : name}
                      style={{ "min-inline-size": index() === 0 ? undefined : heldWidth(name) }}
                      aria-sort={ariaSort(name)}
                    >
                      {sortHeader(name, header(name))}
                    </th>
                  )}
                </For>
                <Show when={typeColumn()}>
                  <th scope="col" data-fit="" data-hold={PAGE_TYPE_COLUMN} style={{ "min-inline-size": heldWidth(PAGE_TYPE_COLUMN) }} aria-sort={ariaSort(PAGE_TYPE_COLUMN)}>
                    {sortHeader(PAGE_TYPE_COLUMN, "Type")}
                  </th>
                </Show>
                <th scope="col" data-fit="" data-hold={STATUS_COLUMN} style={{ "min-inline-size": heldWidth(STATUS_COLUMN) }} aria-sort={ariaSort(STATUS_COLUMN)}>
                  {sortHeader(STATUS_COLUMN, "Status")}
                </th>
                <Show when={pages()}>
                  <th scope="col" class="cms-table-actions" data-fit="">
                    <span class="cms-sr-only">Actions</span>
                  </th>
                </Show>
              </tr>
            </thead>
            <tbody>
              <For each={shownRegions()}>
                {(row) => (
                  <tr data-region={row.region.name}>
                    <td class="cms-table-select" data-fit="" />
                    <For each={shown()}>
                      {(name, index) => (
                        <td data-fill={index() === 0 ? "" : undefined} data-fit={index() === 0 ? undefined : ""} data-capped={index() === 0 || TIMES.includes(name) ? undefined : ""}>
                          <Show when={index() === 0} fallback={<CellText>{cell(row.entry?.data[name])}</CellText>}>
                            {/* Its own address leads to it in place, inside a page. */}
                            <a class="cms-table-primary cms-truncate" ref={fullText()} {...env.router.link(`${env.basePath}/fragments/${encodeURIComponent(row.region.fragment)}`)}>
                              {`${row.region.label} · every page`}
                            </a>
                          </Show>
                        </td>
                      )}
                    </For>
                    <td data-fit="">
                      <PublicationBadge published={row.entry?.published ?? false} draft={row.entry?.draft ?? false} short={tight()} />
                    </td>
                  </tr>
                )}
              </For>
              <For
                each={result().rows}
                fallback={
                  <Show when={shownRegions().length === 0}>
                    <tr>
                      <td colspan={span()}>
                        <Show
                          when={view().filter.items.length > 0 ? lastCondition(view().filter) : undefined}
                          fallback={
                            <EmptyState
                              icon={pages() ? FileText : Inbox}
                              title={pages() ? (filtered() ? "No pages match" : "No pages yet") : "No entries."}
                              description={filtered() ? (pages() ? "Try a different search or page type." : "Nothing matches the search.") : pages() ? "Create a page to get started." : `Create the first ${label()}.`}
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
                      </td>
                    </tr>
                  </Show>
                }
              >
                {(row) => (
                  <tr data-depth={row.depth}>
                    <td class="cms-table-select" data-fit="">
                      <Checkbox aria-label={`Select ${rowName(row)}`} checked={selected().includes(row.id)} onChange={() => toggleRow(row.id)} />
                    </td>
                    <For each={shown()}>
                      {(name, index) => (
                        <td data-fill={index() === 0 ? "" : undefined} data-fit={index() === 0 ? undefined : ""} data-capped={index() === 0 || TIMES.includes(name) ? undefined : ""} class={pages() && name === "path" ? "cms-mono cms-muted" : undefined}>
                          <Show when={index() === 0} fallback={<CellText>{rowValue(row, name, tight())}</CellText>}>
                            {/* A page under another page is set in from it, so the list reads as the site's tree. */}
                            <a class="cms-table-primary cms-page-title cms-truncate" ref={fullText()} style={{ "--cms-depth": String(row.depth ?? 0) }} {...env.router.link(rowUrl(row))}>
                              {String(row.values[name] ?? "") || "Untitled"}
                            </a>
                          </Show>
                        </td>
                      )}
                    </For>
                    <Show when={typeColumn()}>
                      <td data-fit="" class="cms-muted">
                        <CellText>{typeLabel(env.config, row.type)}</CellText>
                      </td>
                    </Show>
                    <td data-fit="">
                      <PublicationBadge published={row.published} draft={row.draft} scheduled={row.scheduled} short={tight()} />
                    </td>
                    <Show when={pages()}>
                      <td class="cms-table-actions" data-fit="">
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
                      </td>
                    </Show>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <div class="cms-pager">
            <span role="status" class="cms-muted">
              {result().total === 0 ? "0" : `${(view().page - 1) * pageSize() + 1}–${Math.min(view().page * pageSize(), result().total)}`} of {result().total}
            </span>
            <Show when={last() > 1}>
              <span class="cms-muted">
                Page {view().page} of {last()}
              </span>
            </Show>
            <Button size="sm" icon={ChevronLeft} disabled={view().page === 1} onClick={() => show({ ...latest(), page: latest().page - 1 })}>
              Previous
            </Button>
            <Button size="sm" iconEnd={ChevronRight} disabled={view().page >= last()} onClick={() => show({ ...latest(), page: latest().page + 1 })}>
              Next
            </Button>
          </div>
        </Loading>
      </div>
      <BulkDeleteDialog
        ids={bulkDeleting()}
        pages={pages()}
        onClose={() => setBulkDeleting(null)}
        onDone={(left) => {
          setSelected(left);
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
        </p>
      </ConfirmDialog>
      <Show when={pages()}>
        <NewPageDialog open={creating()} onClose={() => setCreating(false)} />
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
