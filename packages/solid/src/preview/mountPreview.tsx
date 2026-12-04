import {
  FRAGMENT,
  FRAGMENT_SEP,
  FRAGMENT_SLOT,
  FRAGMENT_TYPE,
  applyOp,
  applyResolved,
  blocksCss,
  fieldAtPath,
  parseFieldPath,
  findBlock,
  fragmentIdOf,
  fragmentRoots,
  labelOf as displayName,
  overridesOf,
  withOverrides,
  regionInstance,
  regionOfFragment,
  regionsOf,
  resolveRichText,
  type AnyField,
  type Block,
  type CmsConfig,
  type PropPath,
  type EditableDoc,
  type Op,
  type RegionDef,
  type ResolvedFragment,
  type ResolvedRefs,
  type RichTextDoc,
  type RichTextStyleOptions,
  emptyQueryResult,
} from "@cms/core";
import type { RichEditor, RichHost, RichNote } from "@cms/richtext";
import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/web";
import { Loading, Show, createEffect, createMemo, createSignal, createStore, deep, flush, snapshot, type Component } from "solid-js";
import type { AnyComponent } from "../component";
import { setEditing, setSelectedBlock } from "../edit";
import { EmbedContext } from "../embeds";
import { Image, type ImageAsset } from "../Image";
import { LayoutContext, type Layout, type LayoutParts } from "../layout";
import { dropTargetAt, type Dragged, type DropTarget } from "./dropTarget";
import { Overlay, type Mark } from "./Overlay";
import { PreviewBlocks, renderEmbed } from "./PreviewBlocks";
import { createBlockRegistry, type BlockRegistry } from "./registry";

/** The remount key of the page around the blocks: what its own fields draw. */
const PAGE_KEY = "$page";
/**
 * FRAME-1: on the canvas a frame a block draws (a map, a video, a chart) doesn't take the pointer, so a press over it
 * acts on the block, until that block itself is selected; then the frame answers as on the page until the selection
 * moves away. Set to false for frames never to take the pointer on the canvas.
 */
const FRAMES_ANSWER_WHEN_SELECTED = true;
const FRAMES = "iframe, embed, object";

/** The value at a path in an object of values. */
const getAt = (values: Record<string, unknown>, path: readonly (string | number)[]): unknown =>
  path.reduce<unknown>((at, step) => (at && typeof at === "object" ? (at as Record<string | number, unknown>)[step] : undefined), values);
/** Sets the value at a path, making the objects and lists on the way. */
function setAt(values: Record<string, unknown>, path: readonly (string | number)[], value: unknown): void {
  let at = values as Record<string | number, unknown>;
  for (const [index, step] of path.slice(0, -1).entries()) {
    if (!at[step] || typeof at[step] !== "object") at[step] = typeof path[index + 1] === "number" ? [] : {};
    at = at[step] as Record<string | number, unknown>;
  }
  at[path.at(-1)!] = value;
}

export interface PreviewDoc extends EditableDoc {
  type: string;
}

export type PreviewEvent =
  | { type: "select"; block: string | null }
  | { type: "hover"; block: string | null }
  /**
   * Text was typed into an element marked with `editable()`: a prop of the block it is in, at a path, or, outside any
   * block, a field of the page (INLINE-1, INLINE-2). The preview's own store catches up when editing ends.
   */
  | { type: "inline"; block: string | null; path: PropPath; value: unknown }
  /** A marked element whose field can't be typed into (a byline, a date, a photo) was clicked: the editor shows that field (INLINE-4). */
  | { type: "field"; block: string | null; path: PropPath }
  /** The edited element lost focus. The edits made in it form one undo step. */
  | { type: "inlineEnd" }
  /** Rich text is being edited in place. The editor's own toolbar drives `editor`; null when editing has ended. */
  | { type: "rich"; block: string | null; prop: string; editor: RichEditor | null }
  /** A block was dragged within the preview and released on a valid target. */
  | { type: "drop"; block: string; target: DropTarget }
  /** A key pressed while focus is in the preview and not in an editable element. The editor owns the shortcuts. */
  | { type: "key"; key: string; meta: boolean; shift: boolean }
  /** A right-click, at a point of the preview's viewport. The editor shows its own menu there. */
  | { type: "context"; block: string | null; x: number; y: number }
  /** A layout region was clicked, or its Edit button pressed: the editor selects it, to edit it from the page (REGION-3). */
  | { type: "region"; name: string; action: "edit" }
  /** With a region in scope, the page around it was clicked: the editor goes back to the page, at the block clicked, if any. */
  | { type: "page"; block: string | null }
  /** The box a fragment on its own is drawn in was resized by its handle (PROTO-1). */
  | { type: "parent"; width: number };

