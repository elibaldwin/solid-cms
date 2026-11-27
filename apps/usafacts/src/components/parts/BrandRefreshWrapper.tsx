import { isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { children as resolve, Show } from "solid-js";

/**
 * A wrapper the live site used while it changed design: its blocks showed with the new design, which is now the only
 * one, unless they were marked for the old one alone. The live site no longer registers it.
 */
export default function BrandRefreshWrapper(props: { showWithBrandRefresh?: boolean; id?: string; class?: string; children?: JSX.Element }) {
  const inside = resolve(() => props.children);
  const shown = () => props.showWithBrandRefresh !== false;
  return (
    <>
      <Show when={isEditing() && (!shown() || inside.toArray().length === 0)}>
        <p id={props.id} class={["uf-note body-sm", props.class]}>
          {shown() ? "Add blocks to this wrapper: they show on the page." : "This wrapper's blocks were for the old design, so they don't show on the page."}
        </p>
      </Show>
      <Show when={shown()}>
        <div id={props.id} class={props.class}>
          {inside()}
        </div>
      </Show>
    </>
  );
}
