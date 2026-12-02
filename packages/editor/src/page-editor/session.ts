import {
  FRAGMENT,
  FRAGMENT_TYPE,
  fragmentIdOf,
  overridesOf,
  withOverrides,
  walkBlocks,
  type FragmentOverrides,
  type FragmentParam,
  type ResolvedFragment,
  allowedComponents,
  offered,
  applyOp,
  canPlace,
  canRemove,
  cloneBlock,
  createBlock,
  extractExternal,
  extractRefs, queryInputsOf,
  findBlock,
  regionOfFragment,
  locate,
  type Block,
  type BlockStyles,
  type CmsConfig,
  type Op,
  type Position,
  type ResolvedRefs,
} from "@cms/core";
import type { Dragged, PreviewBridge, PreviewDoc } from "@cms/solid";
import { createStore, snapshot } from "solid-js";
import type { DiscardedDraft, EditorApi, FragmentSummary, ScheduledChange } from "../api";
import { createDraft, type DraftFields } from "../content/draft";
import { clampHeight, clampWidth, widthFor, type Breakpoint, type Scheme, type Viewport, type Zoom } from "./viewport";
import { actionOf, type BlockAction, type KeyPress } from "../shell/keys";

export interface SessionState extends DraftFields {
  status: "loading" | "ready" | "missing";
  doc: PreviewDoc | null;
  resolved: ResolvedRefs;
  /** The fragments the document uses, at any depth, as they were last saved. */
  fragments: Record<string, ResolvedFragment>;
  /** Every fragment there is, for the Insert panel. */
  library: FragmentSummary[];
  /** The layout regions around the page that have unpublished changes, by name, as the server last said. */
  unpublishedRegions: string[];
  selected: string | null;
  /** Siblings selected along with `selected`, by shift-click in the outline. Making a fragment takes them all. */
  also: string[];
  /** A slot chosen as the place new blocks go. Null means "after the selection". */
  target: { parent: string; slot: string } | null;
  /** The size the page is previewed at, how large it is drawn, and the color scheme it is shown in. */
  viewport: Viewport;
  zoom: Zoom;
  scheme: Scheme;
  /** The breakpoint whose styles are being edited, chosen in the style panel. "" is the base, where editing starts (BP-1). */
  breakpoint: string;
  /** The breakpoint left when the preview was narrowed under it, which the style panel mentions once (BP-2). */
  breakpointLeft: string | null;
  /** Why the last action was refused, if it was. */
  message: string;
  /** The outline row a drag is over, and whether a drop there would be accepted. */
  outlineDrop: { key: string; where: "before" | "after" | "inside"; ok: boolean } | null;
  undoable: number;
  redoable: number;
  /** Whether a copied block is waiting to be pasted, and whether copied styles are. */
  clipboard: boolean;
  styleClipboard: boolean;
  /** What is scheduled for this entry, soonest first (SCHED-2). */
  schedules: ScheduledChange[];
}

const CLIPBOARD_KEY = "cms-clipboard";
const STYLE_CLIPBOARD_KEY = "cms-style-clipboard";
const COALESCE_MS = 800;
const AUTOSAVE_MS = 1500;
const sameTarget = (a: Op, b: Op) =>
  (a.type === "setProp" && b.type === "setProp" && a.block === b.block && a.path.join("/") === b.path.join("/")) ||
  // A page field typed into on the canvas sends a keystroke at a time, as a block's text does (INLINE-1).
  (a.type === "setField" && b.type === "setField" && a.path.join("/") === b.path.join("/")) ||
  (a.type === "setStyle" && b.type === "setStyle" && a.block === b.block && a.condition === b.condition && a.property === b.property) ||
  (a.type === "setAttr" && b.type === "setAttr" && a.block === b.block && a.name === "anchor" && b.name === "anchor") ||
  (a.type === "setStyles" && b.type === "setStyles" && a.block === b.block && a.condition === b.condition && Object.keys(a.values).join() === Object.keys(b.values).join());