/** What the editor calls on the preview. Both sides are same-origin, so this is a plain object on the iframe's window. */
export interface PreviewBridge {
  /**
   * Replaces the document, and the fragments it uses. Resolves once it is on screen.
   * While a scope is set (see `setScope`) this and everything else here is about the fragment in scope instead:
   * `load` replaces that fragment's content, `apply` edits it, and block ids are the fragment's own.
   */
  load(doc: PreviewDoc, resolved: ResolvedRefs, fragments?: Record<string, ResolvedFragment>): Promise<void>;
  apply(op: Op): void;
  setResolved(resolved: ResolvedRefs, fragments?: Record<string, ResolvedFragment>): void;
  /**
   * Narrows editing to one fragment, as one instance of it on the page shows it. The page stays on screen around it,
   * and every other instance of the fragment follows the edits. Null widens it to the page again.
   */
  setScope(scope: { instance: string; fragment: string } | null): void;
  select(block: string | null): void;
  /** Where a drop at a point of the preview's viewport would land. Also shows the drop indicator there. */
  dropTargetAt(x: number, y: number, dragged: Dragged): DropTarget | null;
  clearDrop(): void;
  /** A block's box in the preview's viewport, for controls the editor draws over the canvas. */
  rectOf(block: string): { left: number; top: number; width: number; height: number } | null;
  /** Notes for the layout regions' outline labels, by region name: "unpublished" for one with unpublished changes. */
  setRegionNotes(notes: Readonly<Record<string, string>>): void;
  /**
   * Shows the page only to be looked at, for a comparison (DIFF-2): nothing is selected, hovered, edited or dragged, links
   * don't go anywhere, and the blocks given are outlined in their tone. Null makes it editable again.
   */
  compare(marks: readonly Mark[] | null): void;
  /** Custom properties for the overlay (`--cms-overlay-accent` and friends), so outlines follow the editor's theme. */
  setTheme(properties: Readonly<Record<string, string>>): void;
  /** Sets or removes an attribute on the preview's root element: the host's own color-scheme switch, for one. */
  setRootAttribute(name: string, value: string | null): void;
  /** Computed values of CSS properties on a block's first element, for controls that show what an unset property resolves to. */
  computedStyle(block: string, properties: readonly string[]): Record<string, string>;
  /** Ends rich text editing on the canvas, if there is any: the editor's attention has gone elsewhere. */
  endRich(): void;
  /**
   * Draws a fragment on its own in a box this wide, standing for the block it is placed in (PROTO-1): the page's width
   * still decides the breakpoint, and the box decides the room. Its corner resizes it. Null draws it at the page's width.
   */
  setParent(width: number | null): void;
  on(listener: (event: PreviewEvent) => void): () => void;
}

export const PREVIEW_BRIDGE = "__cmsPreview";
export const PREVIEW_READY = "cms-preview-ready";
/** The id of the style element that holds the page's compiled CSS, in production and in the preview. */
export const STYLES_ID = "cms-styles";
/** The id of the style element that holds the layout regions' compiled CSS. */
export const LAYOUT_STYLES_ID = "cms-layout-styles";

/** The host's page body: whatever it renders around the blocks from the page's own fields. */
/**
 * A page type's own view around its blocks: its fields, the results of the queries the page type runs once per page
 * (NEEDS-2) by name, and its blocks as stored, for a shell that draws what isn't a block, or draws a block's options
 * in a place of its own (SHELL-2).
 */
