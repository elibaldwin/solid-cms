import { editable } from "@cms/solid/edit";
import { RichText as Body, type RichTextValue } from "@cms/solid/richtext";

export default function RichText(props: { body: RichTextValue; class?: string }) {
  return (
    <div class={["cms-rich-text", props.class]} data-cms-edit={editable("body")}>
      <Body doc={props.body} />
    </div>
  );
}
