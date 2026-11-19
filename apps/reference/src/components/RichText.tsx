import { editable } from "@cms/solid/edit";
import { For, Match, Switch } from "solid-js";

interface Mark {
  type: string;
  attrs?: { href?: string };
}
interface Text {
  type: "text";
  text: string;
  marks?: Mark[];
}
interface Node {
  type: string;
  attrs?: { level?: number };
  content?: Text[];
}

function Span(props: { node: Text; depth?: number }) {
  const mark = () => props.node.marks?.[props.depth ?? 0];
  const rest = () => <Span node={props.node} depth={(props.depth ?? 0) + 1} />;
  return (
    <Switch fallback={props.node.text}>
      <Match when={mark()?.type === "bold"}>
        <strong>{rest()}</strong>
      </Match>
      <Match when={mark()?.type === "italic"}>
        <em>{rest()}</em>
      </Match>
      <Match when={mark()?.type === "code"}>
        <code>{rest()}</code>
      </Match>
      <Match when={mark()?.type === "link"}>
        <a href={mark()?.attrs?.href}>{rest()}</a>
      </Match>
    </Switch>
  );
}

function Inline(props: { content?: Text[] }) {
  return <For each={props.content ?? []}>{(node) => <Span node={node} />}</For>;
}

export default function RichText(props: { body: { content: Node[] }; class?: string }) {
  return (
    <div class={props.class} data-cms-edit={editable("body")}>
      <For each={props.body.content}>
        {(node) => (
          <Switch
            fallback={
              <p>
                <Inline content={node.content} />
              </p>
            }
          >
            <Match when={node.type === "heading" && (node.attrs?.level ?? 2) >= 3}>
              <h3>
                <Inline content={node.content} />
              </h3>
            </Match>
            <Match when={node.type === "heading"}>
              <h2>
                <Inline content={node.content} />
              </h2>
            </Match>
          </Switch>
        )}
      </For>
    </div>
  );
}
