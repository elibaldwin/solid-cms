import type { JSX } from "@solidjs/web";
import { GridItem } from "../grid-item/GridItem";
import { LayoutGrid } from "../layout-grid/LayoutGrid";

/**
 * Guide tiles on the layout grid, as live's: one column on a phone, two from md and three from lg, each tile spanning
 * as many as its size asks. With the horizontal layout, they scroll sideways below md instead of stacking.
 */
export default function GuideTileGrid(props: { useHorizontalMobileLayout?: boolean; id?: string; class?: string; children?: JSX.Element }) {
  return (
    <LayoutGrid id={props.id} class={["uf-guide-tile-grid", props.class]}>
      <GridItem>
        <div class="uf-guide-tiles" data-scroll={props.useHorizontalMobileLayout ? "" : undefined}>
          {props.children}
        </div>
      </GridItem>
    </LayoutGrid>
  );
}
