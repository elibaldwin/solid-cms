import { isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { children as resolve, Show } from "solid-js";

/**
 * A chart card from the live site's older design, which it no longer registers: as there, only the blocks inside it are
 * drawn. Its title, subtitle and sources were never shown.
 */
export default function ChartCard(props: { id?: string; class?: string; children?: JSX.Element }) {
  const inside = resolve(() => props.children);
  return (
    <div id={props.id} class={["uf-chart-card-old", props.class]}>
      <Show when={inside.toArray().length === 0 && isEditing()}>
        <p class="uf-note body-sm">Only the blocks inside a chart card show on the page. Add an image or a chart to it.</p>
      </Show>
      {inside()}
    </div>
  );
}
