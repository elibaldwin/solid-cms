import { isEditing } from "@cms/solid/edit";
import { dynamic, type JSX } from "@solidjs/web";
import { For, omit, Show } from "solid-js";

type Wrapper = "div" | "section" | "header" | "footer" | "main" | "aside" | "summary";

export type LayoutGridProps = Omit<JSX.HTMLAttributes<HTMLElement>, "class"> & {
  /** The wrapper's element; a div, as live's, unless the part is a section, a header or another landmark. */
  as?: Wrapper;
  /** On the wrapper, as live's className. */
  class?: JSX.HTMLAttributes<HTMLElement>["class"];
  /** On the grid, as live's layoutGridClassName. */
  gridClass?: JSX.HTMLAttributes<HTMLElement>["class"];
  showGridOverlay?: boolean;
};

/**
 * The live site's layout grid (GRID-1): a wrapper with the page's margins around a grid of 4 columns on a phone, 8
 * from md and 12 from lg, at most the container's width. Its items say which columns they take at each width.
 */
export function LayoutGrid(props: LayoutGridProps) {
  const rest = omit(props, "as", "class", "gridClass", "showGridOverlay", "children");
  const Tag = dynamic(() => props.as ?? "div");
  return (
    <Tag {...rest} class={["uf-layout", props.class]}>
      <div class={["uf-layout-grid", props.gridClass]}>
        {props.children}
        <Show when={props.showGridOverlay && isEditing()}>
          <div class="uf-layout-overlay" aria-hidden="true">
            <For each={Array.from({ length: 12 })}>{() => <span />}</For>
          </div>
        </Show>
      </div>
    </Tag>
  );
}

/** The LayoutGrid block. */
export default function LayoutGridBlock(props: { showGridOverlay?: boolean; children?: JSX.Element; id?: string; class?: string }) {
  return (
    <LayoutGrid id={props.id} class={props.class} showGridOverlay={props.showGridOverlay}>
      {props.children}
    </LayoutGrid>
  );
}