export type PageView = Component<{ type: string; fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>>; blocks?: readonly Block[]; children: JSX.Element }>;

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
export function mountPreview(options: { config: CmsConfig<AnyComponent>; root: HTMLElement; PageView: PageView; Layout?: Layout | undefined }): PreviewBridge {
  const { config } = options;
  // The site's layout, drawn around the page when the site has regions to show in it (PREVIEW-1).
  const LayoutView = options.Layout && config.regions.size > 0 ? options.Layout : undefined;
  const regions = [...config.regions.values()].map((region) => ({ region, blocks: [regionInstance(region)] }));
  let root = options.root;
  // The layout draws its own <main>, so the preview's root can't be one.
  if (LayoutView && root.localName === "main") {
    const host = document.createElement("div");
    host.id = root.id;
    root.replaceWith(host);
    root = host;
  }
  const registry = createBlockRegistry();
  const [state, setState] = createStore<{ doc: PreviewDoc | null; resolved: ResolvedRefs; remount: Record<string, number>; fragments: Record<string, ResolvedFragment> }>({
    doc: null,
    resolved: {},
    remount: {},
    fragments: {},
  });
  // The fragment instance being edited in place, if any. A plain mirror of the signal, for the event listeners.
  const [scope, setScopeSignal] = createSignal<{ instance: string; fragment: string } | null>(null);
  let scoped: { instance: string; fragment: string; prefix: string } | null = null;
  // The regions whose content the editor has taken over, by fragment id: their editing sessions keep them up to date.
  const held = new Set<string>();
  const prefix = () => scoped?.prefix ?? "";
  /** A block's id as the editor knows it: without the scope's prefix, and for anything inside a fragment instance, the instance. */
  const relative = (full: string | undefined): string | undefined => {
    if (full === undefined || !full.startsWith(prefix())) return undefined;
    const rest = full.slice(prefix().length);
    const at = rest.indexOf(FRAGMENT_SEP);
    return at < 0 ? rest : rest.slice(0, at);
  };
  // The registry as the editor's ids see it. Everything below works through this, so it never meets an id it can't place.
  const view: BlockRegistry = {
    set: registry.set,
    setGroup: registry.setGroup,
    delete: registry.delete,
    nodesOf: (id) => registry.nodesOf(prefix() + id),
    blockAt: (node) => relative(registry.blockAt(node)),
    rectOf: (id) => registry.rectOf(prefix() + id),
  };
  type Draft = { doc: PreviewDoc | null; fragments: Record<string, ResolvedFragment>; resolved: ResolvedRefs };
  /** What is being edited: the page, or the fragment in scope as a document of its own. */
  const editing = (from: Draft): (EditableDoc & { type: string; resolved: ResolvedRefs }) | undefined => {
    if (!scoped) return from.doc ? { type: from.doc.type, fields: from.doc.fields, blocks: from.doc.blocks, resolved: from.resolved } : undefined;
    const fragment = from.fragments[scoped.fragment];
    // A fragment's fields are its name and its parameters, which sit on the same object as its blocks.
    return fragment ? { type: FRAGMENT_TYPE, fields: fragment as unknown as Record<string, unknown>, blocks: fragment.blocks, resolved: fragment.resolved } : undefined;
  };
  const blocksNow = () => editing(state)?.blocks ?? [];
  setEditing(true);
  const [selected, setSelected] = createSignal<string | null>(null);
  const [marks, setMarks] = createSignal<readonly Mark[] | null>(null);
  // Read by the document's listeners, which are not reactive scopes.
  let comparing = false;
  const [hovered, setHovered] = createSignal<string | null>(null);
  // RING-1: the text being edited, outlined by the preview around its own box, not by the site's focus ring.
  const [editingText, setEditingText] = createSignal<HTMLElement | null>(null);
  const editingNow = (element: HTMLElement | null) => {
    editingText()?.removeAttribute("data-cms-editing");
    element?.setAttribute("data-cms-editing", "");
    setEditingText(element);
  };
  /** Whether the pointer is over the fragment in scope: with nothing selected, its boundary shows only then (PROTO-4). */
  const [overScope, setOverScope] = createSignal(false);
  const [parent, setParentSignal] = createSignal<number | null>(null);
  // The same width for the observer, which is not a reactive scope: only a width the handle made is sent back.
  let parentWidth: number | null = null;
  let parentWatch: ResizeObserver | undefined;
  const watchParent = (box: HTMLElement) => {
    parentWatch ??= new ResizeObserver(([entry]) => {
      const width = Math.round((entry?.target as HTMLElement | undefined)?.offsetWidth ?? 0);
      if (parentWidth !== null && width > 0 && width !== parentWidth) {
        parentWidth = width;
        emit({ type: "parent", width });
      }
    });
    parentWatch.disconnect();
    parentWatch.observe(box);
  };
  const [drop, setDrop] = createSignal<DropTarget | null>(null);
  const listeners = new Set<(event: PreviewEvent) => void>();
  const emit = (event: PreviewEvent) => {
    for (const listener of listeners) listener(event);
  };

  const styles = document.createElement("style");
  styles.id = STYLES_ID;
  document.head.append(styles);
  // The regions' styles, apart from the page's, as the published page has them.
  const layoutStyles = document.createElement("style");
  layoutStyles.id = LAYOUT_STYLES_ID;
  if (LayoutView) document.head.append(layoutStyles);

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
            // Styles are found by walking the tree as production sees it: fragments filled in, each block under its full id.
            // Only ids, styles and structure are read, so typing in a prop doesn't recompile the stylesheet.
            const styled = (blocks: readonly Block[], before = "", trail: readonly string[] = []): Block[] =>
              blocks.map((block) => {
                const id = before + block.id;
                if (block.type === FRAGMENT) {
                  const fid = fragmentIdOf(block);
                  const fragment = fid !== undefined && !trail.includes(fid) ? state.fragments[fid] : undefined;
                  // An instance's style parameters are part of the styles of the blocks it shows.
                  return { id, type: FRAGMENT, props: {}, slots: { [FRAGMENT_SLOT]: fragment ? styled(withOverrides(fragment, overridesOf(block)), id + FRAGMENT_SEP, [...trail, fid!]) : [] } };
                }
                const copy: Block = { id, type: block.type, props: {} };
                if (block.styles) copy.styles = block.styles;
                if (block.variant !== undefined) copy.variant = block.variant;
                if (block.slots) copy.slots = Object.fromEntries(Object.entries(block.slots).map(([name, children]) => [name, styled(children, before, trail)]));
                return copy;
              });
            createEffect(
              // The tokens are in the site's stylesheet, which the preview links as the page does (CSSFILE-3).
              () => blocksCss(config, styled(doc().blocks)),
              (css) => {
                styles.textContent = css;
              },
            );
            // A fragment is drawn as itself: no page view around it, no layout, no region (BARE-1).
            const alone = () => doc().type === FRAGMENT_TYPE;
            const drawn = createMemo(() => (alone() ? [] : regionsOf(config, doc().type).map((region) => region.name)));
            createEffect(
              () => (LayoutView ? blocksCss(config, styled(regions.filter((each) => drawn().includes(each.region.name)).flatMap((each) => each.blocks))) : ""),
              (css) => {
                layoutStyles.textContent = css;
              },
            );
            // The page type's own queries, resolved with the page, as the blocks that read them get them.
            const pageQueries = () => Object.fromEntries(Object.keys(config.pages.get(doc().type)?.queries ?? {}).map((name) => [name, state.resolved[`blocks/$page/${name}`]?.[0] ?? emptyQueryResult()]));
            // Drawn again when a page field typed into on the canvas is done: the browser replaced its text nodes.
            const pageView = () => (
              <Show when={String(state.remount[PAGE_KEY] ?? 0)} keyed>
                {(_drawn) => (
                  <Show
                    when={!alone()}
                    fallback={
                      <Show when={parent()} fallback={<PreviewBlocks config={config} blocks={doc().blocks} resolved={state.resolved} registry={registry} remount={state.remount} fragments={state.fragments} />}>
                        {(width) => (
                          <div
                            ref={watchParent}
                            data-cms-parent=""
                            style={{ width: `${width()}px`, "max-width": "100%", resize: "horizontal", overflow: "auto", outline: "1px dashed color-mix(in srgb, currentColor 40%, transparent)" }}
                          >
                            <PreviewBlocks config={config} blocks={doc().blocks} resolved={state.resolved} registry={registry} remount={state.remount} fragments={state.fragments} />
                          </div>
                        )}
                      </Show>
                    }
                  >
                    <options.PageView type={doc().type} fields={fields()} queries={pageQueries()} blocks={doc().blocks}>
                      <PreviewBlocks config={config} blocks={doc().blocks} resolved={state.resolved} registry={registry} remount={state.remount} fragments={state.fragments} />
                    </options.PageView>
                  </Show>
                )}
              </Show>
            );
            // A region is one instance of its fragment, which nothing on the page can select or drop into (PREVIEW-2).
            const parts: LayoutParts = {
              Page: () => pageView(),
              Region: (region) => (
                <Show when={drawn().includes(region.name) ? regions.find((each) => each.region.name === region.name) : undefined} keyed>
                  {(found) => <PreviewBlocks config={config} blocks={found.blocks} resolved={state.resolved} registry={registry} remount={state.remount} fragments={state.fragments} bare />}
                </Show>
              ),
            };
            return (
              <EmbedContext value={(block) => renderEmbed(config, block)}>
                {LayoutView ? (
                  <Show when={!alone()} fallback={pageView()}>
                    <LayoutContext value={parts}>
                      <LayoutView />
                    </LayoutContext>
                  </Show>
                ) : (
                  pageView()
                )}
              </EmbedContext>
            );
          }}
        </Show>
      </Loading>
    ),
    root,
  );

  const [hoveredRegion, setHoveredRegion] = createSignal<RegionDef | null>(null);
  const [hoveredField, setHoveredField] = createSignal<{ element: HTMLElement; label: string } | null>(null);
  /** The layout region a node is inside, other than one in scope. Its blocks aren't what is being edited (PREVIEW-2). */
  const regionAt = (node: Node | null): RegionDef | undefined => {
    if (!LayoutView || !node) return undefined;
    return regions.find((each) => each.region.fragment !== scoped?.fragment && registry.nodesOf(each.region.fragment).some((top) => top === node || top.contains(node)))?.region;
  };
  /** Whether a node is inside the fragment instance in scope. */
  const inScope = (node: Node | null) => !!scoped && !!node && registry.nodesOf(scoped.instance).some((top) => top === node || top.contains(node));
  /** The page's block a node is in, as the page knows it: a block inside a fragment instance is the instance. */
  const pageBlockAt = (node: Node) => registry.blockAt(node)?.split(FRAGMENT_SEP)[0] ?? null;
  const [regionNotes, setRegionNotesSignal] = createSignal<Readonly<Record<string, string>>>({});
  const noted = (region: RegionDef, label: string) => (regionNotes()[region.name] ? `${label} · ${regionNotes()[region.name]}` : label);
  const editRegion = (name: string) => {
    setHoveredRegion(null);
    emit({ type: "region", name, action: "edit" });
  };
  const boundaryLabel = (fragment: string) => {
    const region = regionOfFragment(config, fragment);
    return region ? noted(region, `${region.label} · every page`) : `Fragment: ${state.fragments[fragment]?.name ?? ""}`;
  };
  const overlayHost = document.createElement("div");
  overlayHost.setAttribute("data-cms-overlay", "");
  document.body.append(overlayHost);
  const frameStyles = document.createElement("style");
  frameStyles.textContent = `:where(${FRAMES}) { pointer-events: none; } [data-cms-editing] { outline: none !important; }`;
  document.head.append(frameStyles);
  // Keys typed while a frame has the focus stay in it; once the pointer is back on the page, the editor's are the page's.
  document.addEventListener("pointermove", () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.matches(FRAMES)) active.blur();
  });
  render(() => {
    // What a component asks with useSelected (SHEET-2): the selected block under its full key.
    createEffect(selected, (block) => setSelectedBlock(block === null ? null : prefix() + block, registry.nodesOf));
    createEffect(
      () => (FRAMES_ANSWER_WHEN_SELECTED ? selected() : null),
      (block) => {
        if (!block) return;
        const opened = new Map<HTMLElement, string>();
        // The selected block's own frames, not those of a block inside it, also those it draws later (a chart's).
        const open = () => {
          for (const node of view.nodesOf(block)) {
            if (!(node instanceof Element)) continue;
            for (const frame of [...(node.matches(FRAMES) ? [node] : []), ...node.querySelectorAll(FRAMES)]) {
              if (!(frame instanceof HTMLElement) || opened.has(frame) || view.blockAt(frame) !== block) continue;
              opened.set(frame, frame.style.getPropertyValue("pointer-events"));
              frame.style.setProperty("pointer-events", "auto");
            }
          }
        };
        open();
        const later = new MutationObserver(open);
        for (const node of view.nodesOf(block)) later.observe(node, { childList: true, subtree: true });
        return () => {
          later.disconnect();
          for (const [frame, before] of opened) {
            if (before) frame.style.setProperty("pointer-events", before);
            else frame.style.removeProperty("pointer-events");
            if (document.activeElement === frame) frame.blur();
          }
        };
      },
    );
    // Each read once: a mark built from a value that has since gone would read it as null.
    const fieldMark = createMemo(() => {
      const field = hoveredField();
      return field ? { rect: () => hoveredField()?.element.getBoundingClientRect(), label: field.label } : null;
    });
    const boundaryMark = createMemo(() => {
      const now = scope();
      if (!now || (!selected() && !overScope())) return null;
      const { instance, fragment } = now;
      return { rect: () => registry.rectOf(scope()?.instance ?? instance), label: boundaryLabel(fragment) };
    });
    const regionMark = createMemo(() => {
      const region = hoveredRegion();
      if (!region) return null;
      const { fragment, label, name } = region;
      return { rect: () => registry.rectOf(hoveredRegion()?.fragment ?? fragment), label: noted(region, `${label} · used on every page`), name: label, edit: () => editRegion(hoveredRegion()?.name ?? name) };
    });
    return (
      <Overlay
        registry={view}
        selected={selected()}
        hovered={hovered()}
        marks={marks() ?? []}
        drop={drop()}
        label={(id) => fragmentName(id) ?? displayName(config.components.get(labelOf(id)), labelOf(id))}
        fragment={(id) => fragmentName(id) !== undefined}
        field={fieldMark()}
        boundary={boundaryMark()}
        region={regionMark()}
        editing={editingText()}
      />
    );
  }, overlayHost);

  const targetAt = (x: number, y: number, dragged: Dragged): DropTarget | null => {
    if (regionAt(document.elementFromPoint(x, y))) {
      setDrop(null);
      return null;
    }
    const doc = editing(state);
    const target = doc ? dropTargetAt({ config, type: doc.type, blocks: doc.blocks, registry: view, x, y, dragged }) : null;
    setDrop(target);
    return target;
  };

  // Dragging a block within the preview. It starts once the pointer has moved a little, so a click still selects.
  let drag: { id: string; type: string; roots?: readonly string[]; x: number; y: number; active: boolean } | undefined;
  /** For a fragment instance: the components at the top of its fragment, which decide where it may be moved to. */
  const rootsOf = (id: string) => {
    const block = findBlock(blocksNow(), id);
    const fragment = block?.type === FRAGMENT ? fragmentIdOf(block) : undefined;
    return fragment === undefined ? undefined : fragmentRoots(snapshot(state.fragments) as Record<string, ResolvedFragment>, fragment);
  };
  let suppressClick = false;
  // Inline editing. A marked element becomes editable when it is clicked, with the caret put where the click was.
  // (A press that moves is a drag of the block instead.) While it has focus its DOM is the source of truth; on blur the store catches up and the block is rebuilt from it,
  // because the browser may have replaced the text nodes the renderer was bound to.
  const marked = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>("[data-cms-edit]") : null);
  /**
   * What a marked element edits: a prop of the block it is in, at its path, or, outside every block while the page is
   * what is edited, a field of the page's own (INLINE-1). Undefined when the path names no field.
   */
  const inlineTarget = (element: HTMLElement): { block: string | null; path: (string | number)[]; mark: string; field: AnyField } | undefined => {
    const mark = element.dataset.cmsEdit!;
    const path = parseFieldPath(mark);
    const block = view.blockAt(element) ?? null;
    if (block) {
      const def = config.components.get(labelOf(block));
      const field = def ? fieldAtPath(def.props, path) : undefined;
      return field ? { block, path, mark, field } : undefined;
    }
    if (scoped || registry.blockAt(element) !== undefined || !state.doc) return undefined;
    const field = fieldAtPath(config.types.get(state.doc.type)?.fields ?? {}, path);
    return field ? { block: null, path, mark, field } : undefined;
  };
  const typeable = (field: AnyField) => field.kind === "text" || field.kind === "richText";
  const inlineValue = (element: HTMLElement) => {
    const target = inlineTarget(element);
    if (!target || target.field.kind !== "text") return undefined;
    return { block: target.block, path: target.path, value: element.textContent ?? "" };
  };
  /** Where a target's value is kept in a draft of the preview's store: a block's props, or the page's fields. */
  const holderOf = (draft: Draft, target: { block: string | null }): Record<string, unknown> | undefined =>
    target.block === null ? (draft.doc?.fields as Record<string, unknown> | undefined) : findBlock(editing(draft)?.blocks ?? [], target.block)?.props;
  /** Marks a target's rendering to be drawn again: its block, or, for a page field, the page around the blocks. */
  const redraw = (draft: Draft & { remount: Record<string, number> }, target: { block: string | null }) => {
    const key = target.block === null ? PAGE_KEY : prefix() + target.block;
    draft.remount[key] = (draft.remount[key] ?? 0) + 1;
  };

  // Rich text is edited in place by the same editor the props panel uses, mounted on the marked element.
  // Its toolbar lives in the editor's window, so losing focus doesn't end it: Escape, a press elsewhere on the page,
  // or the editor saying so does. Then the store takes the document and the block is rebuilt from it.
  let rich: { element: HTMLElement; block: string | null; path: (string | number)[]; prop: string; editor: RichEditor; changed: boolean } | undefined;
  // The element that was clicked, for the moment it takes the editor to arrive. Keys pressed then are the text's, not the block's.
  let awaited: HTMLElement | undefined;
  // The editor library, once it has been fetched. Held here because even a repeated import() answers later, not at once,
  // and a click has to put the editor under the cursor before the next key arrives.
  let library: typeof import("@cms/richtext") | undefined;
  const loadLibrary = async () => (library ??= await import("@cms/richtext"));
  const drawings = new WeakMap<HTMLElement, () => void>();
  const draw = (into: HTMLElement, view: () => JSX.Element) => {
    drawings.get(into)?.();
    into.replaceChildren();
    drawings.set(into, render(() => <Loading>{view()}</Loading>, into));
  };
  const richHost = (path: string, field: { embeds?: readonly string[]; styles?: RichTextStyleOptions } | undefined): RichHost => ({
    embeds: field?.embeds ?? [],
    styles: field?.styles ?? {},
    tokens: config.tokens,
    colorRules: config.richText,
    ...(config.richText.highlightThemes ? { highlightThemes: config.richText.highlightThemes } : {}),
    image(asset, into) {
      // What the page has already resolved knows this asset, unless it was put in a moment ago.
      const known = Object.values(editing(state)?.resolved ?? {})
        .flat()
        .find((value) => (value as { id?: string; type?: string } | null)?.id === asset && (value as { type?: string }).type === "asset");
      const found = known ? own(known as ImageAsset) : undefined;
      draw(into, () => <Image asset={found} />);
    },
    embed(block, into) {
      const doc: RichTextDoc = { type: "doc", content: [{ type: "embed", attrs: { block: own(block) } }] };
      const resolved = resolveRichText(config, doc, path, own(snapshot(editing(state)?.resolved ?? {})) as ResolvedRefs).content[0]!.attrs!.block as Block;
      draw(into, () => renderEmbed(config, resolved));
    },
    release: (into) => drawings.get(into)?.(),
  });
  const endRich = () => {
    if (!rich) return;
    const { block, path, prop, editor, changed } = rich;
    rich = undefined;
    editingNow(null);
    const value = editor.getDoc();
    editor.destroy();
    setState((draft) => {
      const holder = holderOf(draft, { block });
      if (holder && changed) setAt(holder, path, own(value));
      // The editor replaced what the renderer had put in the element, so it is drawn again either way.
      redraw(draft, { block });
    });
    emit({ type: "rich", block, prop, editor: null });
    if (changed) emit({ type: "inlineEnd" });
  };
  /**
   * NOTES-1: the notes on words the page drew in the text, read before the rich editor takes the element over, so it draws
   * them too: each one's words, and a copy of the site's mark after them, a widget that can't be typed into.
   */
  const drawnNotes = (element: HTMLElement): RichNote[] =>
    [...element.querySelectorAll<HTMLElement>("label.cms-annotation")].flatMap((label) => {
      const words = label.querySelector(".cms-annotation-text")?.textContent ?? "";
      const drawn = [...(label.querySelector(".cms-annotation-open")?.childNodes ?? [])].map((node) => node.cloneNode(true));
      const mark = () => {
        const copy = document.createElement("span");
        copy.className = "cms-annotation-open";
        copy.setAttribute("aria-hidden", "true");
        copy.append(...drawn.map((node) => node.cloneNode(true)));
        return copy;
      };
      return words ? [{ words, mark }] : [];
    });
  type Target = NonNullable<ReturnType<typeof inlineTarget>>;
  const startRich = (element: HTMLElement, target: Target, x: number, y: number) => {
    endRich();
    // The editor is a large library, loaded apart from the page. `load` fetched it if the page had rich text then.
    // Only when the page's first rich text block was added since is there anything to wait for.
    if (library) return mountRich(library, element, target, x, y);
    awaited = element;
    element.setAttribute("contenteditable", "true");
    editingNow(element);
    element.focus();
    void loadLibrary().then((loaded) => {
      if (awaited !== element) return;
      awaited = undefined;
      if (!rich && element.isConnected) mountRich(loaded, element, target, x, y);
    });
  };
  const mountRich = ({ createRichEditor }: typeof import("@cms/richtext"), element: HTMLElement, target: Target, x: number, y: number) => {
    const { block, path, mark } = target;
    const field = target.field as AnyField & { embeds?: readonly string[]; styles?: RichTextStyleOptions };
    const holder = block === null ? state.doc?.fields : findBlock(blocksNow(), block)?.props;
    const stored = holder ? getAt(holder as Record<string, unknown>, path) : undefined;
    const notes = drawnNotes(element);
    const editor = createRichEditor({
      element,
      doc: stored ? own(snapshot(stored) as RichTextDoc) : undefined,
      host: richHost(block === null ? mark.replaceAll(".", "/") : `blocks/${block}/${mark.replaceAll(".", "/")}`, field),
      label: displayName(field, String(path.at(-1))),
      notes,
      onChange(doc) {
        if (rich) rich.changed = true;
        emit({ type: "inline", block, path, value: doc });
      },
    });
    rich = { element, block, path, prop: mark, editor, changed: false };
    editingNow(element);
    // The editor takes the focus a frame later. Taking it now means the very next key is the text's.
    element.focus({ preventScroll: true });
    editor.focus({ x, y });
    emit({ type: "rich", block, prop: mark, editor });
  };

  const startEditing = (element: HTMLElement, x: number, y: number) => {
    const target = inlineTarget(element);
    if (!target) return;
    // A field that can't be typed into is shown in the editor's panel instead (INLINE-4).
    if (!typeable(target.field)) return emit({ type: "field", block: target.block, path: target.path });
    if (target.field.kind === "richText") return void startRich(element, target, x, y);
    element.setAttribute("contenteditable", "plaintext-only");
    typing.add(element);
    editingNow(element);
    element.focus();
    const caret = document.caretRangeFromPoint?.(x, y);
    if (caret && element.contains(caret.startContainer)) {
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(caret);
    }
  };
  const typedIn = new WeakSet<HTMLElement>();
  // The plain text elements this preview made editable, until they lose focus. Rich text is the rich editor's.
  const typing = new WeakSet<HTMLElement>();
  document.addEventListener("input", (event) => {
    const element = marked(event.target);
    const edit = element ? inlineValue(element) : undefined;
    if (!element || !edit) return;
    typedIn.add(element);
    emit({ type: "inline", ...edit });
  });
  document.addEventListener("focusout", (event) => {
    const element = marked(event.target);
    if (!element || !typing.delete(element)) return;
    element.removeAttribute("contenteditable");
    if (editingText() === element) editingNow(null);
    // A click that typed nothing leaves the block exactly as it was.
    const edit = typedIn.delete(element) ? inlineValue(element) : undefined;
    if (!edit) return;
    setState((draft) => {
      const holder = holderOf(draft, edit);
      if (holder) setAt(holder, edit.path, own(edit.value));
      redraw(draft, edit);
    });
    emit({ type: "inlineEnd" });
  });
  // A single-line field ends on Enter. A multi-line one (OWN-2) takes the line break.
  document.addEventListener("keydown", (event) => {
    const element = marked(event.target);
    if (event.key !== "Enter" || event.shiftKey || !element || !typing.has(element)) return;
    const target = inlineTarget(element);
    if (target?.field.kind !== "text" || target.field.options.multiline) return;
    event.preventDefault();
    element.blur();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    // Ending the text edit is all this Escape does: the editor doesn't hear it.
    if (rich) endRich();
    else if (marked(event.target)?.isContentEditable) (event.target as HTMLElement).blur();
    else return;
    event.stopImmediatePropagation();
  });

  document.addEventListener("pointerdown", (event) => {
    if (comparing) return void (drag = undefined);
    if (rich && !rich.element.contains(event.target as Node)) endRich();
    if (awaited && !awaited.contains(event.target as Node)) {
      awaited.removeAttribute("contenteditable");
      if (editingText() === awaited) editingNow(null);
      awaited = undefined;
    }
    // Inside text that is being edited, a press selects text; it doesn't start dragging the block.
    if (marked(event.target)?.isContentEditable || regionAt(event.target as Node)) return void (drag = undefined);
    const id = event.button === 0 ? view.blockAt(event.target as Node) : undefined;
    drag = id ? { id, type: labelOf(id), roots: rootsOf(id), x: event.clientX, y: event.clientY, active: false } : undefined;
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

  const labelOf = (id: string) => findBlock(blocksNow(), id)?.type ?? "";
  /** The name of the fragment a block places, if it is a fragment instance. */
  const fragmentName = (id: string) => {
    const block = findBlock(blocksNow(), id);
    return block?.type === FRAGMENT ? (state.fragments[fragmentIdOf(block) ?? ""]?.name ?? "Fragment") : undefined;
  };

  document.addEventListener(
    "pointermove",
    (event) => {
      if (comparing) return;
      if (drag && (drag.active || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5)) {
        drag.active = true;
        document.documentElement.style.setProperty("user-select", "none");
        targetAt(event.clientX, event.clientY, drag);
        return;
      }
      const target = event.target as Node;
      // The region's Edit button is on the overlay: reaching it keeps the region outlined.
      if (overlayHost.contains(target)) return;
      setOverScope(inScope(target));
      const region = regionAt(target) ?? null;
      setHoveredRegion(region);
      // A page's own field, marked outside every block, is outlined with its name, as a block is.
      const text = region ? null : marked(target);
      const field = text ? inlineTarget(text) : undefined;
      setHoveredField(field && field.block === null ? { element: text!, label: displayName(field.field, String(field.path.at(-1))) } : null);
      const block = region ? null : (view.blockAt(target) ?? null);
      if (block === hovered()) return;
      setHovered(block);
      emit({ type: "hover", block });
    },
    true,
  );
  document.addEventListener("pointerleave", () => {
    setOverScope(false);
    setHovered(null);
    setHoveredRegion(null);
    setHoveredField(null);
  });
  document.addEventListener("dblclick", (event) => {
    if (comparing) return;
    const region = regionAt(event.target as Node);
    if (region) editRegion(region.name);
  });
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
      if (overlayHost.contains(target)) return;
      // Links and form submissions would navigate the preview away from the page being edited.
      if (target.closest("a, button[type=submit], input[type=submit]")) event.preventDefault();
      if (comparing) return;
      // A click in a region selects the region (REGION-3).
      const region = regionAt(target);
      if (region) return editRegion(region.name);
      // With a region in scope, a click on the page around it goes back to the page.
      if (scoped && regionOfFragment(config, scoped.fragment) && !inScope(target)) return emit({ type: "page", block: pageBlockAt(target) });
      const block = view.blockAt(target) ?? null;
      // With a fragment in scope, a click on the page around it selects nothing, as Escape does, and changes nothing else (PROTO-4).
      if (scoped && block === null && registry.blockAt(target) !== undefined) {
        setSelected(null);
        emit({ type: "select", block: null });
        return;
      }
      setSelected(block);
      emit({ type: "select", block });
      const text = marked(target);
      if (text && !text.isContentEditable) startEditing(text, event.clientX, event.clientY);
    },
    true,
  );
  document.addEventListener("submit", (event) => event.preventDefault(), true);
  document.addEventListener("contextmenu", (event) => {
    if (comparing) return;
    // Text being edited keeps the browser's own menu, with its spelling and paste entries.
    if (marked(event.target)?.isContentEditable) return;
    event.preventDefault();
    if (regionAt(event.target as Node)) return;
    const block = view.blockAt(event.target as Node) ?? null;
    setSelected(block);
    emit({ type: "context", block, x: event.clientX, y: event.clientY });
  });
  document.addEventListener("keydown", (event) => {
    if (comparing) return;
    const target = event.target as HTMLElement;
    if (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    const meta = event.metaKey || event.ctrlKey;
    if (meta || event.key === "Delete" || event.key === "Backspace" || event.key === "Escape") {
      if (meta && ["z", "y", "d"].includes(event.key.toLowerCase())) event.preventDefault();
      emit({ type: "key", key: event.key, meta, shift: event.shiftKey });
    }
  });

  return {
    async load(doc, resolved, fragments = {}) {
      const next = own(doc);
      const given = own(fragments);
      const used = new Set<string>();
      const stack = [...next.blocks, ...Object.values(given).flatMap((fragment) => fragment.blocks)];
      while (stack.length > 0) {
        const block = stack.pop()!;
        used.add(block.type);
        for (const children of Object.values(block.slots ?? {})) stack.push(...children);
      }
      // Components that may be embedded in text are not found by walking the blocks, and there are few of them.
      for (const def of [...config.types.values(), ...config.components.values()]) {
        for (const field of Object.values("props" in def ? def.props : def.fields)) for (const name of (field as { embeds?: readonly string[] }).embeds ?? []) used.add(name);
      }
      // A page with rich text on it can be clicked into as soon as it shows, so the editor for it is fetched with the
      // components rather than on the click, where keys pressed while it loaded would be lost.
      const hasRichText = [...used].some((name) => Object.values(config.components.get(name)?.props ?? {}).some((field) => field.kind === "richText"));
      // Loading every component first lets the whole page appear in one synchronous render.
      await Promise.all([
        ...[...used].map((name) => (config.components.get(name)?.impl as { preload?: () => Promise<unknown> } | undefined)?.preload?.()),
        hasRichText ? loadLibrary() : undefined,
      ]);
      const data = own(resolved);
      const into = scoped;
      setState((draft) => {
        if (into) {
          // The fragment in scope, as its own editing session has it. The page around it stays as it is.
          if (regionOfFragment(config, into.fragment)) held.add(into.fragment);
          Object.assign(draft.fragments, given);
          draft.fragments[into.fragment] = { ...(next.fields as { name: string; params?: ResolvedFragment["params"] }), id: into.fragment, stage: "draft", params: (next.fields.params as ResolvedFragment["params"] | undefined) ?? [], blocks: next.blocks, resolved: data };
          return;
        }
        draft.doc = next;
        draft.fragments = given;
        replaceResolved(draft.resolved, data);
      });
      flush();
    },
    apply(op) {
      setState((draft) => {
        const doc = editing(draft);
        if (doc) applyOp(doc, own(op));
      });
    },
    setResolved(resolved, fragments) {
      const next = own(resolved);
      const given = fragments ? own(fragments) : undefined;
      const into = scoped;
      setState((draft) => {
        const target = into ? draft.fragments[into.fragment]?.resolved : draft.resolved;
        if (target) replaceResolved(target, next);
        for (const [id, fragment] of Object.entries(given ?? {})) {
          // The fragment in scope is being edited here, and so is a region that was: what the server has saved of it is older.
          if (id === into?.fragment || held.has(id)) continue;
          const known = draft.fragments[id];
          if (known && JSON.stringify(snapshot(known)) === JSON.stringify(fragment)) continue;
          draft.fragments[id] = fragment;
        }
        if (given && !into) for (const id of Object.keys(draft.fragments)) if (!(id in given) && !held.has(id)) delete draft.fragments[id];
      });
      // An image or embedded block that was just put in can be drawn now.
      rich?.editor.refresh();
    },
    endRich,
    setScope(next) {
      endRich();
      scoped = next ? { ...next, prefix: next.instance + FRAGMENT_SEP } : null;
      setScopeSignal(next);
      setSelected(null);
      setHovered(null);
      setHoveredRegion(null);
    },
    select(block) {
      setSelected(block);
    },
    compare(next) {
      comparing = next !== null;
      if (comparing) {
        endRich();
        setSelected(null);
        setHovered(null);
        setHoveredRegion(null);
        setHoveredField(null);
      }
      setMarks(next);
    },
    dropTargetAt: targetAt,
    clearDrop: () => void setDrop(null),
    rectOf(block) {
      const rect = view.rectOf(block);
      return rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null;
    },
    setRegionNotes(notes) {
      setRegionNotesSignal({ ...notes });
    },
    setParent(width) {
      parentWidth = width;
      setParentSignal(width);
    },
    setTheme(properties) {
      for (const [name, value] of Object.entries(properties)) overlayHost.style.setProperty(name, value);
    },
    setRootAttribute(name, value) {
      if (value === null) document.documentElement.removeAttribute(name);
      else document.documentElement.setAttribute(name, value);
    },
    computedStyle(block, properties) {
      const element = view.nodesOf(block).find((node): node is Element => node instanceof Element);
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
