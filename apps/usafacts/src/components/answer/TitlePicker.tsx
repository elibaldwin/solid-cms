import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import { Icon } from "../../icons/Icon";

/** A list in a picker: its heading, when the list is grouped, and the pages it goes to. */
export interface PickGroup {
  kind?: string;
  items: { name: string; path: string }[];
}

/** The stored title around its picked part, the span the site marks `page-selector`, as text. */
export function titleParts(titleHtml: string | undefined): { before: string; picked: string; after: string } | undefined {
  const match = /^(.*?)<span id=['"]page-selector['"]>(.*?)<\/span>(.*)$/s.exec(titleHtml ?? "");
  return match ? { before: unescape(match[1]!), picked: unescape(match[2]!), after: unescape(match[3]!) } : undefined;
}

/** A picker's list, each item a link to its page, under its group's heading. */
export function PickerPanel(props: { groups: readonly PickGroup[]; label: string; current?: string }): JSX.Element {
  // The live picker (picker-search-modal.tsx): each group a section that folds under its name, each choice a row over a
  // hairline, the current one checked and the others showing an arrow under the pointer.
  return (
    <nav class="uf-picker-panel" aria-label={props.label}>
      <For each={props.groups}>
        {(group) => (
          <details class="uf-picker-group" open>
            <summary class="uf-picker-kind">
              {group.kind || "All"}
              <Icon name="arrow-up-inline" class="uf-picker-fold" />
            </summary>
            <ul>
              <For each={group.items}>
                {(item) => (
                  <li>
                    <a href={item.path} aria-current={item.name === props.current ? "page" : undefined}>
                      <span>{item.name}</span>
                      <Show when={item.name === props.current} fallback={<Icon name="arrow-right-16" class="uf-picker-go" />}>
                        <Icon name="checkmark-16" />
                      </Show>
                    </a>
                  </li>
                )}
              </For>
            </ul>
          </details>
        )}
      </For>
    </nav>
  );
}

/**
 * The live picker's dialog (picker-search-modal.tsx): the left panel, its close ring, back and search, and the list.
 * The title's picker and the location card open the same one.
 */
export function PickerSheet(props: { id: string; groups: readonly PickGroup[]; label: string; current?: string; hint?: string }): JSX.Element {
  return (
    <dialog id={props.id} class="uf-modal uf-picker-sheet" data-side="left" data-size="panel" closedby="any" aria-label={props.label}>
      <div class="uf-modal-head uf-picker-head">
        <span />
        <button type="button" class="uf-modal-close" data-look="ring" command="close" commandfor={props.id} aria-label="Close">
          <Icon name="close-16" />
        </button>
      </div>
      <div class="uf-picker-top">
        <button type="button" class="uf-picker-back" command="close" commandfor={props.id} aria-label="Back">
          <Icon name="arrow-left-22" />
        </button>
        <label class="uf-picker-search">
          <Icon name="search-22" />
          <input type="text" size={1} placeholder={props.hint || searchHint(props.groups)} aria-label="Search" />
        </label>
      </div>
      <div class="uf-modal-main">
        <div class="uf-modal-body uf-picker-body">
          <PickerPanel groups={props.groups} label={props.label} current={props.current} />
        </div>
      </div>
    </dialog>
  );
}

/**
 * A title with its picked part as a picker (PICK-1, PICK-2): the part opens a list of the pages that answer the same
 * question for something else, and each goes to its page. No script: a button that opens the list in a sheet from the
 * right, as the live title opens its dialog, so the title stays one run of text. With no list, the title.
 */

export default function TitlePicker(props: { titleHtml?: string; title?: string; groups: readonly PickGroup[]; label: string }): JSX.Element {
  const parts = () => titleParts(props.titleHtml);
  const id = createUniqueId();
  const sheet = `uf-pick-${id}`;
  const trigger = `uf-pick-open-${id}`;
  // The picked words as the live title draws them (picker-title.tsx): one phrase, shaded and underlined as one run of
  // text, the words before the last wrapping as the title's do and the last word held to the chevron. A button is laid
  // out whole, so the phrase is the button's label, which opens the list too, and the button is the chevron.
  const words = () => parts()!.picked.trim().split(" ");
  return (
    <Show when={parts() && props.groups.length > 0} fallback={props.title}>
      {parts()!.before}
      <label for={trigger} class="uf-picker">
        <Show when={words().length > 1}>
          <span class="uf-picker-underline">{words().slice(0, -1).join(" ")} </span>
        </Show>
        <span class="uf-picker-last">
          <span class="uf-picker-underline">{words().at(-1)}</span>
          <button id={trigger} type="button" class="uf-picker-open" command="show-modal" commandfor={sheet} aria-haspopup="dialog" aria-label={props.label}>
            <Icon name="arrow-up-22" class="uf-picker-chevron" />
          </button>
        </span>
      </label>
      <PickerSheet id={sheet} groups={props.groups} label={props.label} current={parts()!.picked.trim()} />
      {parts()!.after}
    </Show>
  );
}

/** What the search field asks for: the kind of choice the list holds, as the live field's placeholder names it. */
function searchHint(groups: readonly PickGroup[]): string {
  const kind = groups.findLast((group) => group.kind && group.kind !== "Top locations")?.kind;
  return kind ? kind[0]!.toUpperCase() + kind.slice(1) : "Search";
}

/** The few entities a stored title uses, as text. */
function unescape(html: string): string {
  return html.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">");
}
