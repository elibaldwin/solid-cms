import { applyOp, applyResolved, pageCss, type Block, type CmsConfig, type EditableDoc, type Op, type ResolvedRefs } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/web";
import { Loading, Show, createEffect, createMemo, createSignal, createStore, flush, snapshot, type Component } from "solid-js";
import type { AnyComponent } from "../component";
import { Overlay } from "./Overlay";
import { PreviewBlocks } from "./PreviewBlocks";
import { createBlockRegistry } from "./registry";

export interface PreviewDoc extends EditableDoc {
  type: string;
}

export type PreviewEvent =
  | { type: "select"; block: string | null }
  | { type: "hover"; block: string | null }
  /** A key pressed while focus is in the preview and not in an editable element. The editor owns the shortcuts. */
  | { type: "key"; key: string; meta: boolean; shift: boolean };

/** What the editor calls on the preview. Both sides are same-origin, so this is a plain object on the iframe's window. */
export interface PreviewBridge {
  /** Replaces the document. Resolves once it is on screen. */
  load(doc: PreviewDoc, resolved: ResolvedRefs): Promise<void>;
  apply(op: Op): void;
  setResolved(resolved: ResolvedRefs): void;
  select(block: string | null): void;
  on(listener: (event: PreviewEvent) => void): () => void;
}

export const PREVIEW_BRIDGE = "__cmsPreview";
export const PREVIEW_READY = "cms-preview-ready";
/** The id of the style element that holds the page's compiled CSS, in production and in the preview. */
export const STYLES_ID = "cms-styles";

/** The host's page body: whatever it renders around the blocks from the page's own fields. */
export type PageView = Component<{ type: string; fields: Record<string, unknown>; children: JSX.Element }>;

// Data arrives from the editor's realm. A JSON round trip gives the preview its own plain objects.
const own = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Starts the preview app in the current document: a client-rendered page driven by a Solid store,
 * so each operation from the editor is a fine-grained update.
 */
export function mountPreview(options: { config: CmsConfig<AnyComponent>; root: HTMLElement; PageView: PageView }): PreviewBridge {
  const { config, root } = options;
  const registry = createBlockRegistry();
  const [state, setState] = createStore<{ doc: PreviewDoc | null; resolved: ResolvedRefs }>({ doc: null, resolved: {} });
  const [selected, setSelected] = createSignal<string | null>(null);
  const [hovered, setHovered] = createSignal<string | null>(null);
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
              const data = snapshot(doc().fields) as Record<string, unknown>;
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
                <PreviewBlocks config={config} blocks={doc().blocks} resolved={state.resolved} registry={registry} />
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
  render(() => <Overlay registry={registry} selected={selected()} hovered={hovered()} label={(id) => labelOf(id)} />, overlayHost);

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
      // Links and form submissions would navigate the preview away from the page being edited.
      if (target.closest("a, button[type=submit], input[type=submit]")) event.preventDefault();
      const block = registry.blockAt(target) ?? null;
      setSelected(block);
      emit({ type: "select", block });
    },
    true,
  );
  document.addEventListener("submit", (event) => event.preventDefault(), true);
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
      setState((draft) => {
        draft.doc = next;
        draft.resolved = own(resolved);
      });
      flush();
    },
    apply(op) {
      setState((draft) => {
        if (draft.doc) applyOp(draft.doc, own(op));
      });
    },
    setResolved(resolved) {
      setState((draft) => {
        draft.resolved = own(resolved);
      });
    },
    select(block) {
      setSelected(block);
    },
    on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
