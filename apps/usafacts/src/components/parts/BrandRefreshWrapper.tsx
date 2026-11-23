import { isEditing } from "@cms/solid/edit";
import { Show } from "solid-js";

/**
 * A wrapper for the live site's change of design. The live site no longer has it, and it holds no blocks in the
 * export: there is nothing to draw. The editor says so.
 */
export default function BrandRefreshWrapper(props: { id?: string; class?: string }) {
  return (
    <Show when={isEditing()}>
      <p id={props.id} class={["uf-note", props.class]}>
        A wrapper for the live site's design change, with no blocks in it. Nothing shows here on the page.
      </p>
    </Show>
  );
}
