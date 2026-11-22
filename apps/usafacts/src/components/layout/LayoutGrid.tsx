import { isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";

/**
 * The live site's layout grid (HOME-3), the answer page's too: 4 columns on a phone, 8 from md and 12 from lg, at most
 * the container's width, inside the page's margins. Its grid items say which columns they take at each width.
 */
export default function LayoutGrid(props: { showGridOverlay?: boolean; children?: JSX.Element; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-layout", props.class]}>
      <div class="uf-layout-grid">
        {props.children}
        <Show when={props.showGridOverlay && isEditing()}>
          <div class="uf-layout-overlay" aria-hidden="true">
            <For each={Array.from({ length: 12 })}>{() => <span />}</For>
          </div>
        </Show>
      </div>
    </div>
  );
}
