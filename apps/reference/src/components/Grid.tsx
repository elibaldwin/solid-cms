import type { JSX } from "@solidjs/web";

export default function Grid(props: { columns: number; cells: JSX.Element; class?: string }) {
  return (
    <div class={props.class} style={{ display: "grid", "grid-template-columns": `repeat(${props.columns}, 1fr)`, gap: "1rem" }}>
      {props.cells}
    </div>
  );
}
