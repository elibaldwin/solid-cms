import { walkBlocks, type Block } from "./blocks";

/** The editable part of an entry that has a block tree. */
export interface EditableDoc {
  fields: Record<string, unknown>;
  blocks: Block[];
}

export type PropPath = readonly (string | number)[];

/** An edit to a document. Every change the editor makes is one of these, so it can be replayed, sent and undone. */
export type Op =
  | { type: "setProp"; block: string; path: PropPath; value: unknown }
  | { type: "setField"; path: PropPath; value: unknown }
  /** Sets one CSS property of a block under a condition ("" for base, "md", ":hover"). An undefined value removes it. */
  | { type: "setStyle"; block: string; condition: string; property: string; value: { token: string } | { raw: string } | undefined };

export function findBlock(blocks: readonly Block[], id: string): Block | undefined {
  for (const block of walkBlocks(blocks)) if (block.id === id) return block;
  return undefined;
}

function setAt(root: Record<string | number, unknown>, path: PropPath, value: unknown): unknown {
  let holder = root;
  for (const key of path.slice(0, -1)) {
    const next = holder[key];
    if (typeof next !== "object" || next === null) throw new Error(`Cannot set ${path.join(".")}: ${String(key)} is not an object.`);
    holder = next as Record<string | number, unknown>;
  }
  const last = path[path.length - 1];
  if (last === undefined) throw new Error("An operation needs a non-empty path.");
  const previous = holder[last];
  if (value === undefined) delete holder[last];
  else holder[last] = value;
  return previous;
}

/**
 * Applies an operation by mutating the document in place, and returns the operation that undoes it.
 * In-place mutation is what lets the same function run inside a Solid store setter.
 */
export function applyOp(doc: EditableDoc, op: Op): Op {
  if (op.type === "setField") return { ...op, value: setAt(doc.fields, op.path, op.value) };
  const block = findBlock(doc.blocks, op.block);
  if (!block) throw new Error(`No block "${op.block}".`);
  if (op.type === "setStyle") {
    block.styles ??= {};
    const map = (block.styles[op.condition] ??= {});
    const previous = map[op.property];
    if (op.value === undefined) delete map[op.property];
    else map[op.property] = op.value;
    return { ...op, value: previous };
  }
  return { ...op, value: setAt(block.props, op.path, op.value) };
}
