import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import { Icon } from "../../icons/Icon";
import { PICKER_SCRIPT, scriptJson, type PlaceBlock } from "./places";

/** A choice in a picker's list: the name its row shows, its page, and a line under the name. */
export interface PickItem {
  name: string;
  path: string;
  sub?: string;
}
/** A section of a picker's list: its heading, its choices, how many of its kind there are in all, and whether it starts open. */
export interface PickGroup {
  kind?: string;
  items: PickItem[];
  total?: number;
  open?: boolean;
}
/** What the panel says when nothing matches: its first words, set apart, and the rest. */
export interface PickMissing {
  lead: string;
  rest: string;
}

/** The stored title around its picked part, the span the site marks `page-selector`, as text. */
export function titleParts(titleHtml: string | undefined): { before: string; picked: string; after: string } | undefined {
  const match = /^(.*?)<span id=['"]page-selector['"]>(.*?)<\/span>(.*)$/s.exec(titleHtml ?? "");
  return match ? { before: unescape(match[1]!), picked: unescape(match[2]!), after: unescape(match[3]!) } : undefined;
}

const capital = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

function PickRow(props: { item: PickItem; current?: string }): JSX.Element {
  const here = () => props.item.name === props.current;
  return (
    <li>
      <a href={props.item.path} aria-current={here() ? "page" : undefined}>
        <span class="uf-picker-name">
          <span class="uf-picker-label">{props.item.name}</span>
          <Show when={props.item.sub}>
            <span class="uf-picker-sub body-sm">{props.item.sub}</span>
          </Show>
        </span>
        <Show when={here()} fallback={<Icon name="arrow-right-16" class="uf-picker-go" />}>
          <Icon name="checkmark-16" />
        </Show>
      </a>
    </li>
  );
}

/**
 * A picker's first list (PLACES-1), each choice a link to its page, under its section's heading. A section that holds
 * fewer than its kind's total says how many there are and that the search finds them, where there is a search.
 */
export function PickerPanel(props: { groups: readonly PickGroup[]; label: string; current?: string }): JSX.Element {
  // The live picker (picker-search-modal.tsx): each group a section that folds under its name, each choice a row over a
  // hairline, the current one checked and the others showing an arrow under the pointer.
  return (
    <nav class="uf-picker-panel body-md" aria-label={props.label}>
      <For each={props.groups}>
        {(group) => (
          <details class="uf-picker-group" open={group.open ?? true}>
            <summary class="uf-picker-kind body-md">
              {capital(group.kind || "All")}
              <Icon name="arrow-up-inline" class="uf-picker-fold" />
            </summary>
            <ul>
              <For each={group.items}>{(item) => <PickRow item={item} current={props.current} />}</For>
            </ul>
            <Show when={(group.total ?? 0) > group.items.length}>
              <p class="uf-picker-note body-sm" data-script-only hidden>
                <span class="uf-picker-note-lead">Looking for another {group.kind}? </span>
                We have {group.total} {group.kind} pages—use the search bar to find yours!
              </p>
            </Show>
          </details>
        )}
      </For>
    </nav>
  );
}

const hashOf = (text: string) => {
  let hash = 0;
  for (let at = 0; at < text.length; at++) hash = (Math.imul(hash, 31) + text.charCodeAt(at)) | 0;
  return (hash >>> 0).toString(36);
};

/**
 * The live picker's dialog (picker-search-modal.tsx): the left panel, its close ring, back and search, and the list.
 * The title's picker and the location card open the same one. With script, typing in its field (PLACES-2) draws a row
 * for each match, from the question's places (`places`) or, in a short list, from its own rows; without script the
 * field isn't offered (PLACES-4). A page carries the places and the script once.
 */
export function PickerSheet(props: { id: string; groups: readonly PickGroup[]; label: string; current?: string; hint?: string; places?: PlaceBlock; missing?: PickMissing; motion?: "seo" }): JSX.Element {
  const data = () => (props.places ? scriptJson(props.places) : undefined);
  const dataId = () => (data() ? `uf-places-${hashOf(data()!)}` : undefined);
  const missing = () => props.missing ?? { lead: "Sorry, nothing in this list matches", rest: ". Try another name." };
  return (
    <dialog id={props.id} class="uf-modal uf-picker-sheet" data-side="left" data-size="panel" closedby="any" aria-label={props.label} data-places={dataId()} data-motion={props.motion}>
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
        <label class="uf-picker-search" data-script-only hidden>
          <Icon name="search-22" />
          <input class="body-md" type="text" size={1} placeholder={props.hint || searchHint(props.groups)} aria-label="Search" autocomplete="off" />
        </label>
      </div>
      <div class="uf-modal-main">
        <div class="uf-modal-body uf-picker-body">
          <PickerPanel groups={props.groups} label={props.label} current={props.current} />
          <div class="uf-picker-results" hidden>
            <nav class="uf-picker-panel body-md" aria-label="Matches">
              <ul />
            </nav>
            <p class="uf-picker-overflow body-sm" data-rest=" more match. Type more of the name to narrow the list." hidden />
            <p class="uf-picker-none body-sm" hidden>
              <Icon name="globe-16" />
              <span>
                <span class="uf-picker-note-lead">{missing().lead}</span>
                {missing().rest}
              </span>
            </p>
          </div>
          <ul class="uf-picker-model" hidden>
            <li>
              <a href={props.groups[0]?.items[0]?.path ?? "/"}>
                <span class="uf-picker-name">
                  <span class="uf-picker-label" />
                  <span class="uf-picker-sub body-sm" />
                </span>
                <Icon name="arrow-right-16" class="uf-picker-go" />
              </a>
            </li>
          </ul>
        </div>
      </div>
      <Show when={data()}>
        {/* oxlint-disable-next-line solid/no-innerhtml -- JSON with <, > and & escaped. */}
        <script type="application/json" id={dataId()} data-once={dataId()} innerHTML={data()} />
      </Show>
      {/* oxlint-disable-next-line solid/no-innerhtml -- the app's own script. */}
      <script data-once="uf-picker-script" innerHTML={PICKER_SCRIPT} />
    </dialog>
  );
}

/**
 * A title with its picked part as a picker (PICK-1, PICK-2): the part opens a list of the pages that answer the same
 * question for something else, and each goes to its page. No script: a button that opens the list in a sheet from the
 * right, as the live title opens its dialog, so the title stays one run of text. With no list, the title.
 */

export default function TitlePicker(props: { titleHtml?: string; title?: string; groups: readonly PickGroup[]; label: string; hint?: string; places?: PlaceBlock; missing?: PickMissing }): JSX.Element {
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
      <PickerSheet id={sheet} groups={props.groups} label={props.label} current={parts()!.picked.trim()} hint={props.hint} places={props.places} missing={props.missing} motion="seo" />
      {parts()!.after}
    </Show>
  );
}

/** What the search field asks for: the kind of choice the list holds, as the live field's placeholder names it. */
function searchHint(groups: readonly PickGroup[]): string {
  const kind = groups.findLast((group) => group.kind)?.kind;
  return kind ? kind[0]!.toUpperCase() + kind.slice(1) : "Search";
}

/** The few entities a stored title uses, as text. */
function unescape(html: string): string {
  return html.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">");
}
