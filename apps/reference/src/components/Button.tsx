export default function Button(props: { label: string; to: { href?: string | null }; class?: string; id?: string }) {
  return (
    <a id={props.id} class={props.class} href={props.to.href ?? "#"}>
      {props.label}
    </a>
  );
}
