import { createMemo, snapshot } from "solid-js";

/** Data given as JSON, drawn as its title and how many rows it has. */
export default function DataSummary(props: { data?: unknown; id?: string; class?: string }) {
  // An edit replaces the JSON whole: a plain copy taken on each one, so nothing subscribes to each of its values.
  const data = createMemo(() => snapshot(props.data) as { title?: string; rows?: unknown[] } | undefined);
  return (
    <figure id={props.id} class={props.class ? `data-summary ${props.class}` : "data-summary"}>
      <figcaption>{data()?.title || "Data"}</figcaption>
      <p>{`${data()?.rows?.length ?? 0} rows`}</p>
    </figure>
  );
}
