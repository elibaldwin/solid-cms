import type { Block, ColorRules, HeadingLevel, RichTextDoc, RichTextNode, RichTextStyleOptions } from "@cms/core";
import { DEFAULT_HEADINGS, DESIGN_MARKS, MAX_INDENT, designMarkCss, safeHref, type DesignMark } from "@cms/core/richtext";
import { nearestColorToken } from "@cms/core/color";
import { Editor, Extension, Mark, Node, type Extensions } from "@tiptap/core";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import type { Node as DocNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import { cleanPastedHtml } from "./paste";

export { cleanPastedHtml } from "./paste";

/** A note on words, drawn over them while the text is edited (NOTES-1). Nothing of it enters the document. */
export interface RichNote {
  words: string;
  /** The mark drawn after the words: a new element each time. */
  mark: () => globalThis.Node;
}

/** Each note at the first place its words appear, in order, clear of the notes before it: the page view's rule. */
export function placeNotes(doc: DocNode, notes: readonly RichNote[]): DecorationSet {
  const taken: [number, number][] = [];
  const decorations: Decoration[] = [];
  for (const [index, note] of notes.entries()) {
    if (!note.words) continue;
    let found: [number, number] | undefined;
    doc.descendants((node, position) => {
      if (found) return false;
      if (!node.isText || !node.text) return true;
      for (let at = node.text.indexOf(note.words); at >= 0 && !found; at = node.text.indexOf(note.words, at + 1)) {
        const from = position + at;
        const to = from + note.words.length;
        if (!taken.some(([start, end]) => from < end && to > start)) found = [from, to];
      }
      return !found;
    });
    if (!found) continue;
    taken.push(found);
    const mark = () => {
      const node = note.mark();
      if (node.nodeType === 1) (node as Element).setAttribute("data-cms-note-mark", "");
      return node;
    };
    decorations.push(Decoration.inline(found[0], found[1], { class: "cms-annotation-text" }), Decoration.widget(found[1], mark, { side: 1, ignoreSelection: true, key: `note-${index}` }));
  }
  return DecorationSet.create(doc, decorations);
}

const notesExtension = (notes: readonly RichNote[]) =>
  Extension.create({
    name: "notes",
    addProseMirrorPlugins() {
      const key = new PluginKey<DecorationSet>("notes");
      return [
        new Plugin<DecorationSet>({
          key,
          state: {
            init: (_config, state) => placeNotes(state.doc, notes),
            apply: (transaction, placed, _before, state) => (transaction.docChanged ? placeNotes(state.doc, notes) : placed),
          },
          props: {
            decorations: (state) => key.getState(state),
            // ArrowLeft onto a phrase's end is placed here, so the caret is drawn before the mark at once (NOTES-2).
            handleKeyDown(view, event) {
              if (event.key !== "ArrowLeft" || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return false;
              const { selection } = view.state;
              const at = selection.from - 1;
              if (!selection.empty || at < selection.$from.start()) return false;
              if (!key.getState(view.state)?.find(at, at, (spec) => String(spec.key).startsWith("note-")).length) return false;
              view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)).scrollIntoView());
              return true;
            },
          },
          // The caret at a phrase's end is drawn before its mark however it got there (NOTES-2). The browser leaves it
          // after the mark when it arrives from the right; a move that keeps its place (across the mark) is left alone.
          view: () => ({
            update(view, previous) {
              const { selection } = view.state;
              if (!selection.empty || previous.selection.eq(selection) || !view.hasFocus()) return;
              const at = selection.from;
              const document = view.dom.ownerDocument;
              const caret = document.getSelection();
              if (!caret?.rangeCount) return;
              for (const mark of view.dom.querySelectorAll("[data-cms-note-mark]")) {
                if (view.posAtDOM(mark, 0) !== at) continue;
                const before = document.createRange();
                before.setStartBefore(mark);
                if (caret.getRangeAt(0).compareBoundaryPoints(before.START_TO_START, before) > 0) caret.collapse(mark.parentNode!, [...mark.parentNode!.childNodes].indexOf(mark));
              }
            },
          }),
        }),
      ];
    },
  });

