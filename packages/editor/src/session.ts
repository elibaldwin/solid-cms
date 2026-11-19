import {
  allowedComponents,
  applyOp,
  canPlace,
  canRemove,
  cloneBlock,
  createBlock,
  findBlock,
  locate,
  type Block,
  type CmsConfig,
  type Issue,
  type Op,
  type Position,
  type ResolvedRefs,
} from "@cms/core";
import type { PreviewBridge, PreviewDoc } from "@cms/solid";
import { createStore, snapshot } from "solid-js";
import type { EditorApi } from "./api";

export interface SessionState {
  status: "loading" | "ready" | "missing";
  doc: PreviewDoc | null;
  resolved: ResolvedRefs;
  selected: string | null;
  /** A slot chosen as the place new blocks go. Null means "after the selection". */
  target: { parent: string; slot: string } | null;
  /** The breakpoint whose styles are being edited. The preview is sized to it. "" is the base. */
  breakpoint: string;
  save: "clean" | "dirty" | "saving" | "saved" | "failed";
  issues: Issue[];
  /** Why the last action was refused, if it was. */
  message: string;
  undoable: number;
  redoable: number;
}

const CLIPBOARD_KEY = "cms-clipboard";
const COALESCE_MS = 800;
const sameTarget = (a: Op, b: Op) =>
  (a.type === "setProp" && b.type === "setProp" && a.block === b.block && a.path.join("/") === b.path.join("/")) ||
  (a.type === "setStyle" && b.type === "setStyle" && a.block === b.block && a.condition === b.condition && a.property === b.property);

/**
 * One page being edited: the document store, the link to the preview, and every action on it.
 * All changes go through `dispatch` as operations, which is what makes undo and the preview sync uniform.
 */
export function createSession(options: () => { id: string; config: CmsConfig; api: EditorApi }) {
  const [state, setState] = createStore<SessionState>({
    status: "loading",
    doc: null,
    resolved: {},
    selected: null,
    target: null,
    breakpoint: "",
    save: "clean",
    issues: [],
    message: "",
    undoable: 0,
    redoable: 0,
  });
  let bridge: PreviewBridge | undefined;
  const undoStack: { inverse: Op; forward: Op; at: number }[] = [];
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

  /** Applies an operation to this store and the preview's, and returns its inverse. */
  function apply(op: Op): Op {
    let inverse: Op | undefined;
    setState((draft) => {
      if (!draft.doc) return;
      inverse = applyOp(draft.doc, op);
      draft.save = "dirty";
      draft.message = "";
    });
    bridge?.apply(op);
    return inverse!;
  }

  function dispatch(op: Op): void {
    if (!state.doc) return;
    const inverse = apply(op);
    const last = undoStack.at(-1);
    // Keystrokes in one field arrive as many operations; they undo as one.
    if (!(last && sameTarget(last.forward, op) && Date.now() - last.at < COALESCE_MS)) undoStack.push({ inverse, forward: op, at: Date.now() });
    else last.at = Date.now();
    redoStack.length = 0;
    syncCounts();
  }

  function select(id: string | null): void {
    setState((draft) => {
      draft.selected = id;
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

  function place(block: Block, position: Position): boolean {
    const allowed = canPlace(options().config, placement(), blocks(), position, block.type);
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

  return {
    state,

    /** Connects the loaded page and the preview. */
    async attach(preview: PreviewBridge, doc: PreviewDoc, resolved: ResolvedRefs): Promise<void> {
      bridge = preview;
      await preview.load(doc, resolved);
      setState((draft) => {
        draft.doc = doc;
        draft.resolved = resolved;
        draft.status = "ready";
      });
    },
    missing: () =>
      setState((draft) => {
        draft.status = "missing";
      }),

    dispatch,
    select,
    selectedBlock: () => (state.selected ? findBlock(blocks(), state.selected) : undefined),

    setTarget(parent: string, slot: string): void {
      setState((draft) => {
        draft.target = { parent, slot };
      });
    },
    setBreakpoint(breakpoint: string): void {
      setState((draft) => {
        draft.breakpoint = breakpoint;
      });
    },

    /** The components that may be added at the current insertion point. */
    addable(): string[] {
      const position = insertPosition();
      return allowedComponents(options().config, placement(), blocks(), position.parent, position.slot).filter(
        (name) => canPlace(options().config, placement(), blocks(), position, name).ok,
      );
    },
    add: (type: string) => place(createBlock(options().config, type, newId()), insertPosition()),

    move(id: string, position: Position): void {
      const block = findBlock(blocks(), id);
      if (!block) return;
      const allowed = canPlace(options().config, placement(), blocks(), position, block.type, id);
      if (allowed.ok) dispatch({ type: "move", block: id, ...position });
      else refuse(allowed.reason);
    },

    remove(): void {
      const id = state.selected;
      if (!id) return;
      const allowed = canRemove(options().config, blocks(), id);
      if (!allowed.ok) return refuse(allowed.reason);
      dispatch({ type: "remove", block: id });
      select(null);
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
      if (block) localStorage.setItem(CLIPBOARD_KEY, JSON.stringify(snapshot(block)));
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

    async save(): Promise<void> {
      if (!state.doc) return;
      const data = { ...(snapshot(state.doc.fields) as Record<string, unknown>), blocks: snapshot(state.doc.blocks) };
      setState((draft) => {
        draft.save = "saving";
      });
      const result = await options().api.saveDraft(options().id, data);
      setState((draft) => {
        draft.save = result.ok ? "saved" : "failed";
        draft.issues = result.ok ? [] : result.issues;
      });
    },

    /** Handles a keyboard shortcut. Returns true if it did something. */
    key(event: { key: string; meta: boolean; shift: boolean }): boolean {
      const key = event.key.toLowerCase();
      if (event.meta && key === "z" && event.shift) this.redo();
      else if (event.meta && key === "z") this.undo();
      else if (event.meta && key === "y") this.redo();
      else if (event.meta && key === "d") this.duplicate();
      else if (event.meta && key === "c") this.copy();
      else if (event.meta && key === "v") this.paste();
      else if (key === "delete" || key === "backspace") this.remove();
      else return false;
      return true;
    },
  };
}

export type Session = ReturnType<typeof createSession>;
