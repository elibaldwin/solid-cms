import { applyOp, applyResolved, findBlock, labelOf as displayName, pageCss, type Block, type CmsConfig, type EditableDoc, type Op, type ResolvedRefs } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/web";
import { Loading, Show, createEffect, createMemo, createSignal, createStore, deep, flush, snapshot, type Component } from "solid-js";
import type { AnyComponent } from "../component";
import { setEditing } from "../edit";
import { elementToDoc } from "../richtext";
import { dropTargetAt, type Dragged, type DropTarget } from "./dropTarget";
import { Overlay } from "./Overlay";
import { PreviewBlocks } from "./PreviewBlocks";
import { createBlockRegistry } from "./registry";

export interface PreviewDoc extends EditableDoc {
  type: string;
}

export type PreviewEvent =
  | { type: "select"; block: string | null }
  | { type: "hover"; block: string | null }
  /** Text was typed into an element a component marked with `editable()`. The preview's own store catches up when editing ends. */
  | { type: "inline"; block: string; prop: string; value: unknown }
  /** The edited element lost focus. The edits made in it form one undo step. */
  | { type: "inlineEnd" }
  /** A block was dragged within the preview and released on a valid target. */
  | { type: "drop"; block: string; target: DropTarget }
  /** A key pressed while focus is in the preview and not in an editable element. The editor owns the shortcuts. */
  | { type: "key"; key: string; meta: boolean; shift: boolean }
  /** A right-click, at a point of the preview's viewport. The editor shows its own menu there. */
  | { type: "context"; block: string | null; x: number; y: number };

/** What the editor calls on the preview. Both sides are same-origin, so this is a plain object on the iframe's window. */
export interface PreviewBridge {
  /** Replaces the document. Resolves once it is on screen. */
  load(doc: PreviewDoc, resolved: ResolvedRefs): Promise<void>;
  apply(op: Op): void;
  setResolved(resolved: ResolvedRefs): void;
  select(block: string | null): void;
  /** Where a drop at a point of the preview's viewport would land. Also shows the drop indicator there. */
  dropTargetAt(x: number, y: number, dragged: Dragged): DropTarget | null;
  clearDrop(): void;
  /** A block's box in the preview's viewport, for controls the editor draws over the canvas. */
  rectOf(block: string): { left: number; top: number; width: number; height: number } | null;
  /** Custom properties for the overlay (`--cms-overlay-accent` and friends), so outlines follow the editor's theme. */
  setTheme(properties: Readonly<Record<string, string>>): void;
  /** Sets or removes an attribute on the preview's root element: the host's own color-scheme switch, for one. */
  setRootAttribute(name: string, value: string | null): void;
  /** Computed values of CSS properties on a block's first element, for controls that show what an unset property resolves to. */
  computedStyle(block: string, properties: readonly string[]): Record<string, string>;
  on(listener: (event: PreviewEvent) => void): () => void;
}

export const PREVIEW_BRIDGE = "__cmsPreview";
export const PREVIEW_READY = "cms-preview-ready";
/** The id of the style element that holds the page's compiled CSS, in production and in the preview. */
export const STYLES_ID = "cms-styles";

/** The host's page body: whatever it renders around the blocks from the page's own fields. */
export type PageView = Component<{ type: string; fields: Record<string, unknown>; children: JSX.Element }>;

/** Makes `target` equal to `next` without replacing it: the renderer holds on to this object and reads paths from it. */
function replaceResolved(target: ResolvedRefs, next: ResolvedRefs): void {
  for (const path of Object.keys(target)) if (!(path in next)) delete target[path];
  Object.assign(target, next);
}

// Data arrives from the editor's realm. A JSON round trip gives the preview its own plain objects.
const own = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Starts the preview app in the current document: a client-rendered page driven by a Solid store,
 * so each operation from the editor is a fine-grained update.
 */
