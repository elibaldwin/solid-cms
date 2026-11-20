export default function Divider(props: { class?: string; id?: string }) {
  return <hr id={props.id} class={["cms-divider", props.class]} />;
}