/** What the place an editor lives in has to supply: how an image and an embedded block are drawn there. */
export interface RichHost {
  /** Draws the image of an asset id into the element. Called again after `refresh()`. */
  image(asset: string, into: HTMLElement): void;
  /** Draws an embedded block into the element. Called again after `refresh()` and when the block changes. */
  embed(block: Block, into: HTMLElement): void;
  /** Called when the element an embed or image was drawn into goes away. */
  release?(into: HTMLElement): void;
  /** The components that may be embedded. Pasted embeds of anything else are dropped. */
  embeds?: readonly string[];
  /** What the field allows: heading levels, and the token groups of its colors, highlights and sizes. */
  styles?: RichTextStyleOptions;
  /** The site's design tokens, by name: to show a token's value where the site's stylesheet isn't loaded, and to judge pasted colors. */
  tokens?: Readonly<Record<string, string | number>>;
  /** How pasted colors are judged (RT-3). */
  colorRules?: ColorRules;
  /** The site's highlight themes, each the token it is drawn with (RT-5). */
  highlightThemes?: Readonly<Record<string, string>>;
}

/** A design mark's value: a token, or a legacy value an import kept (RT-2). */
export type DesignValue = { token: string } | { legacy: string };

export interface RichState {
  bold: boolean;
  italic: boolean;
  code: boolean;
  strike: boolean;
  underline: boolean;
  superscript: boolean;
  subscript: boolean;
  textColor: DesignValue | null;
  highlight: DesignValue | null;
  textSize: DesignValue | null;
  /** The highlight theme the cursor is in, if any. */
  highlightTheme: string | null;
  /** The kind of block the cursor is in. */
  block: "paragraph" | `heading${HeadingLevel}` | "codeBlock" | "other";
  bulletList: boolean;
  orderedList: boolean;
  blockquote: boolean;
  /** The link the cursor is in, if any. */
  link: { href?: string; ref?: string } | null;
  /** True when some text is selected. A link needs text to be put on. */
  hasSelection: boolean;
  /** The embedded block that is selected, if one is. */
  embed: Block | null;
  /** The asset id of the selected image, if one is. */
  image: string | null;
  canUndo: boolean;
  canRedo: boolean;
  /** Whether the cursor is in a table. */
  table: boolean;
  /** How many steps the paragraph or heading at the cursor is set in (RT-6). */
  indent: number;
}

export type RichCommand =
  | { type: "bold" | "italic" | "code" | "strike" | "underline" | "superscript" | "subscript" | "bulletList" | "orderedList" | "blockquote" | "codeBlock" | "horizontalRule" | "paragraph" | "undo" | "redo" | "unlink" | "remove" }
  | { type: "heading"; level: HeadingLevel }
  /** Sets a color, highlight or size from the field's tokens on the selection, or with null takes it off. */
  | { type: DesignMark; token: string | null }
  /** Sets a highlight theme on the selection, or with null takes it off. */
  | { type: "highlightTheme"; theme: string | null }
  /** Replaces the legacy value under the cursor with the nearest token of the field's group. */
  | { type: "snapLegacy"; mark: DesignMark }
  /** Links the selection. With nothing selected and `text`, inserts that text as a link. */
  | { type: "link"; href?: string; ref?: string; text?: string }
  | { type: "image"; asset: string }
  /** Inserts a table with a header row, or changes the one the cursor is in (RT-4). */
  | { type: "insertTable" | "addRow" | "addColumn" | "deleteRow" | "deleteColumn" }
  /** Sets the selected paragraphs and headings in by a step, or back out by one (RT-6). */
  | { type: "indent" | "outdent" }
  /** Inserts a block, or with the id of one already there, replaces it. */
  | { type: "embed"; block: Block };

