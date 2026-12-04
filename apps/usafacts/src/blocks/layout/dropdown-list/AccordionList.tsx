import { editable, isEditing } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { For, Show } from "solid-js";
import { Icon } from "../../../icons/Icon";

interface Item {
  title?: string;
  content?: RichTextValue;
}

/** Questions that each open to their answer: a disclosure element per item, so no script. The editor keeps them open, so a title can be typed into. */
export default function AccordionList(props: { items?: Item[]; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-dropdowns", props.class]}>
      <For each={props.items ?? []}>
        {(item, index) => (
          <Show when={item.title || item.content}>
            <details class="uf-dropdown" open={isEditing() || undefined}>
              <summary onClick={(event) => isEditing() && event.preventDefault()}>
                <span class="uf-dropdown-row">
                  <span class="uf-dropdown-title body-lg" data-cms-edit={editable(`items.${index()}.title`)}>
                    {item.title}
                  </span>
                  <Icon name="arrow-up-16" class="uf-dropdown-caret" />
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