export function mountPreview(options: { config: CmsConfig<AnyComponent>; root: HTMLElement; PageView: PageView }): PreviewBridge {
  const { config, root } = options;
  const registry = createBlockRegistry();
  const [state, setState] = createStore<{ doc: PreviewDoc | null; resolved: ResolvedRefs; remount: Record<string, number> }>({
    doc: null,
    resolved: {},
    remount: {},
  });
  setEditing(true);
  const [selected, setSelected] = createSignal<string | null>(null);
  const [hovered, setHovered] = createSignal<string | null>(null);
  const [drop, setDrop] = createSignal<DropTarget | null>(null);
  const listeners = new Set<(event: PreviewEvent) => void>();
  const emit = (event: PreviewEvent) => {
    for (const listener of listeners) listener(event);
  };

  const styles = document.createElement("style");
  styles.id = STYLES_ID;
  document.head.append(styles);

  render(
    () => (
      <Loading>
        <Show when={state.doc}>
          {(doc) => {
            const fields = createMemo(() => {
              const data = snapshot(deep(doc().fields)) as Record<string, unknown>;
              const copy = own(data);
              applyResolved(config, doc().type, copy, state.resolved);
              return copy;
            });
            // The same compiler output production puts in the page, re-applied whenever a style changes.
            createEffect(
              () => pageCss(config, doc().blocks),
              (css) => {
                styles.textContent = css;
              },
            );
            return (
              <options.PageView type={doc().type} fields={fields()}>
                <PreviewBlocks config={config} blocks={doc().blocks} resolved={state.resolved} registry={registry} remount={state.remount} />
              </options.PageView>
            );
          }}
        </Show>
      </Loading>
    ),
    root,
  );

  const overlayHost = document.createElement("div");
  overlayHost.setAttribute("data-cms-overlay", "");
  document.body.append(overlayHost);
  render(
    () => <Overlay registry={registry} selected={selected()} hovered={hovered()} drop={drop()} label={(id) => displayName(config.components.get(labelOf(id)), labelOf(id))} />,
    overlayHost,
  );

  const targetAt = (x: number, y: number, dragged: Dragged): DropTarget | null => {
    const doc = state.doc;
    const target = doc ? dropTargetAt({ config, type: doc.type, blocks: doc.blocks, registry, x, y, dragged }) : null;
    setDrop(target);
    return target;
  };

  // Dragging a block within the preview. It starts once the pointer has moved a little, so a click still selects.
  let drag: { id: string; type: string; x: number; y: number; active: boolean } | undefined;
  let suppressClick = false;
  // Inline editing. A marked element becomes editable when it is clicked, with the caret put where the click was.
  // (A press that moves is a drag of the block instead.) While it has focus its DOM is the source of truth; on blur the store catches up and the block is rebuilt from it,
  // because the browser may have replaced the text nodes the renderer was bound to.
  const marked = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>("[data-cms-edit]") : null);
  const inlineValue = (element: HTMLElement) => {
    const block = registry.blockAt(element);
    const prop = element.dataset.cmsEdit!;
    const kind = block ? config.components.get(labelOf(block))?.props[prop]?.kind : undefined;
    if (!block || !kind) return undefined;
    return { block, prop, value: kind === "richText" ? elementToDoc(element) : (element.textContent ?? "") };
  };
  const startEditing = (element: HTMLElement, x: number, y: number) => {
    const block = registry.blockAt(element);
    const kind = block ? config.components.get(labelOf(block))?.props[element.dataset.cmsEdit!]?.kind : undefined;
    if (!kind) return;
    element.setAttribute("contenteditable", kind === "richText" ? "true" : "plaintext-only");
    element.focus();
    const caret = document.caretRangeFromPoint?.(x, y);
    if (caret && element.contains(caret.startContainer)) {
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(caret);
    }
  };
  const typedIn = new WeakSet<HTMLElement>();
  document.addEventListener("input", (event) => {
    const element = marked(event.target);
    const edit = element ? inlineValue(element) : undefined;
    if (!element || !edit) return;
    typedIn.add(element);
    emit({ type: "inline", ...edit });
  });
  document.addEventListener("focusout", (event) => {
    const element = marked(event.target);
    if (!element?.isContentEditable) return;
    element.removeAttribute("contenteditable");
    // A click that typed nothing leaves the block exactly as it was.
    const edit = typedIn.delete(element) ? inlineValue(element) : undefined;
    if (!edit) return;
    setState((draft) => {
      const block = draft.doc ? findBlock(draft.doc.blocks, edit.block) : undefined;
      if (block) block.props[edit.prop] = own(edit.value);
      draft.remount[edit.block] = (draft.remount[edit.block] ?? 0) + 1;
    });
    emit({ type: "inlineEnd" });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && marked(event.target)?.isContentEditable) (event.target as HTMLElement).blur();
  });

  document.addEventListener("pointerdown", (event) => {
    // Inside text that is being edited, a press selects text; it doesn't start dragging the block.
    if (marked(event.target)?.isContentEditable) return void (drag = undefined);
    const id = event.button === 0 ? registry.blockAt(event.target as Node) : undefined;
    drag = id ? { id, type: labelOf(id), x: event.clientX, y: event.clientY, active: false } : undefined;
  });
  document.addEventListener("pointerup", (event) => {
    const session = drag;
    drag = undefined;
    if (!session?.active) return;
    const target = targetAt(event.clientX, event.clientY, session);
    setDrop(null);
    document.documentElement.style.removeProperty("user-select");
    suppressClick = true;
    if (target?.ok) emit({ type: "drop", block: session.id, target });
  });

  const labelOf = (id: string) => {
    const nodes = state.doc?.blocks ?? [];
    const stack: Block[] = [...nodes];
    while (stack.length > 0) {
      const block = stack.pop()!;
      if (block.id === id) return block.type;
      for (const children of Object.values(block.slots ?? {})) stack.push(...children);
    }
    return "";
  };

  document.addEventListener(
    "pointermove",
    (event) => {
      if (drag && (drag.active || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5)) {
        drag.active = true;
        document.documentElement.style.setProperty("user-select", "none");
        targetAt(event.clientX, event.clientY, drag);
        return;
      }
      const block = registry.blockAt(event.target as Node) ?? null;
      if (block === hovered()) return;
      setHovered(block);
      emit({ type: "hover", block });
    },
    true,
  );
  document.addEventListener("pointerleave", () => setHovered(null));
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element;
      if (suppressClick) {
        // The click that ends a drag is not a selection.
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      // Links and form submissions would navigate the preview away from the page being edited.
      if (target.closest("a, button[type=submit], input[type=submit]")) event.preventDefault();
      const block = registry.blockAt(target) ?? null;
      setSelected(block);
      emit({ type: "select", block });
      const text = marked(target);
      if (text && !text.isContentEditable) startEditing(text, event.clientX, event.clientY);
    },
    true,
  );
  document.addEventListener("submit", (event) => event.preventDefault(), true);
  document.addEventListener("contextmenu", (event) => {
    // Text being edited keeps the browser's own menu, with its spelling and paste entries.
    if (marked(event.target)?.isContentEditable) return;
    event.preventDefault();
    const block = registry.blockAt(event.target as Node) ?? null;
    setSelected(block);
    emit({ type: "context", block, x: event.clientX, y: event.clientY });
  });
  document.addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement;
    if (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    const meta = event.metaKey || event.ctrlKey;
    if (meta || event.key === "Delete" || event.key === "Backspace") {
      if (meta && ["z", "y", "d"].includes(event.key.toLowerCase())) event.preventDefault();
      emit({ type: "key", key: event.key, meta, shift: event.shiftKey });
    }
  });

  return {
    async load(doc, resolved) {
      const next = own(doc);
      const used = new Set<string>();
      const stack = [...next.blocks];
      while (stack.length > 0) {
        const block = stack.pop()!;
        used.add(block.type);
        for (const children of Object.values(block.slots ?? {})) stack.push(...children);
      }
      // Loading every component first lets the whole page appear in one synchronous render.
      await Promise.all([...used].map((name) => (config.components.get(name)?.impl as { preload?: () => Promise<unknown> } | undefined)?.preload?.()));
      const data = own(resolved);
      setState((draft) => {
        draft.doc = next;
        replaceResolved(draft.resolved, data);
      });
      flush();
    },
    apply(op) {
      setState((draft) => {
        if (draft.doc) applyOp(draft.doc, own(op));
      });
    },
    setResolved(resolved) {
      const next = own(resolved);
      setState((draft) => replaceResolved(draft.resolved, next));
    },
    select(block) {
      setSelected(block);
    },
    dropTargetAt: targetAt,
    clearDrop: () => void setDrop(null),
    rectOf(block) {
      const rect = registry.rectOf(block);
      return rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null;
    },
    setTheme(properties) {
      for (const [name, value] of Object.entries(properties)) overlayHost.style.setProperty(name, value);
    },
    setRootAttribute(name, value) {
      if (value === null) document.documentElement.removeAttribute(name);
      else document.documentElement.setAttribute(name, value);
    },
    computedStyle(block, properties) {
      const element = registry.nodesOf(block).find((node): node is Element => node instanceof Element);
      if (!element) return {};
      const computed = getComputedStyle(element);
      return Object.fromEntries(properties.map((property) => [property, computed.getPropertyValue(property)]));
    },
    on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
