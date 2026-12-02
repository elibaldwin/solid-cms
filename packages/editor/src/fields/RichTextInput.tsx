import { DEFAULT_HEADINGS, DESIGN_MARKS, applyOp, createBlock, legacyMarks, type Block, type DesignMark, type PropPath, type RichTextDoc, type RichTextStyleOptions } from "@cms/core";
import { INDENT_KEYS, TABLE_KEYS, createRichEditor, type RichCommand, type RichEditor, type RichHost } from "@cms/richtext";
import { Button, Dialog, Field, IconButton, Input, Menu, SegmentedControl, Select } from "@cms/ui";
import { ALargeSmall, Baseline, BetweenHorizontalEnd, BetweenVerticalEnd, Bold, Code, Columns3, Highlighter, Image, Italic, Link2, List, ListIndentDecrease, ListIndentIncrease, ListOrdered, Minus, Pencil, Rows3, SquareCode, SquarePlus, Strikethrough, Subscript, Superscript, Table, TextQuote, Trash2, Underline } from "@cms/ui/icons";
import { For, Show, createEffect, createMemo, createSignal, createStore, onSettled, snapshot, untrack } from "solid-js";
import type { AssetRow } from "../api";
import { AssetDialog } from "../content/assets/AssetPicker";
import { thumbnail } from "../content/assets/model";
import { componentLabel } from "../shell/labels";
import { PropsPanel } from "../page-editor/PropsPanel";
import type { FieldContext } from "./FieldInput";
import { RefPicker } from "./RefPicker";

/** A document as text, whatever order its keys are in: a database hands back JSON with its keys sorted its own way. */
const canon = (value: unknown): string =>
  JSON.stringify(value ?? { type: "doc", content: [] }, (_key, item: unknown) =>
    item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1))) : item,
  );
/** A key as ProseMirror names it ("Alt-Shift-ArrowDown"), as a Mac shows it. */
const keyLabel = (key: string) =>
  key
    .split("-")
    .map((part) => ({ Mod: "⌘", Alt: "⌥", Shift: "⇧", ArrowDown: "↓", ArrowRight: "→", Backspace: "⌫" })[part] ?? part)
    .join("");