/** A rich text editor on an element. The same object serves the props panel and the canvas. */
export interface RichEditor {
  readonly element: HTMLElement;
  state(): RichState;
  run(command: RichCommand): void;
  /** Calls back after every change of content or selection. */
  subscribe(listener: () => void): () => void;
  getDoc(): RichTextDoc;
  /** Replaces the content without reporting a change. */
  setDoc(doc: RichTextDoc | undefined): void;
  /** Draws images and embeds again, for when what they show has changed outside the document. */
  refresh(): void;
  focus(at?: { x: number; y: number }): void;
  hasFocus(): boolean;
  destroy(): void;
}

const Link = Mark.create({
  name: "link",
  priority: 1000,
  inclusive: false,
  addAttributes() {
    return {
      href: { default: null, parseHTML: (element) => element.getAttribute("href"), renderHTML: (attrs) => (attrs.href ? { href: attrs.href } : {}) },
      // A link to a page holds the page's id. Its address is worked out when the text is shown.
      ref: { default: null, parseHTML: (element) => element.getAttribute("data-ref"), renderHTML: (attrs) => (attrs.ref ? { "data-ref": attrs.ref } : {}) },
    };
  },
  parseHTML() {
    return [{ tag: "a[data-ref]" }, { tag: "a[href]", getAttrs: (element) => (safeHref(element.getAttribute("href") ?? "") ? null : false) }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["a", HTMLAttributes, 0];
  },
});

interface Drawn {
  dom: HTMLElement;
  draw(): void;
}

/** A size in pixels, from px or rem (at 16px). */
const pixels = (value: string | number) => {
  const match = /^([\d.]+)(px|rem|em)?$/.exec(String(value).trim());
  return match ? Number(match[1]) * (match[2] === "rem" || match[2] === "em" ? 16 : 1) : undefined;
};
/** The size token closest to a size. */
function nearestSizeToken(value: string, tokens: Readonly<Record<string, string | number>>): { token: string } | undefined {
  const target = pixels(value);
  if (target === undefined) return undefined;
  let best: { token: string; distance: number } | undefined;
  for (const [token, raw] of Object.entries(tokens)) {
    const size = pixels(raw);
    if (size !== undefined && (!best || Math.abs(size - target) < best.distance)) best = { token, distance: Math.abs(size - target) };
  }
  return best;
}

const Superscript = Mark.create({
  name: "superscript",
  excludes: "subscript",
  parseHTML: () => [{ tag: "sup" }],
  renderHTML: () => ["sup", 0],
});
const Subscript = Mark.create({
  name: "subscript",
  excludes: "superscript",
  parseHTML: () => [{ tag: "sub" }],
  renderHTML: () => ["sub", 0],
});

/**
 * A color, highlight or size: a token by name, or a legacy value (RT-2). In the editor it is drawn with the token's
 * custom property, falling back to the token's value where the site's stylesheet isn't loaded, and a legacy value is
 * underlined as not in the design system.
 */
function designMark(name: DesignMark, host: RichHost, drawColors: boolean) {
  const tag = name === "highlight" ? "mark" : "span";
  return Mark.create({
    name,
    addAttributes() {
      return {
        token: { default: null, parseHTML: (element) => element.getAttribute("data-token") },
        legacy: { default: null, parseHTML: (element) => element.getAttribute("data-legacy") },
      };
    },
    parseHTML() {
      return [{ tag: `${tag}[data-mark="${name}"]` }];
    },
    renderHTML({ mark }) {
      const attrs = mark.attrs as { token: string | null; legacy: string | null };
      const own = drawColors || name === "textSize" ? designMarkCss({ type: name, attrs: { ...(attrs.token ? { token: attrs.token } : {}), ...(attrs.legacy ? { legacy: attrs.legacy } : {}) } }) : undefined;
      const fallback = attrs.token ? host.tokens?.[attrs.token] : undefined;
      // Inside a theme's highlight a plain one draws nothing: the theme sets the color it falls back to (MARK-1).
      const drawn = own && fallback !== undefined ? own.replace(/\)$/, `, ${fallback})`) : own;
      const css = name === "highlight" && drawn ? drawn.replace(/^background-color:(.*)$/, `background-color:var(${UNDER_THEME}, $1)`) : drawn;
      return [
        tag,
        {
          "data-mark": name,
          ...(attrs.token ? { "data-token": attrs.token } : {}),
          ...(attrs.legacy ? { "data-legacy": attrs.legacy, class: "cms-rich-legacy", title: "Not in the design system" } : {}),
          ...(css ? { style: css } : {}),
        },
        0,
      ];
    },
  });
}

