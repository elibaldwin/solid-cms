import { walkBlocks, type Block, type CmsConfig } from "@cms/core";
import type { EditorContext } from "@cms/editor";
import { Badge, Callout } from "@cms/ui";
import { Show } from "solid-js";
import "./readingTime.css";

const WORDS_A_MINUTE = 230;

/** The words in the page's blocks: what their text and rich text fields hold, found through the components' schemas. */
function words(config: CmsConfig, blocks: readonly Block[]): number {
  const texts: string[] = [];
  const inRichText = (node: { text?: string; content?: unknown[] }): void => {
    if (node.text) texts.push(node.text);
    for (const child of node.content ?? []) inRichText(child as typeof node);
  };
  for (const block of walkBlocks(blocks)) {
    for (const [name, field] of Object.entries(config.components.get(block.type)?.props ?? {})) {
      const value = block.props[name];
      if (field.kind === "text" && typeof value === "string") texts.push(value);
      if (field.kind === "richText" && value) inRichText(value as { content?: unknown[] });
    }
  }
  return texts.join(" ").split(/\s+/).filter(Boolean).length;
}

/** Built from @cms/ui and its tokens, so it looks like the rest of the editor, in both themes. */
export default function ReadingTimePanel(props: EditorContext) {
  const count = () => words(props.config, props.blocks);
  const minutes = () => Math.max(1, Math.round(count() / WORDS_A_MINUTE));
  return (
    <div class="reading-time">
      <Show when={count() > 0} fallback={<Callout title="Nothing to read yet">Add a heading or some text.</Callout>}>
        <p class="reading-time-figure">{minutes()} min read</p>
        <Badge tone={count() > 1500 ? "warning" : "neutral"}>{count()} words</Badge>
      </Show>
    </div>
  );
}
