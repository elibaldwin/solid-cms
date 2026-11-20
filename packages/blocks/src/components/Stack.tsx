import type { JSX } from "@solidjs/web";
import { vars } from "../vars";

/** Children one after another, down or across, with a gap from the spacing scale. */
export default function Stack(props: { direction?: string; gap?: string; align?: string; wrap?: boolean; children: JSX.Element; class?: string; id?: string }) {
  return (
    <div
      id={props.id} class={["cms-stack", props.class]}
      data-direction={props.direction === "row" ? "row" : undefined}
      data-align={props.align && props.align !== "stretch" ? props.align : undefined}
      data-wrap={props.wrap ? "" : undefined}
      style={vars({ "--cms-gap": props.gap })}
    >
      {props.children}
    </div>
  );
}
