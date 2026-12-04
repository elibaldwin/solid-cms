import { PageIsland, shared } from "@cms/solid";
import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import { Icon } from "../../icons/Icon";
import { islands } from "../../islands";
import type { PickMissing } from "./Picker";
import type { PlaceBlock } from "./places";

export type { PickMissing } from "./Picker";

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

const DEFAULT_MISSING: PickMissing = { lead: "Sorry, nothing in this list matches", rest: ". Try another name." };

/**
 * The live picker's dialog (picker-search-modal.tsx), which the title's picker and the location card open: the Picker
 * island (ISLAND-3), its first list drawn here as its static children, and the question's places given to it as a
 * value the page holds once, however many pickers draw them (ISLAND-2).
 */
export function PickerSheet(props: { id: string; groups: readonly PickGroup[]; label: string; current?: string; hint?: string; places?: PlaceBlock; missing?: PickMissing; motion?: "seo" }): JSX.Element {
  const values = {
    get id() {
      return props.id;
    },
    get label() {
      return props.label;
    },
    get hint() {
      return props.hint || searchHint(props.groups);
    },
    get places() {
      return props.places ? shared("places", props.places) : undefined;
    },
    get missing() {
      return props.missing ?? DEFAULT_MISSING;
    },
    get motion() {
      return props.motion;
    },
  };
  return (
    <PageIsland id={props.id} type="Picker" impl={islands.Picker as never} props={values}>
      <PickerPanel groups={props.groups} label={props.label} current={props.current} />
    </PageIsland>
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
