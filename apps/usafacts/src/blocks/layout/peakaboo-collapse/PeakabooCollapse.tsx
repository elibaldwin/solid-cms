import { editable, isEditing } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { Show } from "solid-js";

/**
 * Text in a short box that fades out at its foot. From lg up the box is tall and scrolls, and the fade goes once the
 * end is reached. Below lg its Show more opens the Content Modal whose id it names, with no script; with no modal named,
 * the box scrolls there too.
 */
export default function PeakabooCollapse(props: { text?: RichTextValue; contentModalId?: string; id?: string; class?: string }) {
  const modal = () => props.contentModalId?.trim() || undefined;
  return (
    <div id={props.id} class={["uf-peek", props.class]} data-modal={modal() ? "" : undefined}>
      <div class="uf-peek-box">
        <div class="uf-peek-scroll uf-rich-text" data-cms-edit={editable("text")}>
          <RichText doc={props.text} />
        </div>
        <span class="uf-peek-fade" aria-hidden="true" />
      </div>
      <Show when={modal()}>
        <button type="button" class="uf-btn uf-peek-more" data-look="outline" command={isEditing() ? undefined : "show-modal"} commandfor={isEditing() ? undefined : modal()} aria-haspopup="dialog">
          Show more
        </button>
      </Show>
    </div>
  );
}
