# Write a plugin

A plugin is an ordinary object in the config. It can add content types, components and fields, hook into saves and publishes, limit who may do what, and extend the editor with field inputs, panels and actions on a field. This guide writes a small one for the app from [Getting started](GETTING-STARTED.md): a panel that says how long the page takes to read, and an action beside the title that names the page after its first heading. It is `apps/hello/src/plugins`, and the app's test uses it.

## The plugin

```ts title="src/plugins/readingTime.ts"
import type { EditorPlugin } from "@cms/editor";
import { lazy } from "solid-js";

/** A panel that says how long the page takes to read, and an action beside the title that names the page after its first heading. */
export const readingTime = (): EditorPlugin => ({
  name: "reading-time",
  editor: {
    // Behind `lazy`: the config is loaded by the server and the CLI too, which never draw the panel.
    panels: [{ id: "reading-time", title: "Reading time", component: lazy(() => import("./ReadingTimePanel")) }],
    actions: [
      {
        id: "title-from-heading",
        label: "Title from heading",
        field: "title",
        description: "Copies the first heading's text into the title.",
        value: (editor) => editor.blocks.find((block) => block.type === "Heading")?.props.text,
      },
    ],
  },
});
```

- `panels` appear on the editor's Page tab, under their title. A panel receives the page as it is being edited: its type, its fields, its blocks, the selected block, the config, and `dispatch`.
- `actions` appear beside the page field they fill (`field`), with their `description` saying what they do. `value` gives the new value; when the field already has one, the editor asks before replacing it. The change goes through the same operations the editor uses, so it is one undo step, it is saved like any edit, and the preview follows.
- `inputs` (not used here) replace the editor's input for fields of a kind, or for the fields a `match` function accepts. `apps/reference/src/plugins/swatch.ts` replaces the select for color tokens with swatches.
- Elsewhere in the same object: `types` and `components` to add, `extendType` to add fields to every type (the `@cms/seo` package adds its search-engine fields this way), `hooks` around writes, and `access` rules.

## The panel

Build the panel from `@cms/ui`, the editor's own components, and style it with its tokens only. It then matches the editor in both themes and follows a host's branding. `/admin/_ui` shows every component, in every state.

```tsx title="src/plugins/ReadingTimePanel.tsx"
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
```

```css title="src/plugins/readingTime.css"
/* Only the editor's tokens: the plugin follows its theme, dark mode and the host's branding. */
.reading-time {
  display: grid;
  justify-items: start;
  gap: var(--cms-space-2);
}
.reading-time-figure {
  font-size: var(--cms-text-lg);
  font-weight: var(--cms-weight-semibold);
}
```

No literal colors or sizes: `var(--cms-…)` for everything. `@cms/ui`'s tests check that for the editor and the plugins that ship with it.

## Register it

Add it to the config's `plugins`. Plugins are code: nothing is installed at runtime.

```ts title="cms.config.ts"
import { starterBlocks } from "@cms/blocks";
import { defineConfig, f, page } from "@cms/core";
import { readingTime } from "./src/plugins/readingTime";

const blocks = Object.values(starterBlocks());

export default defineConfig({
  // The generic blocks: layout, heading, text, image, button and the rest. Add components of your own beside them.
  components: blocks,
  // One page type: any address, a title, and blocks.
  pages: [page("page", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: blocks })],
  // The values the style editor offers first. Breakpoints are tokens too.
  tokens: {
    color: { ink: { $value: "#1d2433" }, accent: { $value: "#2f6f5e" }, paper: { $value: "#fbfaf7" } },
    spacing: { 2: { $value: "0.5rem" }, 4: { $value: "1rem" }, 8: { $value: "2rem" } },
    breakpoint: { md: { $value: "768px" } },
  },
  plugins: [readingTime()],
});
```

Open a page in the editor: the panel is on the Page tab, and "Title from heading" is beside the Title field.