/**
 * One page being edited: the document store, the link to the preview, and every action on it.
 * All changes go through `dispatch` as operations, which is what makes undo and the preview sync uniform.
 */
export function createSession(
  options: () => { id: string; config: CmsConfig; api: EditorApi },
  initial: {
    viewport: Viewport;
    zoom: Zoom;
    scheme: Scheme;
    breakpoints: readonly Breakpoint[];
    /** Told when a block is deleted, with a way to undo just that, while nothing has been done since (UNDO-4). */
    onRemove?: (undo: () => boolean) => void;
  },
) {
  const breakpoints = () => initial.breakpoints;
  const [state, setState] = createStore<SessionState>({
    status: "loading",
    doc: null,
    resolved: {},
    fragments: {},
    library: [],
    unpublishedRegions: [],
    selected: null,
    also: [],
    target: null,
    viewport: initial.viewport,
    zoom: initial.zoom,
    scheme: initial.scheme,
    breakpoint: "",
    breakpointLeft: null,
    save: "clean",
    conflict: false,
    published: false,
    draft: false,
    publishedAt: null,
    issues: [],
    message: "",
    outlineDrop: null,
    undoable: 0,
    redoable: 0,
    clipboard: localStorage.getItem(CLIPBOARD_KEY) !== null,
    styleClipboard: localStorage.getItem(STYLE_CLIPBOARD_KEY) !== null,
    schedules: [],
  });
  let bridge: PreviewBridge | undefined;
  const undoStack: { inverse: Op; forward: Op; at: number }[] = [];
  let resolvedFor = "";
  let resolveTimer: ReturnType<typeof setTimeout> | undefined;
  let resolveRequests = 0;

  /**
   * The document as it is now, read through a draft. A plain read can be a step behind: an edit that an async read
   * depends on (a picked asset the field then looks up) is held back from it until that read settles.
   */
  const docData = (): Record<string, unknown> => {
    let data: Record<string, unknown> = {};
    setState((draft) => {
      if (draft.doc) data = JSON.parse(JSON.stringify({ ...draft.doc.fields, blocks: draft.doc.blocks })) as Record<string, unknown>;
    });
    return data;
  };
  /** Saves, publishes and the rest, one at a time, with the save state they leave (SAFE-4). */
  const drafts = createDraft({
    api: () => options().api,
    id: () => options().id,
    read: docData,
    update: (fields) =>
      setState((draft) => {
        Object.assign(draft, fields);
      }),
    autosave: AUTOSAVE_MS,
  });
  // What resolved data depends on: the references in the document, and the props its blocks' queries read.
  // A fragment instance's parameter values feed the queries inside the fragment, so they count as well.
  const instancesOf = (list: readonly Block[]) => [...walkBlocks(list)].filter((block) => block.type === FRAGMENT).map((block) => [block.id, block.props.fragment, block.props.overrides ?? null]);
  const refSignature = (data: Record<string, unknown>, type = state.doc!.type) =>
    JSON.stringify([extractRefs(options().config, type, data), extractExternal(options().config, type, data), queryInputsOf(options().config, (data.blocks ?? []) as Block[]), instancesOf((data.blocks ?? []) as Block[])]);

  // Fragments made here from the page's own blocks. The server reads placed fragments as published (OWN-1), so until
  // one is, the preview keeps drawing the blocks it was made of: making a fragment doesn't change the page (FRAG-2).
  const made: Record<string, ResolvedFragment> = {};
  const withMade = (fragments: Record<string, ResolvedFragment>) => ({ ...made, ...fragments });

  /** After an edit, fetches projected data for the document's references and queries, but only if what they depend on changed. */
  function resolveSoon(): void {
    clearTimeout(resolveTimer);
    resolveTimer = setTimeout(() => void resolveNow(), 100);
  }
  async function resolveNow(): Promise<void> {
    {
      if (!state.doc) return;
      const data = docData();
      const signature = refSignature(data);
      if (signature === resolvedFor) return;
      const request = ++resolveRequests;
      let answer: Awaited<ReturnType<EditorApi["resolveContent"]>>;
      try {
        answer = await options().api.resolveContent(state.doc.type, data, options().id);
      } catch {
        // The preview keeps what it last had; the next edit asks again.
        return;
      }
      const { resolved } = answer;
      const fragments = withMade(answer.fragments);
      // A newer request may have been sent while this one was in flight. Its answer is the one to keep.
      if (request !== resolveRequests) return;
      resolvedFor = signature;
      setState((draft) => {
        draft.resolved = resolved;
        draft.fragments = fragments;
        if (answer.unpublishedRegions) draft.unpublishedRegions = answer.unpublishedRegions;
      });
      bridge?.setResolved(resolved, fragments);
    }
  }
  const redoStack: Op[] = [];

  const placement = () => ({ type: state.doc?.type ?? "" });
  const blocks = () => state.doc?.blocks ?? [];
  const syncCounts = () =>
    setState((draft) => {
      draft.undoable = undoStack.length;
      draft.redoable = redoStack.length;
    });
  const refuse = (message: string) =>
    setState((draft) => {
      draft.message = message;
    });

  /** Applies an operation to this store and, unless it came from the preview, to the preview's. Returns its inverse. */
  function apply(op: Op, fromPreview = false): Op {
    let inverse: Op | undefined;
    setState((draft) => {
      if (!draft.doc) return;
      // Copied to plain data while the draft is live: the inverse of a removal carries the removed block,
      // and a reference to a store draft is useless once this setter returns.
      inverse = JSON.parse(JSON.stringify(applyOp(draft.doc, op))) as Op;
      draft.message = "";
    });
    if (!fromPreview) bridge?.apply(op);
    resolveSoon();
    // Autosave: a draft is written once editing has paused.
    drafts.edited();
    return inverse!;
  }

  function dispatch(op: Op, fromPreview = false): void {
    if (!state.doc) return;
    const inverse = apply(op, fromPreview);
    const last = undoStack.at(-1);
    // Keystrokes in one field arrive as many operations; they undo as one.
    if (!(last && sameTarget(last.forward, op) && Date.now() - last.at < COALESCE_MS)) undoStack.push({ inverse, forward: op, at: Date.now() });
    else last.at = Date.now();
    redoStack.length = 0;
    syncCounts();
  }

  const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(snapshot(value))) as T;
  /** The selected block and the siblings selected with it, in the order they are in. */
  function selection(): string[] {
    const at = state.selected ? locate(blocks(), state.selected) : undefined;
    if (!at) return [];
    const chosen = new Set([state.selected!, ...state.also]);
    return at.list.map((block) => block.id).filter((id) => chosen.has(id));
  }

  function select(id: string | null): void {
    setState((draft) => {
      draft.selected = id;
      draft.also = [];
      draft.target = null;
    });
    bridge?.select(id);
  }

  /** Where a new block goes: the chosen slot, or right after the selection, or the end of the page. */
  function insertPosition(): Position {
    if (state.target) {
      const parent = findBlock(blocks(), state.target.parent);
      return { ...state.target, index: parent?.slots?.[state.target.slot]?.length ?? 0 };
    }
    const at = state.selected ? locate(blocks(), state.selected) : undefined;
    return at ? { parent: at.parent, slot: at.slot, index: at.index + 1 } : { parent: null, slot: "", index: blocks().length };
  }

  const newId = () => {
    let id = "";
    do id = `b${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
    while (findBlock(blocks(), id));
    return id;
  };

  /** Every fragment that is content, and whether it may go at the current insertion point, with why not (INSERT-5). */
  function fragmentsHere(): { fragment: FragmentSummary; ok: boolean; reason?: string }[] {
    const position = insertPosition();
    // A fragment can't be placed inside itself, which only matters when it is the one being edited. A region's is the layout's, not content (LAYOUT-1).
    return state.library
      .filter((fragment) => !regionOfFragment(options().config, fragment.id))
      .map((fragment) => {
        if (fragment.id === options().id) return { fragment, ok: false, reason: "A fragment can't be placed inside itself." };
        const allowed = canPlace(options().config, placement(), blocks(), position, FRAGMENT, undefined, fragment.roots);
        return allowed.ok ? { fragment, ok: true } : { fragment, ok: false, reason: allowed.reason };
      });
  }

  /** The components at the top of a fragment, which decide where it may go: from the list of all fragments, which is as fresh as the last save. */
  const rootsOf = (fragment: string | undefined) => state.library.find((known) => known.id === fragment)?.roots ?? [];
  const rootsFor = (dragged: Dragged) => {
    if (dragged.type !== FRAGMENT) return undefined;
    const block = dragged.id ? findBlock(blocks(), dragged.id) : undefined;
    return dragged.roots ?? rootsOf(dragged.fragment ?? (block ? fragmentIdOf(block) : undefined));
  };
  const refreshLibrary = async () => {
    if (!options().config.types.has(FRAGMENT_TYPE)) return;
    const library = await options().api.listFragments();
    setState((draft) => {
      draft.library = library;
    });
  };

  function place(block: Block, position: Position): boolean {
    const allowed = canPlace(options().config, placement(), blocks(), position, block.type, undefined, block.type === FRAGMENT ? rootsOf(fragmentIdOf(block)) : undefined);
    if (!allowed.ok) {
      refuse(allowed.reason);
      return false;
    }
    dispatch({ type: "insert", block, ...position });
    setState((draft) => {
      draft.selected = block.id;
    });
    bridge?.select(block.id);
    return true;
  }

  function save(): Promise<boolean> {
    return state.doc ? drafts.save() : Promise.resolve(false);
  }

  /** Loads the page from the server into this store and the preview, dropping local history. */
  async function load(preview: PreviewBridge | undefined = bridge): Promise<void> {
    const page = await options().api.loadPage(options().id);
    if (!page || !preview) {
      setState((draft) => {
        draft.status = "missing";
      });
      return;
    }
    const { blocks: stored, ...fields } = page.data;
    const doc: PreviewDoc = { type: page.type, fields, blocks: (stored as Block[] | undefined) ?? [] };
    bridge = preview;
    drafts.loaded(page.revision, { published: page.published, draft: page.draft, publishedAt: page.publishedAt });
    void refreshSchedules();
    undoStack.length = 0;
    redoStack.length = 0;
    await preview.load(doc, page.resolved, page.fragments);
    void refreshLibrary();
    setState((draft) => {
      draft.doc = doc;
      draft.resolved = page.resolved;
      draft.fragments = page.fragments;
      draft.unpublishedRegions = page.unpublishedRegions ?? [];
      draft.also = [];
      draft.status = "ready";
      draft.selected = null;
      draft.undoable = 0;
      draft.redoable = 0;
    });
    // Read from the argument, not the store: a store write isn't visible until the next flush.
    resolvedFor = refSignature({ ...doc.fields, blocks: doc.blocks }, doc.type);
  }

  /** What is scheduled for the entry. Kept as it was if the server can't be asked. */
  async function refreshSchedules(): Promise<void> {
    try {
      const schedules = await options().api.listScheduled(options().id);
      setState((draft) => {
        draft.schedules = schedules;
      });
    } catch {
      // The status keeps what it last knew.
    }
  }

  return {
    state,
    load,
    refreshSchedules,

    /** Saves and publishes. Resolves whether it went through. */
    publish(): Promise<boolean> {
      return state.doc ? drafts.publish() : Promise.resolve(false);
    },
    /** Resolves whether it went through. */
    unpublish: () => drafts.unpublish(),
    /**
     * Throws the saved draft away, once any save on its way is done, and reloads what is published. Resolves with what
     * was discarded, for `undoDiscard`; null if nothing was.
     */
    async discard(): Promise<DiscardedDraft | null> {
      const { ok, discarded } = await drafts.discard();
      if (ok) await load();
      return discarded;
    },
    /** Brings a discarded draft back, with the scheduled publishes that went with it (UNDO-2). Resolves whether it did. */
    async undoDiscard(discarded: DiscardedDraft): Promise<boolean> {
      const ok = await drafts.perform(() => options().api.undoDiscard(options().id, discarded));
      if (ok) await load();
      return ok;
    },
    /** Resolves once nothing is left unsaved that can be saved: saves what is pending, and waits for a save already on its way. */
    settle: () => drafts.settle(),
    /** Asks again what the content's references resolve to, and for the fragments it shows: one may have been published since. */
    refresh(): Promise<void> {
      resolvedFor = "";
      return resolveNow();
    },
    /** Whether leaving would lose changes: unsaved, failed, on their way, or in conflict with someone else's save. */
    unsaved: () => drafts.unsaved(),
    /** What this copy last knew of the entry, to compare with the server's stamp (KEEP-2). */
    stamp: () => ({ revision: drafts.revision(), published: state.published, draft: state.draft }),
    /** Saves, then returns a link that shows this draft at the page's real URL. */
    async previewLink(): Promise<string | undefined> {
      return (await save()) ? options().api.previewLink(options().id) : undefined;
    },


    dispatch,
    /** Ends the current undo step: the next edit starts a new one even if it follows at once. */
    breakHistory(): void {
      const last = undoStack.at(-1);
      if (last) last.at = 0;
    },
    select,
    selectedBlock: () => (state.selected ? findBlock(blocks(), state.selected) : undefined),

    /** Back to adding after the selection. */
    clearTarget(): void {
      setState((draft) => {
        draft.target = null;
      });
    },
    setTarget(parent: string, slot: string): void {
      setState((draft) => {
        draft.target = { parent, slot };
      });
    },
    /** Resizes the preview. Narrowed under the breakpoint being edited, editing returns to the base (BP-2). */
    setViewport(change: Partial<Viewport>): void {
      const width = clampWidth(change.width ?? state.viewport.width);
      const height = change.height === undefined ? state.viewport.height : change.height === null ? null : clampHeight(change.height);
      const chosen = breakpoints().find((breakpoint) => breakpoint.name === state.breakpoint);
      setState((draft) => {
        draft.viewport = { width, height };
        if (chosen && width < chosen.min) {
          draft.breakpoint = "";
          draft.breakpointLeft = chosen.name;
        }
      });
    },
    /** Chooses the breakpoint to edit. One wider than the preview widens it to show it; the base resizes nothing (BP-2). */
    setBreakpoint(breakpoint: string): void {
      const width = widthFor(breakpoints(), breakpoint);
      setState((draft) => {
        draft.breakpoint = breakpoint;
        draft.breakpointLeft = null;
        if (breakpoint && width > draft.viewport.width) draft.viewport = { width, height: draft.viewport.height };
      });
    },
    setZoom(zoom: Zoom): void {
      setState((draft) => {
        draft.zoom = zoom;
      });
    },
    setScheme(scheme: Scheme): void {
      setState((draft) => {
        draft.scheme = scheme;
      });
    },

    /** The components that may be added at the current insertion point. */
    addable(): string[] {
      const position = insertPosition();
      return allowedComponents(options().config, placement(), blocks(), position.parent, position.slot).filter(
        (name) => offered(options().config, name, placement().type) && canPlace(options().config, placement(), blocks(), position, name).ok,
      );
    },
    add: (type: string) => place(createBlock(options().config, type, newId()), insertPosition()),

    selection,
    /** Selects from the selected block to this one, if they are siblings: what "Create fragment" then takes. Otherwise just selects it. */
    extendTo(id: string): void {
      const anchor = state.selected ? locate(blocks(), state.selected) : undefined;
      const at = locate(blocks(), id);
      if (!anchor || !at || anchor.parent !== at.parent || anchor.slot !== at.slot) return select(id);
      const [from, to] = [Math.min(anchor.index, at.index), Math.max(anchor.index, at.index)];
      const between = anchor.list.slice(from, to + 1).map((block) => block.id).filter((each) => each !== state.selected);
      setState((draft) => {
        draft.also = between;
      });
    },

    /**
     * Saves the selected blocks as a new fragment and puts an instance of it where they were, as one step.
     * Undo brings the blocks back; the fragment stays, unused.
     */
    async createFragment(name: string): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
      const ids = selection();
      const first = ids[0] ? locate(blocks(), ids[0]) : undefined;
      if (!first) return { ok: false, message: "Select the blocks you want to turn into a fragment." };
      const taken = ids.map((id) => plain(findBlock(blocks(), id)!));
      const created = await options().api.createEntry(FRAGMENT_TYPE, { name, blocks: taken, params: [] });
      if (!created.ok) return { ok: false, message: created.issues.map((issue) => issue.message).join("; ") };
      await refreshLibrary();
      const instance: Block = { id: newId(), type: FRAGMENT, props: { fragment: created.id } };
      // The preview is told at once what the new fragment holds, with the page's own resolved data: the blocks are the same ones.
      made[created.id] = { id: created.id, name, stage: "draft", blocks: taken, params: [], resolved: plain(state.resolved) };
      const fragments = { ...plain(state.fragments), [created.id]: made[created.id]! };
      setState((draft) => {
        draft.fragments = fragments;
      });
      bridge?.setResolved(plain(state.resolved), fragments);
      dispatch({ type: "batch", ops: [...ids.map((id): Op => ({ type: "remove", block: id })), { type: "insert", block: instance, parent: first.parent, slot: first.slot, index: first.index }] });
      select(instance.id);
      return { ok: true, id: created.id };
    },

    /** Turns the selected fragment instance into ordinary blocks, with its parameter values in place, as one step. */
    detach(): void {
      const block = state.selected ? findBlock(blocks(), state.selected) : undefined;
      const at = block ? locate(blocks(), block.id) : undefined;
      if (!block || !at || block.type !== FRAGMENT) return;
      const fragment = state.fragments[fragmentIdOf(block) ?? ""];
      if (!fragment) return refuse("This fragment hasn't loaded yet.");
      const inner = withOverrides(plain(fragment), plain(overridesOf(block))).map((each) => cloneBlock(each, newId));
      const parent = at.parent ? findBlock(blocks(), at.parent) : undefined;
      const max = parent ? options().config.components.get(parent.type)?.slots[at.slot]?.max : undefined;
      if (max !== undefined && at.list.length - 1 + inner.length > max) return refuse(max === 1 ? "Only 1 block is allowed here." : `Only ${max} blocks are allowed here.`);
      dispatch({ type: "batch", ops: [{ type: "remove", block: block.id }, ...inner.map((each, index): Op => ({ type: "insert", block: each, parent: at.parent, slot: at.slot, index: at.index + index }))] });
      select(inner[0]?.id ?? null);
    },

    /** Sets, or with undefined clears, the value a fragment instance gives one of its fragment's parameters. */
    setOverride(instance: string, inner: { id: string; type: string; v?: number }, prop: string, value: unknown): void {
      const block = findBlock(blocks(), instance);
      if (!block) return;
      const overrides: FragmentOverrides = plain(overridesOf(block));
      const entry = overrides[inner.id]?.type === inner.type ? overrides[inner.id]! : { type: inner.type, props: {}, ...(inner.v ? { v: inner.v } : {}) };
      if (value === undefined) delete entry.props[prop];
      else entry.props[prop] = value;
      if (Object.keys(entry.props).length > 0) overrides[inner.id] = entry;
      else delete overrides[inner.id];
      dispatch({ type: "setProp", block: instance, path: ["overrides"], value: Object.keys(overrides).length > 0 ? overrides : undefined });
    },

    /** For a fragment being edited: offers a prop of one of its blocks as a parameter, or stops offering it. */
    toggleParam(block: string, prop: string, label?: string): void {
      const params = plain((state.doc?.fields.params as FragmentParam[] | undefined) ?? []);
      const at = params.findIndex((param) => param.block === block && param.prop === prop);
      if (at >= 0) params.splice(at, 1);
      else params.push({ block, prop, ...(label ? { label } : {}) });
      dispatch({ type: "setField", path: ["params"], value: params });
    },
    /** The fragments that may be placed at the current insertion point: every component at the top of each is allowed there. */
    addableFragments(): FragmentSummary[] {
      return fragmentsHere()
        .filter((each) => each.ok)
        .map((each) => each.fragment);
    },
    fragmentsHere,
    addFragment: (fragment: string) => place({ id: newId(), type: FRAGMENT, props: { fragment } }, insertPosition()),
    refreshLibrary,

    /** Whether something being dragged could be dropped at a position. */
    accepts: (dragged: Dragged, position: { parent: string | null; slot: string }) =>
      canPlace(options().config, placement(), blocks(), position, dragged.type, dragged.id, rootsFor(dragged)).ok,

    /**
     * Completes a drag. `target.index` counts in the target list as it is now;
     * a move within one list is adjusted for the block leaving its old place.
     */
    drop(dragged: Dragged, target: Position): void {
      if (!dragged.id && dragged.fragment) return void place({ id: newId(), type: FRAGMENT, props: { fragment: dragged.fragment } }, target);
      if (!dragged.id) return void place(createBlock(options().config, dragged.type, newId()), target);
      const at = locate(blocks(), dragged.id);
      if (!at) return;
      let index = target.index;
      if (at.parent === target.parent && at.slot === target.slot) {
        if (index === at.index || index === at.index + 1) return;
        if (at.index < index) index -= 1;
      }
      const allowed = canPlace(options().config, placement(), blocks(), target, dragged.type, dragged.id, rootsFor(dragged));
      if (allowed.ok) dispatch({ type: "move", block: dragged.id, parent: target.parent, slot: target.slot, index });
      else refuse(allowed.reason);
    },

    previewTargetAt: (x: number, y: number, dragged: Dragged) => bridge?.dropTargetAt(x, y, dragged) ?? null,
    clearPreviewDrop: () => bridge?.clearDrop(),
    setOutlineDrop(drop: SessionState["outlineDrop"]): void {
      setState((draft) => {
        draft.outlineDrop = drop;
      });
    },
    locate: (id: string) => locate(blocks(), id),
    slotLength: (parent: string, slot: string) => findBlock(blocks(), parent)?.slots?.[slot]?.length ?? 0,

    /** The chain of blocks from the top level down to a block, the block itself last. */
    pathTo(id: string): Block[] {
      const walk = (list: readonly Block[]): Block[] | undefined => {
        for (const block of list) {
          if (block.id === id) return [block];
          for (const children of Object.values(block.slots ?? {})) {
            const below = walk(children);
            if (below) return [block, ...below];
          }
        }
        return undefined;
      };
      return walk(blocks()) ?? [];
    },
    selectParent(): void {
      const at = state.selected ? locate(blocks(), state.selected) : undefined;
      if (at) select(at.parent);
    },
    /** Whether the selected block has a sibling to swap with in that direction. */
    canMove(by: -1 | 1): boolean {
      const at = state.selected ? locate(blocks(), state.selected) : undefined;
      return !!at && at.index + by >= 0 && at.index + by < at.list.length;
    },
    /** Moves the selected block one place among its siblings. */
    moveBy(by: -1 | 1): void {
      const at = state.selected ? locate(blocks(), state.selected) : undefined;
      if (!at || at.index + by < 0 || at.index + by >= at.list.length) return;
      dispatch({ type: "move", block: state.selected!, parent: at.parent, slot: at.slot, index: at.index + by });
    },
    hasClipboard: () => state.clipboard,

    remove(): void {
      const id = state.selected;
      if (!id) return;
      const allowed = canRemove(options().config, blocks(), id);
      if (!allowed.ok) return refuse(allowed.reason);
      dispatch({ type: "remove", block: id });
      select(null);
      const step = undoStack.at(-1);
      initial.onRemove?.(() => {
        if (!step || undoStack.at(-1) !== step) return false;
        this.undo();
        return true;
      });
    },

    duplicate(): void {
      const at = state.selected ? locate(blocks(), state.selected) : undefined;
      if (!at) return;
      const original = snapshot(at.list[at.index]!) as Block;
      place(cloneBlock(original, newId), { parent: at.parent, slot: at.slot, index: at.index + 1 });
    },

    copy(): void {
      const block = state.selected ? findBlock(blocks(), state.selected) : undefined;
      // localStorage, so a block can be pasted into another page's editor too.
      if (!block) return;
      localStorage.setItem(CLIPBOARD_KEY, JSON.stringify(snapshot(block)));
      setState((draft) => {
        draft.clipboard = true;
      });
    },
    /** Copies the selected block's styles, every breakpoint and state, to paste onto another block. */
    copyStyles(): void {
      const block = state.selected ? findBlock(blocks(), state.selected) : undefined;
      if (!block) return;
      localStorage.setItem(STYLE_CLIPBOARD_KEY, JSON.stringify(snapshot(block.styles ?? {})));
      setState((draft) => {
        draft.styleClipboard = true;
      });
    },
    /** Replaces the selected block's styles with the copied ones, as one step. */
    pasteStyles(): void {
      const copied = localStorage.getItem(STYLE_CLIPBOARD_KEY);
      if (copied && state.selected) dispatch({ type: "setBlockStyles", block: state.selected, styles: JSON.parse(copied) as BlockStyles });
    },
    /** Removes everything set for one breakpoint, in every state, as one step. */
    clearStylesAt(breakpoint: string): void {
      const block = state.selected ? findBlock(blocks(), state.selected) : undefined;
      if (!block) return;
      const kept = Object.entries(snapshot(block.styles ?? {}) as BlockStyles).filter(([condition]) => condition.split(":")[0] !== breakpoint);
      dispatch({ type: "setBlockStyles", block: block.id, styles: Object.fromEntries(kept) });
    },
    paste(): void {
      const copied = localStorage.getItem(CLIPBOARD_KEY);
      if (copied) place(cloneBlock(JSON.parse(copied) as Block, newId), insertPosition());
    },

    undo(): void {
      const entry = undoStack.pop();
      if (!entry) return;
      redoStack.push(apply(entry.inverse));
      syncCounts();
    },
    redo(): void {
      const op = redoStack.pop();
      if (!op) return;
      undoStack.push({ inverse: apply(op), forward: op, at: 0 });
      syncCounts();
    },

    save,

    /** Handles a keyboard shortcut. Returns true if it did something. */
    /** Does what a key asks for, as the shortcuts overlay lists it. Whether it was one of the block keys. */
    key(event: KeyPress): boolean {
      const action = actionOf(event);
      if (!action || action === "palette" || action === "help") return false;
      const run: Record<BlockAction, () => void> = {
        undo: () => this.undo(),
        redo: () => this.redo(),
        duplicate: () => this.duplicate(),
        copy: () => this.copy(),
        paste: () => this.paste(),
        remove: () => this.remove(),
        deselect: () => select(null),
      };
      run[action]();
      return true;
    },
  };
}

export type Session = ReturnType<typeof createSession>;
