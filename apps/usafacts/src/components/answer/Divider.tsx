const COLORS: Readonly<Record<string, string>> = { "Hairline on white": "on-white", "Hairline on grey": "on-grey", "Hairline on dark": "on-dark" };

/** A hairline across the column, in the hairline color for what it sits on. */
export default function Divider(props: { color?: string; id?: string; class?: string }) {
  return <hr id={props.id} class={["uf-divider", props.class]} data-on={COLORS[props.color ?? ""] ?? "on-white"} />;
}