/** What a plain highlight inside a theme's draws with: nothing. */
const UNDER_THEME = "--cms-under-theme";

/** A semantic highlight (`data-highlight-theme`), drawn with the token the site's config names for it. */
function highlightThemeMark(host: RichHost, drawColors: boolean) {
  return Mark.create({
    name: "highlightTheme",
    addAttributes() {
      return { theme: { default: null, parseHTML: (element) => element.getAttribute("data-highlight-theme") } };
    },
    parseHTML() {
      return [{ tag: "mark[data-highlight-theme]" }, { tag: "span[data-highlight-theme]" }];
    },
    renderHTML({ mark }) {
      const theme = (mark.attrs as { theme: string | null }).theme ?? "";
      const token = host.highlightThemes?.[theme];
      const value = token ? host.tokens?.[token] : undefined;
      const css = drawColors ? designMarkCss({ type: "highlightTheme", attrs: { theme } }) : undefined;
      return ["mark", { "data-highlight-theme": theme, style: `${UNDER_THEME}:transparent;${css ? (value !== undefined ? css.replace(/\)$/, `, ${value})`) : css) : ""}` }, 0];
    },
  });
}

/** The keys that set text in and back out (RT-6). Tab stays the keyboard's way out of the text, and moves between table cells. */
export const INDENT_KEYS = { indent: "Mod-]", outdent: "Mod-[" } as const;

const INDENTABLE = new Set(["paragraph", "heading"]);

/** Moves every paragraph and heading in the selection a step in or out. One in a list item or a table cell isn't: a list is set in by nesting. */
function changeIndent(editor: Editor, by: 1 | -1): boolean {
  const { state } = editor;
  const tr = state.tr;
  state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos, parent) => {
    if (!INDENTABLE.has(node.type.name)) return true;
    if (parent && ["listItem", "tableCell", "tableHeader"].includes(parent.type.name)) return false;
    const now = (node.attrs.indent as number | null) ?? 0;
    const next = Math.min(MAX_INDENT, Math.max(0, now + by));
    if (next !== now) tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next === 0 ? null : next });
    return false;
  });
  if (!tr.docChanged) return false;
  editor.view.dispatch(tr);
  return true;
}

/** Paragraphs and headings set in by steps (RT-6). Quill's `ql-indent-N` classes read as the same. */
const Indent = Extension.create({
  name: "indent",
  addGlobalAttributes() {
    return [
      {
        types: [...INDENTABLE],
        attributes: {
          indent: {
            default: null,
            parseHTML: (element) => {
              const value = Number(element.getAttribute("data-indent") ?? /(?:^|\s)ql-indent-(\d+)/.exec(element.className)?.[1]);
              return Number.isInteger(value) && value >= 1 ? Math.min(value, MAX_INDENT) : null;
            },
            renderHTML: (attrs) => (attrs.indent ? { "data-indent": String(attrs.indent), style: `--cms-indent: ${attrs.indent}` } : {}),
          },
        },
      },
    ];
  },
  addKeyboardShortcuts() {
    return { [INDENT_KEYS.indent]: () => changeIndent(this.editor, 1), [INDENT_KEYS.outdent]: () => changeIndent(this.editor, -1) };
  },
});

/** The keys that change a table, besides Tab and Shift-Tab between cells (Tab in the last cell adds a row). */
export const TABLE_KEYS = { addRow: "Alt-Shift-ArrowDown", addColumn: "Alt-Shift-ArrowRight", deleteRow: "Alt-Shift-Backspace", deleteColumn: "Mod-Alt-Shift-Backspace" } as const;

