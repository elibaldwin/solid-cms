import { isEditing } from "@cms/solid/edit";
import { Show } from "solid-js";

/**
 * Where Builder placed a symbol the export doesn't have (MAP-5). There is nothing to draw, on the page or in the
 * editor, which says so.
 */
export default function MissingSymbol(props: { symbol?: string; id?: string; class?: string }) {
  return (
    <Show when={isEditing()}>
      <p id={props.id} class={["uf-note body-sm", props.class]}>
        A symbol the import didn't have{props.symbol ? ` (${props.symbol})` : ""}. Nothing shows here on the page.
      </p>
    </Show>
  );
}
