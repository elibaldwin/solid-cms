import type { JSX } from "@solidjs/web";

export default function StatList(props: { stats: JSX.Element; class?: string }) {
  return <dl class={props.class}>{props.stats}</dl>;
}