/** Tables of a header row and rows of cells holding inline content (RT-4), with no resizing: widths are the site's. */
function tableExtensions(): Extensions {
  const inline = { content: "inline*" };
  return [
    Table.extend({
      addKeyboardShortcuts() {
        return {
          ...this.parent?.(),
          [TABLE_KEYS.addRow]: () => this.editor.commands.addRowAfter(),
          [TABLE_KEYS.addColumn]: () => this.editor.commands.addColumnAfter(),
          [TABLE_KEYS.deleteRow]: () => this.editor.commands.deleteRow(),
          [TABLE_KEYS.deleteColumn]: () => this.editor.commands.deleteColumn(),
        };
      },
    }).configure({ resizable: false }),
    TableRow,
    TableHeader.extend(inline),
    TableCell.extend(inline),
  ];
}

function extensions(host: RichHost, drawn: Set<Drawn>, drawColors: boolean, notes: readonly RichNote[]): Extensions {
  /** A node that is drawn by the host and edited as a whole. */
  const view = (className: string, draw: (node: { attrs: Record<string, unknown> }, dom: HTMLElement) => void) => (given: { node: { type: unknown; attrs: Record<string, unknown> } }) => {
    const dom = document.createElement("div");
    dom.className = className;
    dom.contentEditable = "false";
    let node = given.node;
    const entry: Drawn = { dom, draw: () => draw(node, dom) };
    drawn.add(entry);
    entry.draw();
    return {
      dom,
      update(next: { type: unknown; attrs: Record<string, unknown> }) {
        if (next.type !== node.type) return false;
        node = next;
        entry.draw();
        return true;
      },
      ignoreMutation: () => true,
      destroy() {
        drawn.delete(entry);
        host.release?.(dom);
      },
    };
  };
  const Image = Node.create({
    name: "image",
    group: "block",
    atom: true,
    draggable: true,
    addAttributes() {
      return { asset: { default: null, parseHTML: (element) => element.getAttribute("data-asset"), renderHTML: (attrs) => ({ "data-asset": attrs.asset }) } };
    },
    // Only an image of the library can be pasted: one copied from this editor. Any other <img> has no asset to point at.
    parseHTML() {
      return [{ tag: "figure[data-asset]" }];
    },
    renderHTML({ HTMLAttributes }) {
      return ["figure", HTMLAttributes];
    },
    addNodeView() {
      return view("cms-rich-image", (node, dom) => host.image(String(node.attrs.asset ?? ""), dom)) as never;
    },
  });
  const readBlock = (element: HTMLElement): Block | null => {
    try {
      const block = JSON.parse(element.getAttribute("data-embed") ?? "") as Block;
      return typeof block?.id === "string" && typeof block.type === "string" && (!host.embeds || host.embeds.includes(block.type)) ? block : null;
    } catch {
      return null;
    }
  };
  const Embed = Node.create({
    name: "embed",
    group: "block",
    atom: true,
    draggable: true,
    addAttributes() {
      return { block: { default: null, parseHTML: readBlock, renderHTML: (attrs) => ({ "data-embed": JSON.stringify(attrs.block) }) } };
    },
    parseHTML() {
      return [{ tag: "div[data-embed]", getAttrs: (element) => (readBlock(element) ? null : false) }];
    },
    renderHTML({ HTMLAttributes }) {
      return ["div", HTMLAttributes];
    },
    addNodeView() {
      return view("cms-rich-embed", (node, dom) => node.attrs.block && host.embed(node.attrs.block as Block, dom)) as never;
    },
  });
  const styles = host.styles ?? {};
  // A mark earlier here is drawn outside a later one: a highlight inside a size takes the text's size, and a theme's
  // highlight is outside a plain one, which draws nothing inside it (MARK-1).
  const design = (names: DesignMark[]) => names.filter((name) => styles[DESIGN_MARKS[name].option]).map((name) => designMark(name, host, drawColors));
  const themes = styles.highlights && Object.keys(host.highlightThemes ?? {}).length > 0 ? [highlightThemeMark(host, drawColors)] : [];
  const designs = [...design(["textSize", "textColor"]), ...themes, ...design(["highlight"])];
  const tables = styles.tables ? tableExtensions() : [];
  const indent = styles.indent ? [Indent] : [];
  return [StarterKit.configure({ link: false, heading: { levels: [...(styles.headings ?? DEFAULT_HEADINGS)] }, trailingNode: false }), Link, Superscript, Subscript, ...designs, ...tables, ...indent, Image, Embed, ...(notes.length > 0 ? [notesExtension(notes)] : [])];
}

