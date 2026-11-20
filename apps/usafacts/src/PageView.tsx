import type { JSX } from "@solidjs/web";

/** A page's own fields around its blocks. The published page and the editor's preview both draw it. */
export default function PageView(props: { type: string; fields: Record<string, unknown>; children: JSX.Element }) {
  return (
    <article>
      <h1>{String(props.fields.title ?? props.fields.name ?? "")}</h1>
      {props.children}
    </article>
  );
}
