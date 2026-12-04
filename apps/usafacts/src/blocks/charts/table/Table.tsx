import { isEditing } from "@cms/solid/edit";
import { Icon } from "../../../icons/Icon";
import { createMemo, createSignal, createUniqueId, For, Show, snapshot } from "solid-js";
import Sources, { uniqueSources } from "../Sources";
import { publicHref } from "../../../shared/links";

type Cell = string | number;
interface Row {
  title?: string;
  value?: Cell | null;
  details?: string;
  additionalValues?: (Cell | null)[] | null;
  href?: string;
}
interface Tab {
  tabTitle?: string;
  tabDescription?: string;
  headers?: string[] | null;
  rows?: Row[];
  sources?: unknown;
  isNumbered?: boolean;
}
interface Content {
  title?: string;
  subtitle?: string;
  tabs?: Tab[];
}
interface Place {
  path?: string;
  geoLocation?: { name?: string; displayName?: string; displayNameAbbreviated?: string; alternateNames?: readonly string[] | null };
}

const normal = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");

/** The pages a cell can link to, by each name it may spell its place with (PICK-1): the page's sibling locations. */
export function placeLinks(siblings: unknown): Map<string, string> {
  const links = new Map<string, string>();
  for (const place of (siblings as { items?: Place[] } | undefined)?.items ?? []) {
    if (!place.path) continue;
    // Its other names too: a place merged into this one by the import (IMP-7) is found by the names it had.
    for (const name of [place.geoLocation?.name, place.geoLocation?.displayName, place.geoLocation?.displayNameAbbreviated, ...(place.geoLocation?.alternateNames ?? [])]) {
      if (name?.trim() && !links.has(normal(name))) links.set(normal(name), place.path);
    }
  }
  return links;
}

/** A table's tabs with the rows that can be shown: a title and a value. A tab with none is left out. */
export function shownTabs(content: Content | undefined): (Tab & { rows: Row[] })[] {
  return (content?.tabs ?? [])
    .map((tab) => ({ ...tab, rows: (tab.rows ?? []).filter((row) => Boolean(row.title?.trim()) && row.value !== undefined && row.value !== null) }))
    .filter((tab) => tab.rows.length > 0);
}

/**
 * A ranked table (PICK-1's row links): its tabs, each with its rows, the first maxRows shown and the rest behind "See
 * all", its sources, and a row's details under its title. A row or value naming one of the question's other places links
 * to its page. No script: the tabs are a radio group and "See all" a checkbox, which the stylesheet reads. Sorting by a
 * column is left out (COMP-3).
 */