/** ProseMirror writes every attribute, set or not. The stored document has only the ones that say something. */
function compact(node: RichTextNode): RichTextNode {
  const out: RichTextNode = { type: node.type };
  const attrs = Object.entries(node.attrs ?? {}).filter(([, value]) => value !== null && value !== undefined);
  // A list that starts at 1 is a list.
  const telling = attrs.filter(([name, value]) => !(node.type === "orderedList" && name === "start" && value === 1));
  if (telling.length > 0) out.attrs = Object.fromEntries(telling);
  if (node.content) out.content = node.content.map(compact);
  if (node.text !== undefined) out.text = node.text;
  if (node.marks && node.marks.length > 0) {
    out.marks = node.marks.map((mark) => {
      const kept = Object.entries(mark.attrs ?? {}).filter(([, value]) => value !== null && value !== undefined);
      return kept.length > 0 ? { type: mark.type, attrs: Object.fromEntries(kept) } : { type: mark.type };
    });
  }
  return out;
}

const blank = (): RichTextDoc => ({ type: "doc", content: [{ type: "paragraph" }] });
/** An empty document is stored with no content at all, and edited as one empty paragraph. */
const isBlank = (doc: RichTextDoc) => doc.content.length === 0 || (doc.content.length === 1 && doc.content[0]!.type === "paragraph" && !doc.content[0]!.content?.length);

// TipTap's own stylesheet also turns ligatures off and gives a line's last space room, which reflows text as it is clicked.
const EDITING_CSS = `.ProseMirror{position:relative;white-space:pre-wrap}
.ProseMirror [contenteditable="false"]{white-space:normal}
.ProseMirror [contenteditable="false"] [contenteditable="true"],.ProseMirror pre{white-space:pre-wrap}
img.ProseMirror-separator{display:inline!important;border:none!important;margin:0!important;width:0!important;height:0!important}
.ProseMirror-gapcursor{display:none;pointer-events:none;position:absolute;margin:0}
.ProseMirror-gapcursor:after{content:"";display:block;position:absolute;top:-2px;width:20px;border-top:1px solid currentColor;animation:ProseMirror-cursor-blink 1.1s steps(2,start) infinite}
@keyframes ProseMirror-cursor-blink{to{visibility:hidden}}
.ProseMirror-hideselection *::selection{background:transparent}
.ProseMirror-hideselection *{caret-color:transparent}
.ProseMirror-focused .ProseMirror-gapcursor{display:block}`;
function holdText(page: Document) {
  if (page.querySelector("style[data-cms-rich]")) return;
  const style = page.createElement("style");
  style.setAttribute("data-cms-rich", "");
  style.textContent = EDITING_CSS;
  page.head.append(style);
}

