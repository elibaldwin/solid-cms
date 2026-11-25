import { designMarkCss, safeHref } from "@cms/core/richtext";
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import { useEmbed } from "./embeds";
import { ruledHref } from "./links";
import { Image, type ImageAsset } from "./Image";

/** A rich text value as a component receives it: ProseMirror's JSON, with links, images and embedded blocks resolved. */
export interface RichTextValue {
  content: RichTextNode[];
}
interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  text?: string;
  marks?: { type: string; attrs?: { href?: string; ref?: string; token?: string; legacy?: string; theme?: string } }[];
}

function Text(props: { node: RichTextNode; depth: number; skip?: number }): JSX.Element {
  const mark = () => (props.depth === props.skip ? { type: "skipped" } : props.node.marks?.[props.depth]);
  const rest = () => <Text node={props.node} depth={props.depth + 1} skip={props.skip} />;
  // A link's text color is the link's own, as Quill writes it (<a style="color: …">): the link changes color on hover
  // and focus itself, and draws its underline in it.
  const linkColor = () => {
    const at = props.node.marks?.findIndex((each, index) => index > props.depth && each.type === "textColor") ?? -1;
    return at >= 0 && designMarkCss(props.node.marks![at]!) ? at : -1;
  };
  // A link to a page that can't be read, or to somewhere unsafe, is shown as plain text.
  const href = () => {
    const to = mark()?.attrs?.href;
    if (!to || !safeHref(to)) return undefined;
    return ruledHref(to);
  };
  return (
    <Switch fallback={rest()}>
      <Match when={!mark()}>{props.node.text}</Match>
      <Match when={mark()?.type === "bold"}>
        <strong>{rest()}</strong>
      </Match>
      <Match when={mark()?.type === "italic"}>
        <em>{rest()}</em>
      </Match>
      <Match when={mark()?.type === "code"}>
        <code>{rest()}</code>
      </Match>
      <Match when={mark()?.type === "strike"}>
        <s>{rest()}</s>
      </Match>
      <Match when={mark()?.type === "link" && href() && linkColor() >= 0}>
        <a href={href()} style={designMarkCss(props.node.marks![linkColor()]!)} data-legacy={props.node.marks![linkColor()]!.attrs?.legacy ? "" : undefined}>
          <Text node={props.node} depth={props.depth + 1} skip={linkColor()} />
        </a>
      </Match>
      <Match when={mark()?.type === "link" && href()}>
        <a href={href()}>{rest()}</a>
      </Match>
      <Match when={mark()?.type === "underline"}>
        <u>{rest()}</u>
      </Match>
      <Match when={mark()?.type === "superscript"}>
        <sup>{rest()}</sup>
      </Match>
      <Match when={mark()?.type === "subscript"}>
        <sub>{rest()}</sub>
      </Match>
      {/* Colors, highlights and sizes come from the design tokens' custom properties. An imported value outside them is kept, and marked as legacy. */}
      <Match when={(mark()?.type === "highlight" || mark()?.type === "highlightTheme") && designMarkCss(mark()!)}>
        <mark style={designMarkCss(mark()!)} data-legacy={mark()?.attrs?.legacy ? "" : undefined} data-highlight-theme={mark()?.attrs?.theme}>
          {rest()}
        </mark>
      </Match>
      <Match when={designMarkCss(mark()!)}>
        <span style={designMarkCss(mark()!)} data-legacy={mark()?.attrs?.legacy ? "" : undefined}>
          {rest()}
        </span>
      </Match>
    </Switch>
  );
}

function Nodes(props: { content: RichTextNode[] | undefined; sizes?: string }): JSX.Element {
  // By position, so text that changes while it is edited updates the elements that are there.
  return (
    <For each={props.content ?? []} keyed={false}>
      {(node) => <Node node={node()} sizes={props.sizes} />}
    </For>
  );
}

