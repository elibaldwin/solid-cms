import { designMarkCss, drawnMarks, safeHref } from "@cms/core/richtext";
export { holdsText } from "@cms/core/richtext";
import type { JSX } from "@solidjs/web";
import { createMemo, createUniqueId, For, Match, Show, Switch } from "solid-js";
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
  marks?: { type: string; attrs?: { href?: string; ref?: string; token?: string; legacy?: string; theme?: string; note?: string } }[];
  /** Notes placed on words of this text, inside its marks: where each starts and how long its words are (ANNOT-1). */
  notes?: { id: string; at: number; length: number }[];
}

/** A note on words in the text: the first place they appear opens it. */
export interface RichTextAnnotation {
  target?: string;
  content?: RichTextValue;
}
/** What a site draws in an annotation: after the marked words, in the note's close button, and at the note's top. */
export interface AnnotationParts {
  trigger?: () => JSX.Element;
  close?: () => JSX.Element;
  badge?: () => JSX.Element;
}

/** The text with each annotation's words marked where they first appear, in order, and the annotations that were placed. */
export function annotate(content: RichTextNode[], annotations: readonly RichTextAnnotation[], prefix: string) {
  const placed: { id: string; target: string; content?: RichTextValue }[] = [];
  let nodes = content;
  for (const [index, annotation] of annotations.entries()) {
    const target = annotation.target;
    if (!target || target.trim() === "") continue;
    const id = `${prefix}-annotation-${index}`;
    let done = false;
    const visit = (list: RichTextNode[]): RichTextNode[] =>
      list.flatMap((node) => {
        if (done) return [node];
        if (node.type === "text" && node.text?.includes(target) && !node.marks?.some((mark) => mark.type === "annotation")) {
          const free = (at: number) => !(node.notes ?? []).some((note) => at < note.at + note.length && note.at < at + target.length);
          let at = node.text.indexOf(target);
          while (at >= 0 && !free(at)) at = node.text.indexOf(target, at + 1);
          if (at < 0) return [node];
          done = true;
          // ANNOT-1: inside the text's marks, so a highlight or a size around the words stays one piece. A link can't
          // hold the note's button (NEST-1), so in a link the note is around the words, and cuts the link.
          if (!node.marks?.some((mark) => mark.type === "link")) return [{ ...node, notes: [...(node.notes ?? []), { id, at, length: target.length }].sort((a, b) => a.at - b.at) }];
          const piece = (text: string, marks = node.marks) => (text === "" ? [] : [{ ...node, text, ...(marks ? { marks } : {}) }]);
          return [...piece(node.text.slice(0, at)), ...piece(target, [{ type: "annotation", attrs: { note: id } }, ...(node.marks ?? [])]), ...piece(node.text.slice(at + target.length))];
        }
        return node.content ? [{ ...node, content: visit(node.content) }] : [node];
      });
    nodes = visit(nodes);
    if (done) placed.push({ id, target, content: annotation.content });
  }
  return { content: nodes, placed };
}

/** A note's words where they stand: pressing them presses the note's button, through the label. */
function Note(props: { id: string; parts?: AnnotationParts; children: JSX.Element }): JSX.Element {
  return (
    <label class="cms-annotation" for={`${props.id}-open`}>
      <span class="cms-annotation-text">{props.children}</span>
      <button type="button" id={`${props.id}-open`} class="cms-annotation-open" popovertarget={props.id} aria-haspopup="dialog">
        {props.parts?.trigger?.()}
      </button>
    </label>
  );
}

/** A text's words with its notes in them, inside all of its marks (ANNOT-1). */
function Noted(props: { node: RichTextNode; parts?: AnnotationParts }): JSX.Element {
  const pieces = () => {
    const text = props.node.text ?? "";
    const out: { text: string; note?: string }[] = [];
    let from = 0;
    for (const note of props.node.notes ?? []) {
      if (note.at > from) out.push({ text: text.slice(from, note.at) });
      out.push({ text: text.slice(note.at, note.at + note.length), note: note.id });
      from = note.at + note.length;
    }
    if (from < text.length) out.push({ text: text.slice(from) });
    return out;
  };
  return (
    <For each={pieces()}>
      {(piece) => (
        <Show when={piece.note} fallback={piece.text}>
          <Note id={piece.note!} parts={props.parts}>
            {piece.text}
          </Note>
        </Show>
      )}
    </For>
  );
}

type Mark = NonNullable<RichTextNode["marks"]>[number];
type Inline = { node: RichTextNode } | { mark: Mark; color?: Mark; children: Inline[] };
const sameMark = (a: Mark, b: Mark) => a.type === b.type && JSON.stringify(a.attrs ?? {}) === JSON.stringify(b.attrs ?? {});
const carries = (node: RichTextNode, mark: Mark) => node.type === "text" && (node.marks?.some((each) => sameMark(each, mark)) ?? false);
const linked = (node: RichTextNode) => node.marks?.some((mark) => mark.type === "link") ?? false;
const noted = (node: RichTextNode) => node.marks?.some((mark) => mark.type === "annotation") ?? false;