export function createRichEditor(options: {
  /** The element that becomes the editable surface. Its children are replaced. */
  element: HTMLElement;
  doc: RichTextDoc | undefined;
  host: RichHost;
  /** Called with the new document after each edit. */
  onChange(doc: RichTextDoc): void;
  onBlur?(): void;
  /** The accessible name of the surface. */
  label?: string;
  /** False on the admin's own ground: colors and highlights stay in the text, and the surface draws them in its own colors. */
  drawColors?: boolean;
  /** Notes on words, drawn as the page view draws them, and kept out of the document. */
  notes?: readonly RichNote[];
}): RichEditor {
  const drawn = new Set<Drawn>();
  const listeners = new Set<() => void>();
  const read = (editor: Editor): RichTextDoc => {
    const content = [...((compact(editor.getJSON() as RichTextNode) as RichTextDoc).content ?? [])];
    // An empty paragraph at the end isn't content.
    while (content.length > 0 && content.at(-1)!.type === "paragraph" && !content.at(-1)!.content?.length) content.pop();
    return { type: "doc", content };
  };
  holdText(options.element.ownerDocument);
  const editor = new Editor({
    injectCSS: false,
    element: { mount: options.element },
    extensions: extensions(options.host, drawn, options.drawColors ?? true, options.notes ?? []),
    content: options.doc && !isBlank(options.doc) ? options.doc : blank(),
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", ...(options.label ? { "aria-label": options.label } : {}) },
      transformPastedHTML: (html) => cleanPastedHtml(html, { ...(options.host.styles ? { styles: options.host.styles } : {}), ...(options.host.tokens ? { tokens: options.host.tokens } : {}), ...(options.host.colorRules ? { rules: options.host.colorRules } : {}) }),
    },
    onUpdate: ({ editor: current }) => options.onChange(read(current)),
    onTransaction: () => {
      for (const listener of listeners) listener();
    },
    onBlur: () => options.onBlur?.(),
  });

  const selectedNode = () => {
    const selection = editor.state.selection as { node?: { type: { name: string }; attrs: Record<string, unknown> } };
    return selection.node;
  };
  /** Puts a block at the cursor, or after the image or embed that is selected rather than in its place. */
  const place = (node: RichTextNode) => {
    const chain = editor.chain().focus();
    if (selectedNode()) chain.insertContentAt(editor.state.selection.to, node).run();
    else chain.insertContent(node).run();
  };
  const link = (command: Extract<RichCommand, { type: "link" }>) => {
    const attrs = { href: command.href ?? null, ref: command.ref ?? null };
    if (!attrs.href && !attrs.ref) return;
    if (attrs.href && !safeHref(attrs.href)) return;
    const chain = editor.chain().focus();
    if (editor.isActive("link")) chain.extendMarkRange("link").setMark("link", attrs).run();
    else if (!editor.state.selection.empty) chain.setMark("link", attrs).run();
    else if (command.text) chain.insertContent({ type: "text", text: command.text, marks: [{ type: "link", attrs }] }).run();
  };

  return {
    element: options.element,
    state() {
      const node = selectedNode();
      const mark = editor.getAttributes("link") as { href?: string | null; ref?: string | null };
      const heading = editor.isActive("heading") ? (editor.getAttributes("heading").level as HeadingLevel) : 0;
      const design = (name: DesignMark): DesignValue | null => {
        if (!editor.isActive(name)) return null;
        const attrs = editor.getAttributes(name) as { token?: string | null; legacy?: string | null };
        return attrs.token ? { token: attrs.token } : attrs.legacy ? { legacy: attrs.legacy } : null;
      };
      return {
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        code: editor.isActive("code"),
        strike: editor.isActive("strike"),
        underline: editor.isActive("underline"),
        superscript: editor.isActive("superscript"),
        subscript: editor.isActive("subscript"),
        textColor: design("textColor"),
        highlight: design("highlight"),
        textSize: design("textSize"),
        highlightTheme: editor.isActive("highlightTheme") ? ((editor.getAttributes("highlightTheme") as { theme?: string | null }).theme ?? null) : null,
        block: heading ? `heading${heading}` : editor.isActive("codeBlock") ? "codeBlock" : editor.isActive("paragraph") ? "paragraph" : "other",
        bulletList: editor.isActive("bulletList"),
        orderedList: editor.isActive("orderedList"),
        blockquote: editor.isActive("blockquote"),
        link: editor.isActive("link") ? { ...(mark.href ? { href: mark.href } : {}), ...(mark.ref ? { ref: mark.ref } : {}) } : null,
        hasSelection: !editor.state.selection.empty && !node,
        embed: node?.type.name === "embed" ? (node.attrs.block as Block) : null,
        image: node?.type.name === "image" ? String(node.attrs.asset) : null,
        canUndo: editor.can().undo(),
        canRedo: editor.can().redo(),
        table: editor.isActive("table"),
        indent: Number((heading ? editor.getAttributes("heading") : editor.getAttributes("paragraph")).indent ?? 0),
      };
    },
    run(command) {
      const chain = () => editor.chain().focus();
      switch (command.type) {
        case "bold":
          return void chain().toggleBold().run();
        case "italic":
          return void chain().toggleItalic().run();
        case "code":
          return void chain().toggleCode().run();
        case "strike":
          return void chain().toggleStrike().run();
        case "underline":
          return void chain().toggleUnderline().run();
        case "superscript":
          return void chain().toggleMark("superscript").run();
        case "subscript":
          return void chain().toggleMark("subscript").run();
        case "textColor":
        case "highlight":
        case "textSize":
          return void (command.token ? chain().setMark(command.type, { token: command.token, legacy: null }).run() : chain().unsetMark(command.type, { extendEmptyMarkRange: true }).run());
        case "insertTable":
          return void chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
        case "addRow":
          return void chain().addRowAfter().run();
        case "addColumn":
          return void chain().addColumnAfter().run();
        case "deleteRow":
          return void chain().deleteRow().run();
        case "deleteColumn":
          return void chain().deleteColumn().run();
        case "indent":
        case "outdent":
          editor.commands.focus();
          return void changeIndent(editor, command.type === "indent" ? 1 : -1);
        case "highlightTheme":
          return void (command.theme ? chain().setMark("highlightTheme", { theme: command.theme }).run() : chain().unsetMark("highlightTheme", { extendEmptyMarkRange: true }).run());
        case "snapLegacy": {
          const legacy = (editor.getAttributes(command.mark) as { legacy?: string | null }).legacy;
          const group = options.host.styles?.[DESIGN_MARKS[command.mark].option];
          const inGroup = Object.fromEntries(Object.entries(options.host.tokens ?? {}).filter(([name]) => group && name.startsWith(`${group}.`)));
          const nearest = legacy ? (command.mark === "textSize" ? nearestSizeToken(legacy, inGroup) : nearestColorToken(legacy, inGroup)) : undefined;
          if (nearest) chain().extendMarkRange(command.mark).setMark(command.mark, { token: nearest.token, legacy: null }).run();
          return;
        }
        case "bulletList":
          return void chain().toggleBulletList().run();
        case "orderedList":
          return void chain().toggleOrderedList().run();
        case "blockquote":
          return void chain().toggleBlockquote().run();
        case "codeBlock":
          return void chain().toggleCodeBlock().run();
        case "horizontalRule":
          return void chain().setHorizontalRule().run();
        case "paragraph":
          return void chain().setParagraph().run();
        case "heading":
          return void chain().toggleHeading({ level: command.level }).run();
        case "undo":
          return void chain().undo().run();
        case "redo":
          return void chain().redo().run();
        case "unlink":
          return void chain().extendMarkRange("link").unsetMark("link").run();
        case "remove":
          return void chain().deleteSelection().run();
        case "link":
          return link(command);
        case "image":
          return void place({ type: "image", attrs: { asset: command.asset } });
        case "embed": {
          // A block that is already in the text is replaced where it stands.
          let at = -1;
          editor.state.doc.descendants((node, pos) => {
            if (node.type.name === "embed" && (node.attrs.block as Block | null)?.id === command.block.id) at = pos;
          });
          if (at >= 0) return void editor.view.dispatch(editor.state.tr.setNodeMarkup(at, undefined, { block: command.block }));
          return void place({ type: "embed", attrs: { block: command.block } });
        }
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getDoc: () => read(editor),
    setDoc(doc) {
      editor.commands.setContent(doc && !isBlank(doc) ? doc : blank(), { emitUpdate: false });
    },
    refresh() {
      for (const entry of drawn) entry.draw();
    },
    focus(at) {
      if (at) {
        const found = editor.view.posAtCoords({ left: at.x, top: at.y });
        if (found) return void editor.chain().focus().setTextSelection(found.pos).run();
      }
      editor.commands.focus();
    },
    hasFocus: () => editor.isFocused,
    destroy() {
      listeners.clear();
      editor.destroy();
    },
  };
}
