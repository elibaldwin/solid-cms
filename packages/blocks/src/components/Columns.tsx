import type { JSX } from "@solidjs/web";
import { vars } from "../vars";

/**
 * Up to a number of equal columns, which become fewer as the space narrows instead of squeezing. An imported Builder row
 * (one with `widths`, or a `space` in pixels) keeps its columns, each its share of the row in percent or all equal, and
 * stacks below a tablet's width, a phone's, or never (`stackAt`), as Builder's columns do.
 */
export default function Columns(props: { columns?: number; minWidth?: string; gap?: string; space?: number; widths?: readonly number[]; stackAt?: string; children: JSX.Element; class?: string; id?: string }) {
  // A gap from the design tokens, or a space in pixels (an imported Builder column's).
  const gap = () => props.gap ?? (typeof props.space === "number" ? `${props.space}px` : undefined);
  const widths = () => {
    const list = (props.widths ?? []).filter((width) => typeof width === "number" && width > 0);
    return list.length > 1 ? list.map((width) => `minmax(0, ${width}fr)`).join(" ") : undefined;
  };
  const row = () => widths() ?? (typeof props.space === "number" ? `repeat(${props.columns ?? 2}, minmax(0, 1fr))` : undefined);
  return (
    <div
      id={props.id}
      class={["cms-columns", props.class]}
      data-widths={row() ? "" : undefined}
      data-stack={row() && (props.stackAt === "mobile" || props.stackAt === "never") ? props.stackAt : undefined}
      style={vars({ "--cms-columns": props.columns ? String(props.columns) : undefined, "--cms-min": props.minWidth, "--cms-gap": gap(), "--cms-widths": row() })}
    >
      {props.children}
    </div>
  );
}
