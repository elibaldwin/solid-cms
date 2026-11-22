import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";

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
 * question for something else, and each goes to its page. No script: a disclosure element. With no list, the title.
 */
export default function TitlePicker(props: { titleHtml?: string; title?: string; groups: readonly PickGroup[]; label: string }): JSX.Element {
  const parts = () => titleParts(props.titleHtml);
  return (
    <Show when={parts() && props.groups.length > 0} fallback={props.title}>
      {parts()!.before}
      <details class="uf-picker">
        <summary>
          {parts()!.picked}
          <span class="uf-picker-caret" aria-hidden="true" />
        </summary>
        <PickerPanel groups={props.groups} label={props.label} />
      </details>
      {parts()!.after}
    </Show>
  );
}

/** The few entities a stored title uses, as text. */
function unescape(html: string): string {
  return html.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">");
}
