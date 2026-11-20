import { ANCHOR, walkBlocks, type Block } from "@cms/core";
import { Field, Input } from "@cms/ui";

/** A block's anchor: the name in-page links use to reach it. Spaces become dashes as they are typed. */
export function AnchorField(props: { block: Block; blocks: readonly Block[]; onChange: (value: string | undefined) => void }) {
  const problem = () => {
    const anchor = props.block.anchor;
    if (!anchor) return undefined;
    if (!ANCHOR.test(anchor)) return "Start with a letter, and use only letters, digits, dashes and underscores.";
    for (const other of walkBlocks(props.blocks)) if (other.id !== props.block.id && other.anchor === anchor) return "Another block on this page has this anchor.";
    return undefined;
  };
  return (
    <div class="cms-field-at" data-field-path="anchor">
      <Field
        label="Anchor"
        help={props.block.anchor && !problem() ? `Links to #${props.block.anchor} lead here.` : "A name for links to this block from the same page, like opening-hours."}
        error={problem()}
      >
        <Input type="text" spellcheck={false} value={props.block.anchor ?? ""} onInput={(event) => props.onChange(event.currentTarget.value.replace(/\s+/g, "-") || undefined)} />
      </Field>
    </div>
  );
}