const newId = () => `e${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
/** The text styles a field offers: a paragraph, the heading levels it allows, and code. */
const blocksFor = (styles: RichTextStyleOptions) => [
  { value: "paragraph", label: "Paragraph" },
  ...(styles.headings ?? DEFAULT_HEADINGS).map((level) => ({ value: `heading${level}`, label: `Heading ${level}` })),
  { value: "codeBlock", label: "Code" },
];
const DESIGN_TOOLS: Record<DesignMark, { label: string; icon: typeof Baseline }> = {
  textColor: { label: "Text color", icon: Baseline },
  highlight: { label: "Highlight", icon: Highlighter },
  textSize: { label: "Text size", icon: ALargeSmall },
};

/** What a block says in a line, for the card that stands in for it in the panel. */
const summaryOf = (block: Block) =>
  Object.values(block.props ?? {})
    .filter((value): value is string => typeof value === "string" && value !== "")
    .join(" · ")
    .slice(0, 120);

/**
 * The formatting controls of a rich text editor, and the dialogs for the things that need one: a link, an image
 * from the asset library, a block to embed. It drives whichever editor it is given: the one below it in the panel,
 * or the one on the canvas while the same text is being edited there.
 */
function RichToolbar(props: { context: FieldContext; label: string; embeds: readonly string[]; styles: RichTextStyleOptions; editor: RichEditor | undefined }) {
  const [version, setVersion] = createSignal(0);
  createEffect(
    () => props.editor,
    (editor) => editor?.subscribe(() => setVersion((count) => count + 1)),
  );
  const state = createMemo(() => {
    version();
    return props.editor?.state();
  });
  const run = (command: RichCommand) => props.editor?.run(command);
  const designs = () => (Object.keys(DESIGN_MARKS) as DesignMark[]).filter((mark) => props.styles[DESIGN_MARKS[mark].option]);
  const applied = (mark: DesignMark) => {
    const value = state()?.[mark];
    return value && "token" in value ? value.token : undefined;
  };
  const tokensOf = (mark: DesignMark) => Object.keys(props.context.config.tokens).filter((token) => token.startsWith(`${props.styles[DESIGN_MARKS[mark].option]}.`));
  const legacyAtCursor = () => {
    const now = state();
    for (const mark of designs()) {
      const value = now?.[mark];
      if (value && "legacy" in value) return { mark, value: value.legacy };
    }
    return undefined;
  };
  const legacyCount = () => {
    version();
    return legacyMarks(props.editor?.getDoc()).length;
  };
  // A dialog takes the focus, and the browser gives it back without a cursor. So what a dialog decides is done
  // once it has closed, after the editor has been focused again with the selection it had.
  let pending: RichCommand | undefined;
  function closed(): void {
    const command = pending;
    pending = undefined;
    props.editor?.focus();
    if (command) props.editor?.run(command);
  }
  const pages = () => [...props.context.config.pages.keys()];
  // Pages built into the site with one address (ROUTE-2): a link to one is its address.
  const builtIn = () => [...props.context.config.codePages.values()].filter((def) => !def.address.includes(":"));

  const [link, setLink] = createStore({ open: false, kind: "url" as "url" | "page" | "code", href: "", ref: "", text: "", needsText: false, existing: false });
  const openLink = () => {
    // Asked of the editor itself: the memo above may be a keystroke behind at the moment of a click.
    const now = props.editor?.state();
    setLink((draft) => {
      draft.open = true;
      draft.existing = !!now?.link;
      draft.kind = now?.link?.ref ? "page" : builtIn().some((def) => def.address === now?.link?.href) ? "code" : "url";
      draft.href = now?.link?.ref ? "" : (now?.link?.href ?? "");
      draft.ref = now?.link?.ref ?? "";
      draft.text = "";
      draft.needsText = !now?.link && !now?.hasSelection;
    });
  };
  const closeLink = () => setLink((draft) => void (draft.open = false));
  const applyLink = () => {
    const command: RichCommand = { type: "link", ...(link.kind === "page" ? { ref: link.ref } : { href: link.href.trim() }), ...(link.needsText ? { text: link.text || link.href.trim() || "link" } : {}) };
    pending = command;
    closeLink();
  };
  const linkReady = () => (link.kind === "page" ? link.ref !== "" : link.href.trim() !== "") && (!link.needsText || link.kind !== "page" || link.text !== "");

  const [choosingImage, setChoosingImage] = createSignal(false);
  const [embed, setEmbed] = createStore<{ block: Block | null; existing: boolean }>({ block: null, existing: false });
  const openEmbed = (block: Block, existing: boolean) =>
    setEmbed((draft) => {
      draft.block = JSON.parse(JSON.stringify(block)) as Block;
      draft.existing = existing;
    });
  const closeEmbed = () => setEmbed((draft) => void (draft.block = null));
  const changeEmbed = (path: PropPath, value: unknown) =>
    setEmbed((draft) => {
      if (draft.block) applyOp({ fields: draft.block.props, blocks: [] }, { type: "setField", path, value });
    });
  const applyEmbed = () => {
    const block = embed.block ? (JSON.parse(JSON.stringify(snapshot(embed.block))) as Block) : null;
    if (block) pending = { type: "embed", block };
    closeEmbed();
  };
  // The dialog's fields have no issues of the text's to show. One object, so its pickers don't refetch as it is typed in.
  const embedContext: FieldContext = untrack(() => ({ config: props.context.config, api: props.context.api, issues: [] }));
  const tool = (icon: Parameters<typeof IconButton>[0]["icon"], label: string, command: RichCommand, pressed?: () => boolean | undefined, shortcut?: string) => (
    <IconButton icon={icon} size="sm" label={label} shortcut={shortcut} pressed={pressed?.() ?? false} disabled={!props.editor} onClick={() => run(command)} />
  );

  return (
    // A press on a button here must not take the focus from the text, or the selection it applies to would go.
    <div
      class="cms-rich-tools"
      data-cms-rich-ui=""
      role="toolbar"
      aria-label={`${props.label} formatting`}
      onMouseDown={(event) => {
        if (!(event.target as Element).closest("select, input, textarea, dialog, [role=menu], [role=listbox]")) event.preventDefault();
      }}
    >
      <Select
        size="sm"
        aria-label="Text style"
        disabled={!props.editor}
        value={state()?.block === "other" ? "paragraph" : (state()?.block ?? "paragraph")}
        options={blocksFor(props.styles)}
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "paragraph") run({ type: "paragraph" });
          else if (value === "codeBlock") run({ type: "codeBlock" });
          else run({ type: "heading", level: Number(value.slice(-1)) as 1 | 2 | 3 | 4 | 5 | 6 });
        }}
      />
      <span class="cms-rich-group">
        {tool(Bold, "Bold", { type: "bold" }, () => state()?.bold, "⌘B")}
        {tool(Italic, "Italic", { type: "italic" }, () => state()?.italic, "⌘I")}
        {tool(Strikethrough, "Strikethrough", { type: "strike" }, () => state()?.strike)}
        {tool(Underline, "Underline", { type: "underline" }, () => state()?.underline, "⌘U")}
        {tool(Code, "Inline code", { type: "code" }, () => state()?.code)}
        {tool(Superscript, "Superscript", { type: "superscript" }, () => state()?.superscript)}
        {tool(Subscript, "Subscript", { type: "subscript" }, () => state()?.subscript)}
      </span>
      {/* Colors, highlights and sizes: only the tokens of the groups the field names. */}
      <Show when={designs().length > 0}>
        <span class="cms-rich-group">
          <For each={designs()}>
            {(mark) => (
              <Menu
                label={DESIGN_TOOLS[mark].label}
                items={[
                  { label: "None", checked: !state()?.[mark] && !(mark === "highlight" && state()?.highlightTheme), onSelect: () => (run({ type: mark, token: null }), mark === "highlight" && run({ type: "highlightTheme", theme: null })) },
                  ...tokensOf(mark).map((token) => ({ label: token.slice(token.indexOf(".") + 1), checked: applied(mark) === token, onSelect: () => run({ type: mark, token }) })),
                  // The site's named highlight themes come with the highlights (RT-5).
                  ...(mark === "highlight" ? Object.keys(props.context.config.richText.highlightThemes ?? {}).map((theme) => ({ label: `Theme: ${theme.charAt(0)}${theme.slice(1).toLowerCase()}`, checked: state()?.highlightTheme === theme, onSelect: () => run({ type: "highlightTheme", theme }) })) : []),
                ]}
                trigger={(trigger) => <IconButton icon={DESIGN_TOOLS[mark].icon} size="sm" label={DESIGN_TOOLS[mark].label} pressed={!!state()?.[mark]} disabled={!props.editor} {...trigger} />}
              />
            )}
          </For>
        </span>
      </Show>
      {/* A value an import kept that is in no token: said, with a way to bring it into the design system (RT-2). */}
      <Show when={legacyAtCursor()}>
        {(found) => (
          <span class="cms-rich-group cms-rich-legacy-note" role="note">
            <span>
              Not in the design system: <code>{found().value}</code>
            </span>
            <Button size="sm" onClick={() => run({ type: "snapLegacy", mark: found().mark })}>
              Snap to nearest token
            </Button>
            <Button size="sm" variant="ghost" onClick={() => run({ type: found().mark, token: null })}>
              Remove
            </Button>
          </span>
        )}
      </Show>
      <Show when={legacyCount() > 0}>
        <span class="cms-rich-legacy-count cms-muted" data-legacy-count={legacyCount()}>
          {legacyCount() === 1 ? "1 value isn't in the design system" : `${legacyCount()} values aren't in the design system`}
        </span>
      </Show>
      <span class="cms-rich-group">
        {tool(List, "Bullet list", { type: "bulletList" }, () => state()?.bulletList)}
        {tool(ListOrdered, "Numbered list", { type: "orderedList" }, () => state()?.orderedList)}
        {tool(TextQuote, "Quote", { type: "blockquote" }, () => state()?.blockquote)}
        {tool(SquareCode, "Code block", { type: "codeBlock" }, () => state()?.block === "codeBlock")}
        {tool(Minus, "Horizontal rule", { type: "horizontalRule" })}
        <Show when={props.styles?.tables}>{tool(Table, "Insert table", { type: "insertTable" })}</Show>
      </span>
      {/* Paragraphs and headings set in and back out, a step at a time (RT-6). */}
      <Show when={props.styles?.indent}>
        <span class="cms-rich-group" role="group" aria-label="Indent">
          {tool(ListIndentDecrease, "Outdent", { type: "outdent" }, undefined, keyLabel(INDENT_KEYS.outdent))}
          {tool(ListIndentIncrease, "Indent", { type: "indent" }, undefined, keyLabel(INDENT_KEYS.indent))}
        </span>
      </Show>
      {/* In a table: its rows and columns, each with a key (RT-4). */}
      <Show when={state()?.table}>
        <span class="cms-rich-group" role="group" aria-label="Table">
          {tool(BetweenHorizontalEnd, "Add row", { type: "addRow" }, undefined, keyLabel(TABLE_KEYS.addRow))}
          {tool(BetweenVerticalEnd, "Add column", { type: "addColumn" }, undefined, keyLabel(TABLE_KEYS.addColumn))}
          {tool(Rows3, "Delete row", { type: "deleteRow" }, undefined, keyLabel(TABLE_KEYS.deleteRow))}
          {tool(Columns3, "Delete column", { type: "deleteColumn" }, undefined, keyLabel(TABLE_KEYS.deleteColumn))}
        </span>
      </Show>
      <span class="cms-rich-group">
        <IconButton icon={Link2} size="sm" label="Link" pressed={!!state()?.link} disabled={!props.editor} onClick={openLink} />
        <IconButton icon={Image} size="sm" label="Image" disabled={!props.editor} onClick={() => setChoosingImage(true)} />
        <Show when={props.embeds.length > 0}>
          <Menu
            label="Embed a block"
            items={props.embeds.map((name) => ({
              label: componentLabel(props.context.config, name),
              onSelect: () => openEmbed(createBlock(props.context.config, name, newId()), false),
            }))}
            trigger={(trigger) => <IconButton icon={SquarePlus} size="sm" label="Embed a block" disabled={!props.editor} {...trigger} />}
          />
        </Show>
      </span>
      {/* What is selected, when it is an image or a block rather than text. */}
      <Show when={state()?.embed ?? state()?.image}>
        <span class="cms-rich-group cms-rich-selected">
          <Show when={state()?.embed}>
            {(block) => (
              <Button size="sm" icon={Pencil} onClick={() => openEmbed(block(), true)}>
                {`Edit ${componentLabel(props.context.config, block().type).toLowerCase()}`}
              </Button>
            )}
          </Show>
          <Button size="sm" variant="ghost" icon={Trash2} onClick={() => run({ type: "remove" })}>
            Remove
          </Button>
        </span>
      </Show>

      <Dialog
        open={link.open}
        onClose={closeLink}
        onClosed={() => closed()}
        title="Link"
        size="sm"
        footer={
          <>
            <Show when={link.existing}>
              <Button
                variant="ghost"
                onClick={() => {
                  pending = { type: "unlink" };
                  closeLink();
                }}
              >
                Remove link
              </Button>
            </Show>
            <Button variant="ghost" onClick={closeLink}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!linkReady()} onClick={applyLink}>
              Apply
            </Button>
          </>
        }
      >
        <div class="cms-fields">
          <SegmentedControl
            label="Link to"
            fill
            value={link.kind}
            onChange={(kind) =>
              setLink((draft) => {
                draft.kind = kind;
                if (kind === "code") draft.href = builtIn().some((def) => def.address === draft.href) ? draft.href : (builtIn()[0]?.address ?? "");
              })
            }
            options={[{ value: "url", label: "Web address" }, { value: "page", label: "Page" }, ...(builtIn().length > 0 ? [{ value: "code" as const, label: "Built into the site" }] : [])]}
          />
          <Show when={link.kind === "code"}>
            <Field label="Page">
              <Select value={link.href} onChange={(event) => setLink((draft) => void (draft.href = event.currentTarget.value))} options={builtIn().map((def) => ({ value: def.address, label: def.label }))} />
            </Field>
          </Show>
          <Show
            when={link.kind !== "page"}
            fallback={<RefPicker config={props.context.config} api={props.context.api} label="Page" types={pages()} many={false} value={link.ref ? [link.ref] : []} onChange={(ids) => setLink((draft) => void (draft.ref = ids[0] ?? ""))} />}
          >
            <Show when={link.kind === "url"}>
              <Field label="Address">
                <Input type="url" placeholder="https://" value={link.href} onInput={(event) => setLink((draft) => void (draft.href = event.currentTarget.value))} />
              </Field>
            </Show>
          </Show>
          <Show when={link.needsText}>
            <Field label="Text" help="No text selected. Enter the text to show for this link.">
              <Input value={link.text} onInput={(event) => setLink((draft) => void (draft.text = event.currentTarget.value))} />
            </Field>
          </Show>
        </div>
      </Dialog>
      <AssetDialog
        api={props.context.api}
        open={choosingImage()}
        accept="image/*"
        onClose={() => setChoosingImage(false)}
        onClosed={() => closed()}
        onPick={(asset) => void (pending = { type: "image", asset: asset.id })}
      />
      <Dialog
        open={embed.block !== null}
        onClose={closeEmbed}
        onClosed={() => closed()}
        title={embed.block ? componentLabel(props.context.config, embed.block.type) : ""}
        footer={
          <>
            <Button variant="ghost" onClick={closeEmbed}>
              Cancel
            </Button>
            <Button variant="primary" onClick={applyEmbed}>
              {embed.existing ? "Update" : "Insert"}
            </Button>
          </>
        }
      >
        <Show when={embed.block}>
          {(block) => (
            <PropsPanel
              context={embedContext}
              fields={props.context.config.components.get(block().type)?.props ?? {}}
              values={block().props}
              onChange={changeEmbed}
            />
          )}
        </Show>
      </Dialog>
    </div>
  );
}

