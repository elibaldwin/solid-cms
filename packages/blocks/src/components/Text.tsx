import { editable } from "@cms/solid/edit";

export default function Text(props: { text: string; class?: string; id?: string }) {
  return (
    <p id={props.id} class={props.class} data-cms-edit={editable("text")}>
      {props.text}
    </p>
  );
}
