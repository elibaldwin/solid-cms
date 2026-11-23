import type { JSX } from "@solidjs/web";

/** Linked tiles, one under another: the live site no longer registers it, so it draws the blocks inside it and nothing of its own. */
export default function LinkedTilesSection(props: { id?: string; class?: string; children?: JSX.Element }) {
  return (
    <div id={props.id} class={["uf-linked-tiles", props.class]}>
      {props.children}
    </div>
  );
}