/**
 * Inline content as nested marks, each opened once over the longest run of neighbours that carry it, as live's HTML
 * has it: a highlight or a size around a link, a note or a change of weight stays one piece (ANNOT-1). A note's own mark
 * comes first, so it is never inside a link (NEST-1); a color never wraps a link, which draws its color on itself.
 */
export function inlineGroups(nodes: readonly RichTextNode[]): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  while (at < nodes.length) {
    const node = nodes[at]!;
    const marks = (node.type === "text" ? (node.marks ?? []) : []).filter((mark) => !(mark.type === "textColor" && linked(node)));
    if (marks.length === 0) {
      out.push({ node });
      at += 1;
      continue;
    }
    const note = marks.find((mark) => mark.type === "annotation");
    let best = note ?? marks[0]!;
    let end = at + 1;
    if (!note) {
      for (const mark of marks) {
        let next = at + 1;
        while (next < nodes.length && carries(nodes[next]!, mark) && !(mark.type === "textColor" && linked(nodes[next]!)) && !(mark.type === "link" && noted(nodes[next]!))) next += 1;
        if (next > end) [best, end] = [mark, next];
      }
    }
    const run = nodes.slice(at, end).map((each) => ({ ...each, marks: each.marks!.filter((mark) => !sameMark(mark, best)) }));
    let color: Mark | undefined;
    if (best.type === "link") {
      color = run[0]!.marks.find((mark) => mark.type === "textColor" && designMarkCss(mark));
      if (color && run.every((each) => carries(each, color!))) for (const each of run) each.marks = each.marks.filter((mark) => !sameMark(mark, color!));
      else color = undefined;
    }
    out.push({ mark: best, color, children: inlineGroups(run) });
    at = end;
  }
  return out;
}

/** One mark's element around what it holds. */
function Marked(props: { mark: Mark; color?: Mark; parts?: AnnotationParts; children: JSX.Element }): JSX.Element {
  // A link to a page that can't be read, or to somewhere unsafe, is shown as plain text.
  const href = () => {
    const to = props.mark.attrs?.href;
    if (!to || !safeHref(to)) return undefined;
    return ruledHref(to);
  };
  return (
    <Switch fallback={props.children}>
      {/* The words stay in the line, wrapping as text does; pressing them presses the note's button, through the label. */}
      <Match when={props.mark.type === "annotation" && props.mark.attrs?.note}>
        <Note id={props.mark.attrs!.note!} parts={props.parts}>
          {props.children}
        </Note>
      </Match>
      <Match when={props.mark.type === "bold"}>
        <strong>{props.children}</strong>
      </Match>
      <Match when={props.mark.type === "italic"}>
        <em>{props.children}</em>
      </Match>
      <Match when={props.mark.type === "code"}>
        <code>{props.children}</code>
      </Match>
      <Match when={props.mark.type === "strike"}>
        <s>{props.children}</s>
      </Match>
      {/* A link's text color is the link's own, as Quill writes it (<a style="color: …">): the link changes color on hover
          and focus itself, and draws its underline in it. */}
      <Match when={props.mark.type === "link" && href() && props.color}>
        <a href={href()} style={designMarkCss(props.color!)} data-legacy={props.color!.attrs?.legacy ? "" : undefined}>
          {props.children}
        </a>
      </Match>
      <Match when={props.mark.type === "link" && href()}>
        <a href={href()}>{props.children}</a>
      </Match>
      <Match when={props.mark.type === "underline"}>
        <u>{props.children}</u>
      </Match>
      <Match when={props.mark.type === "superscript"}>
        <sup>{props.children}</sup>
      </Match>
      <Match when={props.mark.type === "subscript"}>
        <sub>{props.children}</sub>
      </Match>
      {/* Colors, highlights and sizes come from the design tokens' custom properties. An imported value outside them is kept, and marked as legacy. */}
      <Match when={(props.mark.type === "highlight" || props.mark.type === "highlightTheme") && designMarkCss(props.mark)}>
        <mark style={designMarkCss(props.mark)} data-legacy={props.mark.attrs?.legacy ? "" : undefined} data-highlight-theme={props.mark.attrs?.theme}>
          {props.children}
        </mark>
      </Match>
      <Match when={designMarkCss(props.mark)}>
        <span style={designMarkCss(props.mark)} data-legacy={props.mark.attrs?.legacy ? "" : undefined}>
          {props.children}
        </span>
      </Match>
    </Switch>
  );
}

function Inlines(props: { items: Inline[]; sizes?: string; parts?: AnnotationParts }): JSX.Element {
  // By position, so text that changes while it is edited updates the elements that are there.
  return (
    <For each={props.items} keyed={false}>
      {(item) => <InlineItem item={item()} sizes={props.sizes} parts={props.parts} />}
    </For>
  );
}

