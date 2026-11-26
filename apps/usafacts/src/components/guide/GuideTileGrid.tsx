import type { JSX } from "@solidjs/web";

/**
 * Guide tiles on the layout grid: one column on a phone, two from md and three from lg, each tile spanning as many
 * as its size asks. With the horizontal layout, they scroll sideways below md instead of stacking.
 */
export default function GuideTileGrid(props: { useHorizontalMobileLayout?: boolean; id?: string; class?: string; children?: JSX.Element }) {
  return (
    <div id={props.id} class={["uf-grid uf-guide-tile-grid", props.class]}>
      <div class="uf-guide-tiles" data-scroll={props.useHorizontalMobileLayout ? "" : undefined}>
        {props.children}
      </div>
    </div>
  );
}
