export default function Button(props: { label: string; to: { href?: string | null }; class?: string }) {
  return (
    <a class={props.class} href={props.to.href ?? "#"}>
      {props.label}
    </a>
  );
}
