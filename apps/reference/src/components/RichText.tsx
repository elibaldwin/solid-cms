import { editable } from "@cms/solid/edit";
import { RichText as Text, type RichTextValue } from "@cms/solid/richtext";

export default function RichText(props: { body: RichTextValue; class?: string; id?: string }) {
  return (
    <div id={props.id} class={props.class} data-cms-edit={editable("body")}>
      <Text doc={props.body} sizes="(min-width: 60rem) 60rem, 100vw" />
    </div>
  );
}
