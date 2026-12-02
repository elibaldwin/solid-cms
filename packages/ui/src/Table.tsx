import type { JSX } from "@solidjs/web";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide";
import { For, Show, createEffect, createMemo, createSignal, onCleanup, untrack } from "solid-js";
import { Button } from "./Button";
import { Checkbox } from "./Choice";
import { Icon } from "./Icon";
import { Select } from "./Input";
import { fullText } from "./Tooltip";

export interface TableColumn<Row> {
  id: string;
  /** The heading's words. */
  header: string;
  /** Read out in place of the heading, for a column whose heading shows nothing. */
  hidden?: boolean;
  sortable?: boolean;
  /** The column that names the row: it takes the width the others leave. */
  fill?: boolean;
  /** Fits what it holds, up to a share of the width the table measures; the others fit what they hold whole. */
  capped?: boolean;
  /** Can't be made wider or narrower: a row's actions, say. */
  fixed?: boolean;
  /** On the heading and the cells. */
  class?: string;
  /** On the cells alone: a monospaced address, say. */
  cellClass?: string;
  cell: (row: Row, layout: { tight: boolean }) => JSX.Element;
}

export interface TableSelection<Row> {
  has: (key: string) => boolean;
  /** A row without a box: one no action applies to. */
  selectable?: (row: Row) => boolean;
  toggle: (row: Row) => void;
  /** Ticks or unticks every row shown. */
  page: (on: boolean) => void;
  rowLabel: (row: Row) => string;
  pageLabel: string;
}

/** The narrowest a column is dragged to, in pixels. */
const MIN_WIDTH = 56;
/** How far an arrow key moves a column's edge; with Shift, four times that. */
const STEP = 16;

/**
 * The one table every list uses (TABLE-1). It owns neither the page nor the address: the rows, the order, the widths
 * and what is selected are given, and changes are handed back. Its headings stay in view while its rows scroll
 * (TABLE-2); a heading that sorts says so (SMALL-6); a column's edge is dragged, or moved with the arrow keys, to change
 * its width (TABLE-4). Columns fit what they hold, the naming one takes the rest, and the ones capped hold a share; while
 * the same list changes, a column only grows (ED-1). Short of room for a readable name, cells are told to be brief
 * before the table scrolls sideways (SMALL-13).
 */
