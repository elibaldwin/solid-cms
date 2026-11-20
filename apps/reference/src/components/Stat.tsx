/** A term and its value, for a description list. Its first element carries the block's class and anchor. */
export default function Stat(props: { label: string; value: string; id?: string; class?: string }) {
  return (
    <>
      <dt id={props.id} class={props.class}>
        {props.label}
      </dt>
      <dd>{props.value}</dd>
    </>
  );
}
