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
export function PickerPanel(props: { groups: readonly PickGroup[]; label: string }): JSX.Element {
  return (
    <nav class="uf-picker-panel" aria-label={props.label}>
      <For each={props.groups}>
        {(group) => (
          <section>
            <Show when={group.kind}>
              <h2 class="uf-picker-kind">{group.kind}</h2>
            </Show>
            <ul>
              <For each={group.items}>
                {(item) => (
                  <li>
                    <a href={item.path}>{item.name}</a>
                  </li>
                )}
              </For>
            </ul>
          </section>
        )}
      </For>
    </nav>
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
  // The picked words as the live title draws them (picker-title.tsx), shaded and underlined: the words before the last
  // wrap as the title's text does, and the last word is held to the chevron. A button is laid out whole, so only the
  // last word and the chevron are the button; the words before it are its label, which opens the list too.
  const words = () => parts()!.picked.trim().split(" ");
  return (
    <Show when={parts() && props.groups.length > 0} fallback={props.title}>
      {parts()!.before}
      <Show when={words().length > 1}>
        <label for={trigger} class="uf-picker uf-picker-words">
          <span class="uf-picker-underline">{words().slice(0, -1).join(" ")} </span>
        </label>
      </Show>
      <button id={trigger} type="button" class="uf-picker uf-picker-last" command="show-modal" commandfor={sheet} aria-haspopup="dialog" aria-label={props.label}>
        <span class="uf-picker-underline">{words().at(-1)}</span>
        <Icon name="arrow-up-22" class="uf-picker-chevron" />
      </button>
      <dialog id={sheet} class="uf-modal uf-picker-sheet" data-side="right" closedby="any" aria-label={props.label}>
        <div class="uf-modal-head">
          <span />
          <button type="button" class="uf-modal-close" command="close" commandfor={sheet} aria-label="Close">
            <Icon name="close-16" />
          </button>
        </div>
        <div class="uf-modal-main">
          <div class="uf-modal-body">
            <PickerPanel groups={props.groups} label={props.label} />
          </div>
        </div>
      </dialog>
      {parts()!.after}
    </Show>
  );
}

/** The few entities a stored title uses, as text. */
function unescape(html: string): string {
  return html.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">");
}
