import type { JSX } from "@solidjs/web";

export default function StatList(props: { stats: JSX.Element; class?: string; id?: string }) {
  return <dl id={props.id} class={props.class}>{props.stats}</dl>;
}
