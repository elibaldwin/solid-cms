import type { JSX } from "@solidjs/web";

/** Blocks kept together. The live site tags their link clicks for analytics, which isn't sent here (QUIET-2). */
export default function Group(props: { children?: JSX.Element; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-group", props.class]}>
      {props.children}
    </div>
  );
}
