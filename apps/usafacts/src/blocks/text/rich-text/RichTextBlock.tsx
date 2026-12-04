import { editable } from "@cms/solid/edit";
import { RichText as Body, type RichTextAnnotation, type RichTextValue } from "@cms/solid/richtext";
import { Icon } from "../../../icons/Icon";

const parts = {
  trigger: () => <Icon name="book-16" class="cms-annotation-icon" label="annotation" />,
  close: () => <Icon name="close-16" />,
  badge: () => (
    <span class="cms-annotation-badge">
      <Icon name="book-32" />
    </span>
  ),
};

/**
 * Rich text, with notes on words in it (rich-text.tsx's annotations): the first place a note's words appear is marked
 * with a dotted underline and a book, and opens the note in a panel from the side, with no script.
 */
export default function RichTextBlock(props: { body: RichTextValue; annotations?: RichTextAnnotation[]; class?: string; id?: string }) {
  return (
    <div id={props.id} class={["cms-rich-text", props.class]} data-cms-edit={editable("body")}>
      <Body doc={props.body} annotations={props.annotations} annotationParts={parts} />
    </div>
  );
}
