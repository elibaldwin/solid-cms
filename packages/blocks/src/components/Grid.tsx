import type { JSX } from "@solidjs/web";
import { vars } from "../vars";

/** A fixed number of equal columns. Change the number per breakpoint in the style editor's Layout section. */
export default function Grid(props: { columns?: number; gap?: string; children: JSX.Element; class?: string; id?: string }) {
  return (
    <div id={props.id} class={["cms-grid", props.class]} style={vars({ "--cms-columns": props.columns ? String(props.columns) : undefined, "--cms-gap": props.gap })}>
      {props.children}
    </div>
  );
}