export function DataTable<Row>(props: {
  label: string;
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  rowAttrs?: (row: Row) => Record<string, string | number | undefined>;
  /** What the widths are measured for: a different list, or other columns, measures afresh. */
  layoutKey?: string;
  sort?: { column: string; direction: "asc" | "desc" } | undefined;
  onSort?: (column: string) => void;
  /** Widths a person set, by column. */
  widths?: Readonly<Record<string, number>>;
  /** A width set, or undefined when it goes back to fitting what it holds. */
  onResize?: (column: string, width: number | undefined) => void;
  selection?: TableSelection<Row>;
  /** Makes every row one target (ROW-1): a click anywhere in it, or Enter or Space on it, chooses it. */
  onRowChoose?: (row: Row) => void;
  /** Shown in place of the rows when there are none. */
  empty?: JSX.Element;
  /** Below the rows, in view while they scroll: the pager. */
  footer?: JSX.Element;
  class?: string;
}) {
  let scroller: HTMLDivElement | undefined;
  let table: HTMLTableElement | undefined;
  const [boxWidth, setBoxWidth] = createSignal(0);
  const resized = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver((entries) => setBoxWidth(Math.round(entries[0]?.contentRect.width ?? 0)));
  onCleanup(() => resized?.disconnect());
  const [dragged, setDragged] = createSignal<{ column: string; width: number } | null>(null);
  // A width given but not yet back in props.widths (it is saved first): held, so a second key press starts from it.
  const [pending, setPending] = createSignal<{ column: string; width: number | undefined } | null>(null);
  createEffect(
    () => {
      const held = pending();
      return held !== null && props.widths?.[held.column] === held.width;
    },
    (caught) => {
      if (caught) setPending(null);
    },
  );
  const width = (column: TableColumn<Row>) =>
    dragged()?.column === column.id ? dragged()!.width : pending()?.column === column.id ? pending()!.width : props.widths?.[column.id];
  const resizeTo = (column: string, next: number | undefined) => {
    setPending({ column, width: next });
    props.onResize?.(column, next);
  };
  const sized = (column: TableColumn<Row>) => !column.fixed && width(column) !== undefined;
  // A control of the row's own (its box) does its own thing; anywhere else in the row chooses it.
  const chooseFrom = (event: MouseEvent, row: Row) => {
    if ((event.target as Element).closest("input, button, a, label, select")) return;
    props.onRowChoose?.(row);
  };
  const chooseByKey = (event: KeyboardEvent, row: Row) => {
    if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    props.onRowChoose?.(row);
  };
  const capped = (column: TableColumn<Row>) => !!column.capped && !sized(column);

  // Short of room for a readable name, cells are brief, before the table scrolls (SMALL-13).
  const [tight, setTight] = createSignal(false);
  const columnSet = () => props.columns.map((column) => `${column.id}${sized(column) ? `=${width(column)}` : ""}`).join(",");
  let loose = { columns: "", width: 0 };
  const layoutKey = () => `${props.layoutKey ?? ""}|${columnSet()}|${boxWidth()}|${tight() ? "tight" : ""}`;
  type Held = { key: string; cap: number; widths: Record<string, number> };
  let measured: Held = { key: "", cap: 0, widths: {} };
  const [held, setHeld] = createSignal<Held>(measured);
  const current = () => (held().key === layoutKey() ? held() : undefined);
  const heldWidth = (column: TableColumn<Row>) => {
    const at = current()?.widths[column.id];
    return at && !column.fill && !sized(column) ? `${at}px` : undefined;
  };
  createEffect(
    () => [props.rows, layoutKey(), tight(), columnSet()] as const,
    ([, at, isTight, columns]) => {
      if (!table) return;
      // Watched once it is in the page: a ref runs before the table has a parent.
      if (scroller) resized?.observe(scroller);
      const head = [...table.querySelectorAll<HTMLElement>("thead th")];
      const room0 = scroller?.clientWidth ?? table.clientWidth;
      if (isTight && (loose.columns !== columns || room0 >= loose.width)) {
        setTight(false);
        return;
      }
      const widths = measured.key === at ? { ...measured.widths } : {};
      let fixed = 0;
      for (const cell of head.filter((each) => !each.hasAttribute("data-fill") && !each.hasAttribute("data-capped"))) {
        const measuredWidth = Math.ceil(cell.getBoundingClientRect().width);
        const hold = cell.dataset.column;
        if (hold && !cell.hasAttribute("data-sized")) widths[hold] = Math.max(widths[hold] ?? 0, measuredWidth);
        fixed += Math.max(measuredWidth, widths[hold ?? ""] ?? 0);
      }
      const cappedHeads = head.filter((each) => each.hasAttribute("data-capped"));
      // A cut value's whole width: its text's, and its own inset (a page set in under its parent). An address cut in
      // its middle is two runs of text, each measured whole.
      const textWidth = (cell: HTMLElement | undefined) => {
        const text = cell?.querySelector<HTMLElement>(".cms-truncate");
        if (!text) return 0;
        let sum = 0;
        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          sum += range.getBoundingClientRect().width;
        }
        return sum + parseFloat(getComputedStyle(text).paddingInlineStart);
      };
      const bodyRows = [...table.tBodies[0]!.rows].filter((row) => row.cells.length === head.length);
      const padding = cappedHeads[0] ? parseFloat(getComputedStyle(cappedHeads[0]).paddingInlineStart) + parseFloat(getComputedStyle(cappedHeads[0]).paddingInlineEnd) : 0;
      const lead = head.findIndex((each) => each.hasAttribute("data-fill"));
      if (lead < 0) {
        measured = { key: at, cap: 0, widths };
        setHeld(measured);
        return;
      }
      // The naming column's share, and what it leaves unused when every name is shorter, go to the capped ones. A capped
      // column is never narrower than its heading, which keeps its words and its sort mark whole up to the cap.
      const leadNeed = Math.max(...[head[lead], ...bodyRows.map((row) => row.cells[lead])].map(textWidth)) + padding;
      const room = room0 - fixed;
      const leadMin = Math.max(parseFloat(getComputedStyle(head[lead]!).minInlineSize) || 0, 0);
      const capMin = leadMin / 3;
      const floors = cappedHeads.map((cell) => Math.ceil((cell.querySelector<HTMLElement>(".cms-table-sort") ?? cell.querySelector<HTMLElement>(".cms-truncate"))?.getBoundingClientRect().width ?? 0) + padding);
      if (!isTight && room < leadMin + floors.reduce((sum, floor) => sum + Math.max(capMin + padding, floor), 0)) {
        loose = { columns, width: fixed + leadMin + floors.reduce((sum, floor) => sum + Math.max(capMin + padding, floor), 0) };
        setTight(true);
        return;
      }
      const needs = cappedHeads.map((cell) => {
        const index = head.indexOf(cell);
        return Math.max(...[cell, ...bodyRows.map((row) => row.cells[index])].map(textWidth));
      });
      const capFor = (space: number) => {
        const share = Math.max((space * 2) / (3 + 2 * cappedHeads.length), (space - leadNeed) / Math.max(1, cappedHeads.length));
        return cappedHeads.length === 0 ? 0 : Math.max(capMin, Math.floor(Math.min(share, (space - leadMin) / cappedHeads.length) - padding));
      };
      let cap = capFor(room);
      const over = needs.reduce((sum, need, index) => sum + Math.max(0, floors[index]! - Math.ceil(Math.min(need, cap) + padding)), 0);
      if (over > 0) cap = capFor(room - over);
      cappedHeads.forEach((cell, index) => {
        const name = cell.dataset.column!;
        widths[name] = Math.max(widths[name] ?? 0, Math.ceil(Math.min(needs[index]!, cap) + padding), floors[index]!);
      });
      measured = { key: at, cap, widths };
      setHeld(measured);
    },
  );

  // A column's edge, dragged or moved with the arrow keys (TABLE-4). Double-click or Delete gives the column back its fit.
  const startResize = (event: PointerEvent, column: TableColumn<Row>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    const start = handle.parentElement!.getBoundingClientRect().width;
    const x = event.clientX;
    handle.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent) => setDragged({ column: column.id, width: Math.max(MIN_WIDTH, Math.round(start + moved.clientX - x)) });
    const end = () => {
      handle.removeEventListener("pointermove", move);
      const done = dragged();
      if (done) resizeTo(done.column, done.width);
      setDragged(null);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end, { once: true });
    handle.addEventListener("pointercancel", () => setDragged(null), { once: true });
  };
  const resizeKey = (event: KeyboardEvent, column: TableColumn<Row>) => {
    const now = width(column) ?? Math.round((event.currentTarget as HTMLElement).parentElement!.getBoundingClientRect().width);
    const by = (event.shiftKey ? 4 : 1) * STEP;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      resizeTo(column.id, Math.max(MIN_WIDTH, now + (event.key === "ArrowRight" ? by : -by)));
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      resizeTo(column.id, undefined);
    }
  };

  // Headings and cells are kept by column id, so a focused edge stays focused when the columns are given again.
  const columnById = createMemo(() => new Map(props.columns.map((column) => [column.id, column])));
  const columnIds = createMemo(() => props.columns.map((column) => column.id));
  const ariaSort = (column: TableColumn<Row>) => (!column.sortable ? undefined : props.sort?.column === column.id ? (props.sort.direction === "asc" ? "ascending" : "descending") : "none");
  const span = () => props.columns.length + (props.selection ? 1 : 0);
  const choosable = () => props.rows.filter((row) => props.selection?.selectable?.(row) ?? true);
  const pageChecked = () => choosable().length > 0 && choosable().every((row) => props.selection!.has(props.rowKey(row)));
  const pageSome = () => !pageChecked() && choosable().some((row) => props.selection!.has(props.rowKey(row)));

  return (
    <div class={["cms-table-wrap", "cms-data-table", props.class]}>
      <div class="cms-table-scroll" ref={scroller}>
        <table
          ref={(element) => {
            table = element;
          }}
          class="cms-table"
          data-fit=""
          aria-label={props.label}
          style={{ "--cms-cap": current() ? `${current()!.cap}px` : undefined }}
        >
          <thead>
            <tr>
              <Show when={props.selection}>
                {(selection) => (
                  <th scope="col" class="cms-table-select" data-fit="">
                    <Checkbox aria-label={selection().pageLabel} checked={pageChecked()} indeterminate={pageSome()} onChange={(event) => selection().page(event.currentTarget.checked)} />
                  </th>
                )}
              </Show>
              <For each={columnIds()}>
                {(id) => {
                  const column = () => columnById().get(id)!;
                  return (
                  <th
                    scope="col"
                    class={column().class}
                    data-column={column().id}
                    data-fill={column().fill ? "" : undefined}
                    data-fit={column().fill ? undefined : ""}
                    data-capped={capped(column()) ? "" : undefined}
                    data-sized={sized(column()) ? "" : undefined}
                    style={{ "--cms-col-w": sized(column()) ? `${width(column())}px` : undefined, "min-inline-size": heldWidth(column()) }}
                    aria-sort={ariaSort(column())}
                  >
                    <Show
                      when={column().sortable && props.onSort}
                      fallback={
                        column().hidden ? (
                          <span class="cms-sr-only">{column().header}</span>
                        ) : (
                          <span class="cms-truncate" ref={fullText()}>
                            {column().header}
                          </span>
                        )
                      }
                    >
                      <button type="button" class="cms-table-sort" data-sorted={props.sort?.column === column().id ? "" : undefined} onClick={() => props.onSort!(column().id)}>
                        <span class="cms-truncate" ref={fullText()}>
                          {column().header}
                        </span>
                        <Icon class="cms-table-sort-mark" icon={props.sort?.column !== column().id ? ArrowUpDown : props.sort?.direction === "asc" ? ArrowUp : ArrowDown} size="sm" />
                      </button>
                    </Show>
                    <Show when={props.onResize && !column().fixed && !column().hidden}>
                      <span
                        class="cms-col-resize"
                        role="separator"
                        tabindex="0"
                        aria-orientation="vertical"
                        aria-label={`Width of ${column().header}`}
                        aria-valuemin={MIN_WIDTH}
                        aria-valuenow={width(column()) ?? Math.round(untrack(() => current()?.widths[column().id] ?? 0))}
                        aria-valuetext={width(column()) === undefined ? "Fits its values" : `${width(column())} pixels`}
                        data-dragging={dragged()?.column === column().id ? "" : undefined}
                        onPointerDown={(event) => startResize(event, column())}
                        onDblClick={() => resizeTo(column().id, undefined)}
                        onKeyDown={(event) => resizeKey(event, column())}
                      />
                    </Show>
                  </th>
                  );
                }}
              </For>
            </tr>
          </thead>
          <tbody>
            <For
              each={props.rows}
              fallback={
                <Show when={props.empty}>
                  <tr>
                    <td colspan={span()}>{props.empty}</td>
                  </tr>
                </Show>
              }
            >
              {(row) => (
                <tr
                  {...(props.rowAttrs?.(row) ?? {})}
                  {...(props.onRowChoose ? { tabindex: 0, "data-choose": "", onClick: (event: MouseEvent) => chooseFrom(event, row), onKeyDown: (event: KeyboardEvent) => chooseByKey(event, row) } : {})}
                >
                  <Show when={props.selection}>
                    {(selection) => (
                      <td class="cms-table-select" data-fit="">
                        <Show when={selection().selectable?.(row) ?? true}>
                          <Checkbox aria-label={`Select ${selection().rowLabel(row)}`} checked={selection().has(props.rowKey(row))} onChange={() => selection().toggle(row)} />
                        </Show>
                      </td>
                    )}
                  </Show>
                  <For each={columnIds()}>
                    {(id) => {
                      const column = () => columnById().get(id)!;
                      return (
                      <td
                        class={[column().class, column().cellClass]}
                        data-fill={column().fill ? "" : undefined}
                        data-fit={column().fill ? undefined : ""}
                        data-capped={capped(column()) ? "" : undefined}
                        data-sized={sized(column()) ? "" : undefined}
                        style={{ "--cms-col-w": sized(column()) ? `${width(column())}px` : undefined }}
                      >
                        {column().cell(row, { tight: tight() })}
                      </td>
                      );
                    }}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      {props.footer}
    </div>
  );
}

/** The page sizes every list offers (TABLE-3). */
export const PAGE_SIZES = [25, 50, 100, 200] as const;

/** Which rows of how many are shown, the size of a page, and the way to the pages before and after. */
export function Pager(props: { page: number; size: number; total: number; sizes?: readonly number[]; onPage: (page: number) => void; onSize?: (size: number) => void; sizeLabel?: string }) {
  const last = () => Math.max(1, Math.ceil(props.total / props.size));
  return (
    <div class="cms-pager">
      <span role="status" class="cms-muted">
        {props.total === 0 ? "0" : `${(props.page - 1) * props.size + 1}–${Math.min(props.page * props.size, props.total)}`} of {props.total}
      </span>
      <Show when={props.onSize}>
        <label class="cms-pager-size cms-muted">
          {props.sizeLabel ?? "Rows per page"}
          <Select size="sm" value={String(props.size)} options={(props.sizes ?? PAGE_SIZES).map((size) => ({ value: String(size), label: String(size) }))} onChange={(event) => props.onSize!(Number(event.currentTarget.value))} />
        </label>
      </Show>
      <Show when={last() > 1}>
        <span class="cms-muted">
          Page {props.page} of {last()}
        </span>
      </Show>
      <Button size="sm" icon={ChevronLeft} disabled={props.page <= 1} onClick={() => props.onPage(props.page - 1)}>
        Previous
      </Button>
      <Button size="sm" iconEnd={ChevronRight} disabled={props.page >= last()} onClick={() => props.onPage(props.page + 1)}>
        Next
      </Button>
    </div>
  );
}

/**
 * A list's tools, and in their place while something is selected, what to do with it (SEL-1): the two share one
 * place, as tall as the taller, so nothing below moves. The bar counts what is selected and what of it isn't shown (SEL-2).
 */
export function SelectionBar(props: { count: number; hidden: number; label: string; onClear: () => void; tools: JSX.Element; children: JSX.Element }) {
  return (
    <div class="cms-list-bar" data-selecting={props.count > 0 ? "" : undefined}>
      <div class="cms-list-tools" inert={props.count > 0 ? true : undefined}>
        {props.tools}
      </div>
      <Show when={props.count > 0}>
        <div class="cms-bulk" role="toolbar" aria-label={props.label}>
          <span>
            {props.count} selected{props.hidden > 0 ? `, ${props.hidden} not shown here` : ""}
          </span>
          {props.children}
          <Button size="sm" variant="ghost" onClick={props.onClear}>
            Clear selection
          </Button>
        </div>
      </Show>
    </div>
  );
}