/**
 * The input for a rich text field: a real editor (ProseMirror, through TipTap) with a toolbar. While the same text
 * is being edited on the canvas, the toolbar drives that editor instead, and this one follows along.
 */
export function RichTextInput(props: {
  context: FieldContext;
  label: string;
  /** The components that may be embedded in this text. */
  embeds: readonly string[];
  /** Its heading levels and token groups. */
  styles: RichTextStyleOptions;
  value: RichTextDoc | undefined;
  onChange: (doc: RichTextDoc) => void;
  /** The editor on the canvas, while it is editing this text. */
  remote?: RichEditor | undefined;
}) {
  let surface: HTMLDivElement | undefined;
  const [local, setLocal] = createSignal<RichEditor>();
  // The field and its context don't change while the input lives.
  const { api, config, embeds, label, styles } = untrack(() => ({ api: props.context.api, config: props.context.config, embeds: props.embeds, label: props.label, styles: props.styles }));
  const assets = new Map<string, AssetRow | null>();
  const host: RichHost = {
    embeds,
    styles,
    tokens: config.tokens,
    colorRules: config.richText,
    ...(config.richText.highlightThemes ? { highlightThemes: config.richText.highlightThemes } : {}),
    image(asset, into) {
      const known = assets.get(asset);
      if (known === undefined) {
        assets.set(asset, null);
        void api.loadAsset(asset).then((loaded) => {
          assets.set(asset, loaded?.asset ?? null);
          local()?.refresh();
        });
      }
      const src = known ? (thumbnail(known, 640) ?? known.url) : undefined;
      if (!src) return void (into.textContent = "Image");
      const img = document.createElement("img");
      img.src = src;
      img.alt = known?.alt ?? "";
      into.replaceChildren(img);
    },
    // In the panel a block is a card: what it is and what it says. The canvas shows the real thing.
    embed(block, into) {
      const name = document.createElement("strong");
      name.textContent = componentLabel(config, block.type);
      const summary = document.createElement("span");
      summary.textContent = summaryOf(block);
      into.replaceChildren(name, summary);
    },
  };
  // What this editor has reported and not yet seen come back as its value. The value arrives a moment after each
  // edit, by which time more may have been typed: an echo of an earlier edit must never replace the text.
  const sent: string[] = [];
  onSettled(() => {
    if (!surface) return;
    const editor = createRichEditor({
      element: surface,
      doc: untrack(() => snapshot(props.value) as RichTextDoc | undefined),
      host,
      label,
      drawColors: false,
      onChange(doc) {
        sent.push(canon(doc));
        props.onChange(doc);
      },
    });
    setLocal(editor);
    return () => editor.destroy();
  });
  // A change that came from elsewhere (the canvas, undo, a reload) is shown.
  createEffect(
    () => [local(), canon(props.value)] as const,
    ([editor, json]) => {
      const echoed = sent.lastIndexOf(json);
      if (echoed >= 0) return void sent.splice(0, echoed + 1);
      if (!editor || canon(editor.getDoc()) === json) return;
      sent.length = 0;
      editor.setDoc(JSON.parse(json) as RichTextDoc);
    },
  );
  return (
    <div class="cms-rich" data-remote={props.remote ? "" : undefined}>
      <RichToolbar context={props.context} label={props.label} embeds={props.embeds} styles={props.styles} editor={props.remote ?? local()} />
      <div
        ref={(element) => {
          surface = element;
        }}
        class="cms-rich-surface"
      />
    </div>
  );
}
