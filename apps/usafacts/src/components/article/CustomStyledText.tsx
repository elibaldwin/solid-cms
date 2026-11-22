import { editable } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";

/** Rich text whose box is block, inline or inline-block, its background broken or cloned across lines, as the block chooses. */
export default function CustomStyledText(props: { text?: RichTextValue; display?: string; boxDecorationBreak?: string; id?: string; class?: string }) {
  return (
    <div
      id={props.id}
      class={["uf-styled-text uf-rich-text", props.class]}
      data-display={["inline", "inline-block"].includes(props.display ?? "") ? props.display : "block"}
      data-break={props.boxDecorationBreak === "clone" ? "clone" : "slice"}
      data-cms-edit={editable("text")}
    >
      <RichText doc={props.text} />
    </div>
  );
}