export default function Table(props: { tableContent?: unknown; maxRows?: number; siblings?: unknown; id?: string; class?: string }) {
  const group = createUniqueId();
  // An edit replaces the table's JSON whole: a plain copy taken on each one, so nothing subscribes to each cell (WIDE-1).
  const content = createMemo(() => snapshot(props.tableContent) as Content | undefined);
  const tabs = createMemo(() => shownTabs(content()));
  // The places are other entries, which the page editor can't change: a plain copy, so nothing subscribes to each (WIDE-1).
  const links = createMemo(() => placeLinks(snapshot(props.siblings)));
  const maxRows = () => (props.maxRows && props.maxRows > 0 ? props.maxRows : 10);
  const digits = () => String(Math.max(...tabs().map((tab) => tab.rows.length), 1)).length;
  const linkOf = (text: Cell | null | undefined) => (text === undefined || text === null ? undefined : links().get(normal(String(text))));
  const cell = (text: Cell | null | undefined) => (
    <Show when={linkOf(text)} fallback={text ?? ""}>
      {(href) => <a href={publicHref(href())}>{text}</a>}
    </Show>
  );
  // A row's name as the live table draws it (table.tsx, splitLastWord): its last word kept with what follows it.
  const named = (text: Cell | null | undefined) => {
    const words = typeof text === "string" ? text.trim().split(/\s+/) : [];
    if (words.length === 0) return cell(text);
    const split = (
      <>
        {words.length > 1 ? words.slice(0, -1).join(" ") : words[0]}
        {"\xa0"}
        <span class="uf-table-last">{words.length > 1 ? words.at(-1) : ""}</span>
      </>
    );
    return (
      <Show when={linkOf(text)} fallback={split}>
        {(href) => <a href={publicHref(href())}>{split}</a>}
      </Show>
    );
  };
  return (
    <Show
      when={content()?.title?.trim() && tabs().length > 0}
      fallback={
        <Show when={isEditing()}>
          <p id={props.id} class="uf-note body-sm">This table needs a title and at least one tab with rows.</p>
        </Show>
      }
    >
      <div id={props.id} class={["uf-table", props.class]} style={{ "--digits": digits() }}>
        <h2 class="uf-table-title display-3">{content()!.title}</h2>
        <Show when={content()!.subtitle}>
          <p class="uf-table-intro body-lg">{content()!.subtitle}</p>
        </Show>
        <For each={tabs()}>
          {(tab, index) => (
            <Show when={tab.tabDescription?.trim()}>
              <p class="uf-table-intro body-lg" data-tab={index()}>
                {tab.tabDescription}
              </p>
            </Show>
          )}
        </For>
        <Show when={tabs().length > 1}>
          <div class="uf-table-tabs" role="radiogroup" aria-label={`${content()!.title}: show`}>
            <For each={tabs()}>
              {(tab, index) => (
                <label class="uf-table-tab body-sm">
                  <input type="radio" name={group} value={String(index())} checked={index() === 0} class="uf-visually-hidden" />
                  {tab.tabTitle}
                </label>
              )}
            </For>
          </div>
        </Show>
        <For each={tabs()}>
          {(tab, index) => {
            const numbered = () => tab.isNumbered !== false;
            const columns = () => Math.max(2, ...tab.rows.map((row) => 2 + (row.additionalValues?.length ?? 0)));
            const extra = () => Array.from({ length: columns() - 2 }, (_, at) => at);
            // In the editor, the rows past maxRows are drawn once "See all" is opened: a table can have thousands (AUTHOR-2).
            const [opened, setOpened] = createSignal(false);
            const drawn = createMemo(() => (opened() || !isEditing() ? tab.rows : tab.rows.slice(0, maxRows())));
            return (
              <div class="uf-table-panel" data-tab={tabs().length > 1 ? index() : undefined} data-numbered={numbered() ? "" : undefined} data-wide={columns() > 2 ? "" : undefined} style={{ "--extra": columns() - 2, "--columns": columns() }}>
                <table class="uf-table-grid body-lg">
                  <caption class="uf-visually-hidden">{tabs().length > 1 ? `${content()!.title}: ${tab.tabTitle}` : content()!.title}</caption>
                  <Show when={tab.headers?.some((header) => header?.trim())}>
                    <thead>
                      <tr class="uf-table-row headlines-s">
                        <For each={Array.from({ length: columns() }, (_, at) => at)}>{(at) => <th scope="col">{tab.headers?.[at] ?? ""}</th>}</For>
                      </tr>
                    </thead>
                  </Show>
                  <tbody>
                    <For each={drawn()}>
                      {(row, at) => (
                        <tr class="uf-table-row headlines-s" data-more={at() >= maxRows() ? "" : undefined}>
                          <Show when={numbered()}>
                            <td class="uf-table-rank">{at() + 1}.</td>
                          </Show>
                          <th scope="row" class="uf-table-name" data-one-word={typeof row.title === "string" && row.title.trim().split(/\s+/).length <= 2 ? "" : undefined}>
                            <Show when={row.details?.trim()} fallback={named(row.title)}>
                              <details class="uf-table-details">
                                <summary>
                                  <span class="uf-table-held">
                                    {named(row.title)}
                                    <Icon name="arrow-down-inline" class="uf-table-caret" />
                                  </span>
                                </summary>
                                <p class="body-xs">{row.details}</p>
                              </details>
                            </Show>
                          </th>
                          <td>{cell(row.value)}</td>
                          <For each={extra()}>{(column) => <td>{cell(row.additionalValues?.[column])}</td>}</For>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
                <Show when={uniqueSources(tab.sources).length > 0}>
                  <div class="uf-table-sources">
                    <Sources sources={uniqueSources(tab.sources)} />
                  </div>
                </Show>
                <Show when={tab.rows.length > maxRows()}>
                  <label class="uf-table-more body-md">
                    <input type="checkbox" class="uf-visually-hidden" onChange={() => setOpened(true)} />
                    <span class="uf-table-more-all">See all ({tab.rows.length})</span>
                    <span class="uf-table-more-less">See less</span>
                  </label>
                </Show>
              </div>
            );
          }}
        </For>
      </div>
    </Show>
  );
}
