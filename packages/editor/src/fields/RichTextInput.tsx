import type { RichTextDoc } from "@cms/core";
import { docToHtml, elementToDoc } from "@cms/solid";
import { Button } from "@cms/ui";
import { Heading2, Pilcrow } from "@cms/ui/icons";
import { createEffect } from "solid-js";

/**
 * A small rich text input: an editable surface whose DOM is read back into the stored document.
 * Bold and italic use the browser's own shortcuts; a block is a paragraph or a heading.
 */
export function RichTextInput(props: { label: string; value: RichTextDoc | undefined; onChange: (doc: RichTextDoc) => void }) {
  let surface: HTMLDivElement | undefined;
  // While this input has focus its DOM is the source of truth. Writing the value back would move the caret.
  createEffect(
    () => docToHtml(props.value),
    (html) => {
      if (surface && document.activeElement !== surface && surface.innerHTML !== html) surface.innerHTML = html;
    },
  );
  const format = (tag: string) => {
    surface?.focus();
    document.execCommand("formatBlock", false, tag);
    if (surface) props.onChange(elementToDoc(surface));
  };
  return (
    <div class="cms-rich">
      <div class="cms-rich-tools" role="toolbar" aria-label={`${props.label} formatting`}>
        <Button size="sm" variant="ghost" icon={Pilcrow} onClick={() => format("p")}>
          Paragraph
        </Button>
        <Button size="sm" variant="ghost" icon={Heading2} onClick={() => format("h2")}>
          Heading
        </Button>
      </div>
      <div
        ref={surface}
        class="cms-rich-surface"
        role="textbox"
        aria-multiline="true"
        aria-label={props.label}
        contenteditable={true}
        onInput={(event) => props.onChange(elementToDoc(event.currentTarget))}
      />
    </div>
  );
}
