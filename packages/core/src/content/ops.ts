import { applyDefaults, fieldsOf, type AnyField, type FieldMap } from "../schema/fields";
import type { CmsConfig } from "../schema/config";
import { walkBlocks, type Block } from "../schema/blocks";

/** The editable part of an entry that has a block tree. */
export interface EditableDoc {
  fields: Record<string, unknown>;
  blocks: Block[];
}

export type PropPath = readonly (string | number)[];

/** A place in the tree: a slot of a block, or the root list when `parent` is null. */
export interface Position {
  parent: string | null;
  slot: string;
  index: number;
}

/** An edit to a document. Every change the editor makes is one of these, so it can be replayed, sent and undone. */
export type Op =
  | { type: "setProp"; block: string; path: PropPath; value: unknown }
  | { type: "setField"; path: PropPath; value: unknown }
  /** Sets one CSS property of a block under a condition ("" for base, "md", ":hover"). An undefined value removes it. */
  | { type: "setStyle"; block: string; condition: string; property: string; value: { token: string } | { raw: string } | undefined }
  /** Replaces all of a block's styles, every condition at once: pasting another block's styles, or clearing a breakpoint's. */
  | { type: "setBlockStyles"; block: string; styles: Record<string, Record<string, { token: string } | { raw: string }>> }
  /** Sets or removes (with null) several CSS properties of a block under one condition, as one step. */
  | { type: "setStyles"; block: string; condition: string; values: Record<string, { token: string } | { raw: string } | null> }
  /** Sets or removes (with undefined) a block's variant or anchor. */
  | { type: "setAttr"; block: string; name: "variant" | "anchor"; value: string | undefined }
  | ({ type: "insert"; block: Block } & Position)
  | { type: "remove"; block: string }
  /** `index` is the position in the destination list once the block has left its old place. */
  | ({ type: "move"; block: string } & Position)
  /** Several operations as one step: they are applied in order, and undone together. */
  | { type: "batch"; ops: Op[] };

export function findBlock(blocks: readonly Block[], id: string): Block | undefined {
  for (const block of walkBlocks(blocks)) if (block.id === id) return block;
  return undefined;
}

/** Where a block sits: the list holding it, and that list's place in the tree. */
export function locate(blocks: Block[], id: string, parent: string | null = null, slot = ""): (Position & { list: Block[] }) | undefined {
  const index = blocks.findIndex((block) => block.id === id);
  if (index >= 0) return { list: blocks, index, parent, slot };
  for (const block of blocks) {
    for (const [name, children] of Object.entries(block.slots ?? {})) {
      const found = locate(children, id, block.id, name);
      if (found) return found;
    }
  }
  return undefined;
}

function listAt(doc: EditableDoc, parent: string | null, slot: string): Block[] {
  if (parent === null) return doc.blocks;
  const block = findBlock(doc.blocks, parent);
  if (!block) throw new Error(`No block "${parent}".`);
  block.slots ??= {};
  return (block.slots[slot] ??= []);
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
  if (op.type === "batch") return { type: "batch", ops: op.ops.map((each) => applyOp(doc, each)).reverse() };
  if (op.type === "setField") return { ...op, value: setAt(doc.fields, op.path, op.value) };
  if (op.type === "insert") {
    listAt(doc, op.parent, op.slot).splice(op.index, 0, op.block);
    return { type: "remove", block: op.block.id };
  }

  const id = op.block;
  const at = locate(doc.blocks, id);
  if (!at) throw new Error(`No block "${id}".`);
  const block = at.list[at.index]!;
  if (op.type === "remove") {
    at.list.splice(at.index, 1);
    return { type: "insert", block, parent: at.parent, slot: at.slot, index: at.index };
  }
  if (op.type === "move") {
    at.list.splice(at.index, 1);
    listAt(doc, op.parent, op.slot).splice(op.index, 0, block);
    return { type: "move", block: id, parent: at.parent, slot: at.slot, index: at.index };
  }
  if (op.type === "setStyle") {
    block.styles ??= {};
    const map = (block.styles[op.condition] ??= {});
    const previous = map[op.property];
    if (op.value === undefined) delete map[op.property];
    else map[op.property] = op.value;
    return { ...op, value: previous };
  }
  if (op.type === "setAttr") {
    const previous = block[op.name];
    if (op.value === undefined) delete block[op.name];
    else block[op.name] = op.value;
    return { ...op, value: previous };
  }
  if (op.type === "setBlockStyles") {
    const previous = block.styles ?? {};
    block.styles = op.styles;
    return { ...op, styles: previous };
  }
  if (op.type === "setStyles") {
    block.styles ??= {};
    const map = (block.styles[op.condition] ??= {});
    const previous: Record<string, { token: string } | { raw: string } | null> = {};
    for (const [property, value] of Object.entries(op.values)) {
      previous[property] = map[property] ?? null;
      if (value === null) delete map[property];
      else map[property] = value;
    }
    return { ...op, values: previous };
  }
  return { ...op, value: setAt(block.props, op.path, op.value) };
}

/** An empty value for a field, so a new block or list item can render before it is filled in. */
export function emptyValue(field: AnyField): unknown {
  if (field.options.initial !== undefined) return field.options.initial;
  if (field.options.default !== undefined) return field.options.default;
  const nested = fieldsOf(field);
  if (nested) return initialValues(nested);
  if (field.kind === "text") return "";
  if (field.kind === "number") return 0;
  if (field.kind === "boolean") return false;
  if (field.kind === "array" || field.kind === "refs") return [];
  if (field.kind === "richText") return { type: "doc", content: [] };
  if (field.kind === "select") return (field as unknown as { choices: readonly string[] }).choices[0];
  if (field.kind === "link") return { type: "external", url: "" };
  return undefined;
}

/** Starting values for a set of fields: declared starting values and defaults, and empty values for required fields that have none. */
export function initialValues(fields: FieldMap): Record<string, unknown> {
  const values = applyDefaults(fields, {});
  for (const [name, field] of Object.entries(fields)) {
    if (field.options.initial !== undefined) values[name] = field.options.initial;
    if (values[name] !== undefined || !field.options.required) continue;
    const empty = emptyValue(field);
    if (empty !== undefined) values[name] = empty;
  }
  return values;
}

/**
 * A new block of a component, stamped with the component's current version.
 * Required references can't be given a starting value; the preview shows a placeholder until they are set.
 */
export function createBlock(config: Pick<CmsConfig, "components">, type: string, id: string): Block {
  const def = config.components.get(type);
  if (!def) throw new Error(`Unknown component "${type}".`);
  const block: Block = { id, type, props: initialValues(def.props) };
  if ((def.version ?? 1) > 1) block.v = def.version;
  return block;
}

/** A deep copy with fresh ids throughout, for duplicate and paste. */
export function cloneBlock(block: Block, newId: () => string): Block {
  const copy = JSON.parse(JSON.stringify(block)) as Block;
  for (const each of walkBlocks([copy])) each.id = newId();
  return copy;
}
