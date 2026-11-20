import type { JSX } from "@solidjs/web";
import { vars } from "../vars";

/** Up to a number of equal columns, which become fewer as the space narrows instead of squeezing. */
export default function Columns(props: { columns?: number; minWidth?: string; gap?: string; children: JSX.Element; class?: string; id?: string }) {
  return (
    <div id={props.id} class={["cms-columns", props.class]} style={vars({ "--cms-columns": props.columns ? String(props.columns) : undefined, "--cms-min": props.minWidth, "--cms-gap": props.gap })}>
      {props.children}
    </div>
  );
}
