import { editable, isEditing } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { For, Show } from "solid-js";

interface Item {
  title?: string;
  content?: RichTextValue;
}

/** Questions that each open to their answer: a disclosure element per item, so no script. The editor keeps them open, so a title can be typed into. */
export default function AccordionList(props: { items?: Item[]; id?: string }) {
  return (
    <div id={props.id} class="uf-dropdowns">
      <For each={props.items ?? []}>
        {(item, index) => (
          <Show when={item.title || item.content}>
            <details class="uf-dropdown" open={isEditing() || undefined}>
              <summary onClick={(event) => isEditing() && event.preventDefault()}>
                <span class="uf-dropdown-row">
                  <span class="uf-dropdown-title" data-cms-edit={editable(`items.${index()}.title`)}>
                    {item.title}
                  </span>
                  <svg class="uf-dropdown-caret" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" stroke-width="1.5" />
                  </svg>
                </span>
              </summary>
              <div class="uf-dropdown-body uf-rich-text" data-cms-edit={editable(`items.${index()}.content`)}>
                <RichText doc={item.content} />
              </div>
            </details>
          </Show>
        )}
      </For>
    </div>
  );
}