function Node(props: { node: RichTextNode; sizes?: string }): JSX.Element {
  const embed = useEmbed();
  const is = (type: string, level?: number) => props.node.type === type && (level === undefined || (props.node.attrs?.level ?? 2) === level);
  const inner = () => <Nodes content={props.node.content} sizes={props.sizes} />;
  const asset = () => {
    const value = props.node.attrs?.asset;
    return typeof value === "object" && value !== null ? (value as ImageAsset) : undefined;
  };
  const span = (name: "colspan" | "rowspan") => {
    const value = props.node.attrs?.[name];
    return typeof value === "number" && value > 1 ? value : undefined;
  };
  // A paragraph or heading set in (RT-6): how far is a custom property, so the site's stylesheet decides the step.
  const indented = () => {
    const indent = props.node.attrs?.indent;
    return typeof indent === "number" && indent > 0 ? { "data-indent": String(indent), style: { "--cms-indent": String(indent) } } : {};
  };
  const block = () => props.node.attrs?.block as Parameters<NonNullable<typeof embed>>[0] | undefined;
  return (
    <Switch>
      <Match when={is("text")}>
        <Text node={props.node} depth={0} />
      </Match>
      <Match when={is("paragraph")}>
        <p {...indented()}>{inner()}</p>
      </Match>
      <Match when={is("heading", 1)}>
        <h1 {...indented()}>{inner()}</h1>
      </Match>
      <Match when={is("heading", 2)}>
        <h2 {...indented()}>{inner()}</h2>
      </Match>
      <Match when={is("heading", 3)}>
        <h3 {...indented()}>{inner()}</h3>
      </Match>
      <Match when={is("heading", 5)}>
        <h5 {...indented()}>{inner()}</h5>
      </Match>
      <Match when={is("heading", 6)}>
        <h6 {...indented()}>{inner()}</h6>
      </Match>
      <Match when={is("heading")}>
        <h4 {...indented()}>{inner()}</h4>
      </Match>
      <Match when={is("bulletList")}>
        <ul>{inner()}</ul>
      </Match>
      <Match when={is("orderedList")}>
        <ol>{inner()}</ol>
      </Match>
      <Match when={is("listItem")}>
        <li>{inner()}</li>
      </Match>
      {/* A table's header row is its head (RT-4). */}
      <Match when={is("table")}>
        <table>
          <Show when={props.node.content?.[0]?.content?.[0]?.type === "tableHeader"}>
            <thead>
              <Node node={props.node.content![0]!} sizes={props.sizes} />
            </thead>
          </Show>
          <tbody>
            <Nodes content={props.node.content?.[0]?.content?.[0]?.type === "tableHeader" ? props.node.content.slice(1) : props.node.content} sizes={props.sizes} />
          </tbody>
        </table>
      </Match>
      <Match when={is("tableRow")}>
        <tr>{inner()}</tr>
      </Match>
      <Match when={is("tableHeader")}>
        <th scope="col" colspan={span("colspan")} rowspan={span("rowspan")}>
          {inner()}
        </th>
      </Match>
      <Match when={is("tableCell")}>
        <td colspan={span("colspan")} rowspan={span("rowspan")}>
          {inner()}
        </td>
      </Match>
      <Match when={is("blockquote")}>
        <blockquote>{inner()}</blockquote>
      </Match>
      <Match when={is("codeBlock")}>
        <pre>
          <code>{inner()}</code>
        </pre>
      </Match>
      <Match when={is("horizontalRule")}>
        <hr />
      </Match>
      <Match when={is("hardBreak")}>
        <br />
      </Match>
      <Match when={is("image")}>
        <Image asset={asset()} sizes={props.sizes} />
      </Match>
      <Match when={is("embed") && embed && block()}>{embed!(block()!)}</Match>
    </Switch>
  );
}

/**
 * Renders a rich text value as plain elements: paragraphs, headings, lists, quotes, code, rules, images from the asset
 * library, and the blocks embedded in it, each drawn by its own registered component. It adds no wrapper: put it
 * inside whatever element the text belongs in.
 */
export function RichText(props: {
  doc: RichTextValue | undefined;
  /** How wide the text's images are shown, as an `<img>`'s `sizes` has it. */
  sizes?: string;
}): JSX.Element {
  return (
    <Show when={props.doc}>
      <Nodes content={props.doc?.content} sizes={props.sizes} />
    </Show>
  );
}