function InlineItem(props: { item: Inline; sizes?: string; parts?: AnnotationParts }): JSX.Element {
  const group = () => ("mark" in props.item ? props.item : undefined);
  const node = () => ("node" in props.item ? props.item.node : undefined);
  return (
    <Show
      when={group()}
      fallback={
        <Show when={node()?.type === "text"} fallback={<Node node={node()!} sizes={props.sizes} parts={props.parts} />}>
          <Show when={node()!.notes?.length} fallback={node()!.text}>
            <Noted node={node()!} parts={props.parts} />
          </Show>
        </Show>
      }
    >
      <Marked mark={group()!.mark} color={group()!.color} parts={props.parts}>
        <Inlines items={group()!.children} sizes={props.sizes} parts={props.parts} />
      </Marked>
    </Show>
  );
}

function Nodes(props: { content: RichTextNode[] | undefined; sizes?: string; parts?: AnnotationParts }): JSX.Element {
  const inline = createMemo(() => (props.content ?? []).some((node) => node.type === "text"));
  const items = createMemo(() => (inline() ? inlineGroups((props.content ?? []).map((node) => (node.type === "text" ? { ...node, marks: drawnMarks(node.marks) } : node))) : []));
  // By position, so text that changes while it is edited updates the elements that are there.
  return (
    <Show when={inline()} fallback={<For each={props.content ?? []} keyed={false}>{(node) => <Node node={node()} sizes={props.sizes} parts={props.parts} />}</For>}>
      <Inlines items={items()} sizes={props.sizes} parts={props.parts} />
    </Show>
  );
}

/**
 * SAME-5: as ProseMirror draws a textblock whose last inline isn't text (an empty one, or one that ends in a line break)
 * with a <br> after it, so it is a line while it is edited, the page draws one too, and clicking it moves nothing.
 */
const endsBare = (node: RichTextNode) => {
  const last = node.content?.at(-1);
  return !last || last.type !== "text" || (node.type === "codeBlock" && (last.text ?? "").endsWith("\n"));
};

function Node(props: { node: RichTextNode; sizes?: string; parts?: AnnotationParts }): JSX.Element {
  const embed = useEmbed();
  const is = (type: string, level?: number) => props.node.type === type && (level === undefined || (props.node.attrs?.level ?? 2) === level);
  const inner = () => <Nodes content={props.node.content} sizes={props.sizes} parts={props.parts} />;
  const line = () => (
    <>
      {inner()}
      <Show when={endsBare(props.node)}>
        <br />
      </Show>
    </>
  );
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
        <Inlines items={inlineGroups([{ ...props.node, marks: drawnMarks(props.node.marks) }])} sizes={props.sizes} parts={props.parts} />
      </Match>
      <Match when={is("paragraph")}>
        <p {...indented()}>{line()}</p>
      </Match>
      <Match when={is("heading", 1)}>
        <h1 {...indented()}>{line()}</h1>
      </Match>
      <Match when={is("heading", 2)}>
        <h2 {...indented()}>{line()}</h2>
      </Match>
      <Match when={is("heading", 3)}>
        <h3 {...indented()}>{line()}</h3>
      </Match>
      <Match when={is("heading", 5)}>
        <h5 {...indented()}>{line()}</h5>
      </Match>
      <Match when={is("heading", 6)}>
        <h6 {...indented()}>{line()}</h6>
      </Match>
      <Match when={is("heading")}>
        <h4 {...indented()}>{line()}</h4>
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
        <pre data-language={typeof props.node.attrs?.language === "string" && props.node.attrs.language.trim() ? props.node.attrs.language.trim() : undefined}>
          <code>{line()}</code>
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
  /**
   * Notes on words in the text. Each note follows the text, closed, and the first place its words appear opens it, with
   * no script (a popover). With notes the text must be inside an element that may hold blocks, such as a `<div>`.
   */
  annotations?: readonly RichTextAnnotation[];
  annotationParts?: AnnotationParts;
}): JSX.Element {
  const prefix = createUniqueId();
  const annotated = createMemo(() => annotate(props.doc?.content ?? [], props.annotations ?? [], prefix));
  return (
    <Show when={props.doc}>
        <Nodes content={annotated().content} sizes={props.sizes} parts={props.annotationParts} />
        <For each={annotated().placed}>
          {(note) => (
            <div id={note.id} class="cms-annotation-note" popover="auto" role="dialog" aria-label={note.target}>
              <button type="button" class="cms-annotation-close" popovertarget={note.id} popovertargetaction="hide" aria-label="Close">
                {props.annotationParts?.close?.()}
              </button>
              {props.annotationParts?.badge?.()}
              <div class="cms-annotation-body">
                <Nodes content={note.content?.content} sizes={props.sizes} />
              </div>
            </div>
          )}
        </For>
    </Show>
  );
}
