export default function Divider(props: { class?: string }) {
  return <hr class={["cms-divider", props.class]} />;
}
