import type { CmsConfig } from "../schema/config";
import { FRAGMENT, type Block } from "../schema/blocks";
import { ASSET_TYPE, isRef, type AnyField, type FieldMap } from "../schema/fields";
import { humanize, labelOf } from "../schema/labels";

/**
 * What a draft changes, in words (DIFF-1, DIFF-5): each of the entry's own fields that changed, and each block added,
 * removed, moved or changed, by its name and where it sits. Text is told as the words taken out and put in, a picture
 * as the two pictures, and anything else as its old and new value. Nothing is said as JSON, and no id is shown: a
 * block's id is carried only so the editor can bring it into view.
 */
export type WordPart = { op: "same" | "out" | "in"; text: string };
export type ChangeValue =
  | { kind: "text"; parts: WordPart[] }
  | { kind: "image"; before?: { asset?: string; url?: string } | undefined; after?: { asset?: string; url?: string } | undefined }
  /** `when`: the values are a date ("YYYY-MM-DD") or a date and time (ISO), for the host to write in its reader's time (TZ-1). */
  | { kind: "value"; before: string; after: string; when?: "date" | "datetime" }
  /** Entries referred to, by id; the host names them. */
  | { kind: "entries"; before: string[]; after: string[] }
  /** Something with no words of its own (a JSON value): only that it changed. */
  | { kind: "changed" };
export interface FieldChange {
  /** "title", "banner.theme": what the editor's field is reached by. */
  path: string;
  label: string;
  change: ChangeValue;
}
export type Change =
  | ({ kind: "field" } & FieldChange)
  | { kind: "added" | "removed"; block: string; name: string; where: string }
  | { kind: "moved"; block: string; name: string; from: string; where: string }
  | { kind: "changed"; block: string; name: string; where: string; fields: FieldChange[] };

type Config = Pick<CmsConfig, "types" | "components">;
const SKIPPED = new Set(["blocks"]);

/** Ordinals for where a block sits: "1st", "2nd", "11th". */
export const ordinal = (n: number) => {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
};

/** The words of a rich text document, as one string. */
export function richTextWords(doc: unknown): string {
  const words: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const { text, content, type } = node as { text?: unknown; content?: unknown; type?: unknown };
    if (typeof text === "string") words.push(text);
    if (Array.isArray(content)) {
      content.forEach(walk);
      if (type === "paragraph" || type === "heading" || type === "listItem" || type === "blockquote") words.push(" ");
    }
  };
  walk(doc);
  return words.join("").replace(/\s+/g, " ").trim();
}

/** The words taken out and put in, a word at a time. Very long texts that differ are told as all out, then all in. */
export function wordDiff(before: string, after: string): WordPart[] {
  // Words, spaces and punctuation each count on their own: "fixture" stays when it gains a comma.
  const a = before.split(/(\s+|[^\p{L}\p{N}\s]+)/u).filter(Boolean);
  const b = after.split(/(\s+|[^\p{L}\p{N}\s]+)/u).filter(Boolean);
  if (a.length * b.length > 4_000_000) return [...(before ? [{ op: "out" as const, text: before }] : []), ...(after ? [{ op: "in" as const, text: after }] : [])];
  // Longest common run, from the end, so the parts can be read out from the start.
  const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) table[i]![j] = a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
  const parts: WordPart[] = [];
  const push = (op: WordPart["op"], text: string) => {
    const last = parts.at(-1);
    if (last?.op === op) last.text += text;
    else parts.push({ op, text });
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push("same", a[i]!);
      i += 1;
      j += 1;
    } else if (i < a.length && (j === b.length || table[i + 1]![j]! >= table[i]![j + 1]!)) push("out", a[i++]!);
    else push("in", b[j++]!);
  }
  return grouped(parts);
}

/** A run of changes, with only spaces between them, is told as one stretch taken out and one put in. */
function grouped(parts: readonly WordPart[]): WordPart[] {
  const out: WordPart[] = [];
  const push = (op: WordPart["op"], text: string) => {
    if (!text) return;
    const last = out.at(-1);
    if (last?.op === op) last.text += text;
    else out.push({ op, text });
  };
  let index = 0;
  while (index < parts.length) {
    const part = parts[index]!;
    if (part.op === "same") {
      push("same", part.text);
      index += 1;
      continue;
    }
    let taken = "";
    let put = "";
    let end = index;
    while (end < parts.length) {
      const each = parts[end]!;
      if (each.op === "out") taken += each.text;
      else if (each.op === "in") put += each.text;
      else if (/^\s+$/.test(each.text) && parts[end + 1] && parts[end + 1]!.op !== "same") {
        taken += each.text;
        put += each.text;
      } else break;
      end += 1;
    }
    const trail = (taken.match(/\s*$/)?.[0] ?? "").length;
    const trailIn = (put.match(/\s*$/)?.[0] ?? "").length;
    const spaces = Math.min(trail, trailIn);
    push("out", spaces ? taken.slice(0, -spaces) : taken);
    push("in", spaces ? put.slice(0, -spaces) : put);
    if (spaces) push("same", taken.slice(-spaces));
    index = end;
  }
  return out;
}

const stable = (value: unknown): string =>
  JSON.stringify(value, (_, held: unknown) => (held && typeof held === "object" && !Array.isArray(held) ? Object.fromEntries(Object.entries(held).sort(([x], [y]) => x.localeCompare(y))) : held));
const empty = (value: unknown) => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
const same = (a: unknown, b: unknown) => (empty(a) && empty(b)) || stable(a) === stable(b);

function scalar(field: AnyField | undefined, value: unknown): string {
  if (empty(value)) return "";
  const options = field?.options as { labels?: Record<string, string> } | undefined;
  const named = (each: unknown) => options?.labels?.[String(each)] ?? String(each);
  if (Array.isArray(value)) return value.map((each) => (each && typeof each === "object" ? scalar(undefined, each) : named(each))).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") {
    const held = value as Record<string, unknown>;
    if ("token" in held) return String(held.token);
    if ("raw" in held) return String(held.raw);
    if (held.type === "external" && typeof held.url === "string") return held.url;
    if (typeof held.url === "string") return held.url;
    return "";
  }
  return named(value);
}

/** One field's change, and those of the fields inside it, or nothing when it is the same. */
function fieldChanges(field: AnyField | undefined, path: string, label: string, before: unknown, after: unknown): FieldChange[] {
  if (same(before, after)) return [];
  const kind = field?.kind;
  if (field && isRef(field)) {
    const ids = (value: unknown) => (Array.isArray(value) ? value : empty(value) ? [] : [value]).map(String);
    if (field.targets.includes(ASSET_TYPE) && field.kind === "ref") return [{ path, label, change: { kind: "image", before: empty(before) ? undefined : { asset: String(before) }, after: empty(after) ? undefined : { asset: String(after) } } }];
    return [{ path, label, change: { kind: "entries", before: ids(before), after: ids(after) } }];
  }
  if (kind === "richText") return [{ path, label, change: { kind: "text", parts: wordDiff(richTextWords(before), richTextWords(after)) } }];
  if (kind === "object") {
    const shape = field as unknown as { image?: boolean; file?: boolean; fields: FieldMap };
    if (shape.image) {
      const side = (value: unknown) => {
        const held = (value ?? {}) as { asset?: string; url?: string };
        return held.asset || held.url ? { ...(held.asset ? { asset: held.asset } : {}), ...(held.url ? { url: held.url } : {}) } : undefined;
      };
      const pictures = same(side(before), side(after)) ? [] : [{ path, label, change: { kind: "image" as const, before: side(before), after: side(after) } }];
      const alt = fieldChanges(undefined, `${path}.alt`, `${label} · Alt text`, (before as { alt?: unknown } | undefined)?.alt, (after as { alt?: unknown } | undefined)?.alt);
      return [...pictures, ...alt];
    }
    if (shape.file) {
      const id = (value: unknown) => (value as { asset?: string } | undefined)?.asset;
      if (id(before) || id(after)) return [{ path, label, change: { kind: "entries", before: id(before) ? [id(before)!] : [], after: id(after) ? [id(after)!] : [] } }];
      return [{ path, label, change: { kind: "value", before: scalar(undefined, before), after: scalar(undefined, after) } }];
    }
    const a = (before ?? {}) as Record<string, unknown>;
    const b = (after ?? {}) as Record<string, unknown>;
    return Object.entries(shape.fields).flatMap(([name, inner]) => fieldChanges(inner, `${path}.${name}`, `${label} · ${labelOf(inner, name)}`, a[name], b[name]));
  }
  if (kind === "array") {
    const items = [...(Array.isArray(before) ? before : []), ...(Array.isArray(after) ? after : [])];
    if (items.every((item) => item === null || typeof item !== "object")) return [{ path, label, change: { kind: "value", before: scalar(field, before), after: scalar(field, after) } }];
    const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);
    const items1 = count(before);
    const items2 = count(after);
    return [{ path, label, change: items1 === items2 ? { kind: "changed" } : { kind: "value", before: items1 === 1 ? "1 item" : `${items1} items`, after: items2 === 1 ? "1 item" : `${items2} items` } }];
  }
  if (kind === "json" || kind === "blocks") return [{ path, label, change: { kind: "changed" } }];
  if (kind === "date" || kind === "datetime") return [{ path, label, change: { kind: "value", when: kind, before: scalar(field, before), after: scalar(field, after) } }];
  if ((kind === "text" || kind === undefined) && (typeof before === "string" || typeof after === "string") && !(field?.options as { address?: boolean } | undefined)?.address)
    return [{ path, label, change: { kind: "text", parts: wordDiff(typeof before === "string" ? before : "", typeof after === "string" ? after : "") } }];
  return [{ path, label, change: { kind: "value", before: scalar(field, before), after: scalar(field, after) } }];
}

interface Placed {
  block: Block;
  parent: Block | null;
  slot: string | null;
  /** Its place among its siblings, from 0. */
  index: number;
  /** Its place in the whole tree, in reading order. */
  order: number;
  siblings: readonly Block[];
}
function placed(blocks: readonly Block[]): Map<string, Placed> {
  const found = new Map<string, Placed>();
  let order = 0;
  const walk = (list: readonly Block[], parent: Block | null, slot: string | null) =>
    list.forEach((block, index) => {
      found.set(block.id, { block, parent, slot, index, order: order++, siblings: list });
      for (const [name, children] of Object.entries(block.slots ?? {})) walk(children, block, name);
    });
  walk(blocks, null, null);
  return found;
}

/** The longest run of ids kept in the same order; the others among them moved. */
function keptInOrder(ids: readonly string[], rank: (id: string) => number): Set<string> {
  const tails: number[] = [];
  const at: number[] = [];
  const back: number[] = [];
  ids.forEach((id, index) => {
    const value = rank(id);
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (rank(ids[tails[middle]!]!) < value) low = middle + 1;
      else high = middle;
    }
    back[index] = low > 0 ? tails[low - 1]! : -1;
    tails[low] = index;
    at[low] = index;
  });
  const kept = new Set<string>();
  for (let index = tails.length ? tails.at(-1)! : -1; index >= 0; index = back[index]!) kept.add(ids[index]!);
  return kept;
}

export interface DiffOptions {
  /** What the blocks are in, for where a top-level block sits: "page", "fragment", "header". */
  noun?: string;
}

/** What changed between two versions of an entry's data: its fields, then its blocks in the order they are read. */
export function diffEntry(config: Config, type: string, before: Record<string, unknown>, after: Record<string, unknown>, options: DiffOptions = {}): Change[] {
  const fields = config.types.get(type)?.fields ?? {};
  const own: Change[] = Object.entries(fields)
    .filter(([name, field]) => !SKIPPED.has(name) && field.kind !== "blocks")
    .flatMap(([name, field]) => fieldChanges(field, name, labelOf(field, name), before[name], after[name]).map((change): Change => ({ kind: "field", ...change })));
  const blocksOf = (data: Record<string, unknown>) => (Array.isArray(data.blocks) ? (data.blocks as Block[]) : []);
  return [...own, ...diffBlocks(config, blocksOf(before), blocksOf(after), options)];
}

export function diffBlocks(config: Config, before: readonly Block[], after: readonly Block[], options: DiffOptions = {}): Change[] {
  const noun = options.noun ?? "page";
  const was = placed(before);
  const now = placed(after);
  const component = (type: string) => config.components.get(type);
  const caption = (block: Block) => {
    const props = component(block.type)?.props ?? {};
    for (const [name, field] of Object.entries(props)) {
      const value = block.props[name];
      const words = field.kind === "richText" ? richTextWords(value) : field.kind === "text" && typeof value === "string" ? value.trim() : "";
      if (words && !(field.options as { address?: boolean } | undefined)?.address) return words.length > 40 ? `${words.slice(0, 39).trimEnd()}…` : words;
    }
    return "";
  };
  const nameOf = (block: Block) => {
    const label = block.type === FRAGMENT ? "Fragment" : labelOf(component(block.type), block.type);
    const words = caption(block);
    return words ? `${label} “${words}”` : label;
  };
  const container = (spot: Placed) => {
    if (!spot.parent) return `on the ${noun}`;
    const slots = Object.keys(component(spot.parent.type)?.slots ?? {});
    const slot = slots.length > 1 && spot.slot ? `, ${humanize(spot.slot)}` : "";
    return `in ${nameOf(spot.parent)}${slot}`;
  };
  const whereIn = (spot: Placed) => `${ordinal(spot.index + 1)} ${container(spot)}`;
  // A moved block's place is told by its neighbour, which says more than a number that may not have changed.
  const besideIn = (spot: Placed) => {
    const before = spot.siblings[spot.index - 1];
    if (!before) return `first ${container(spot)}`;
    return spot.parent ? `after ${nameOf(before)} ${container(spot)}` : `after ${nameOf(before)}`;
  };

  // Moved: to another place in the tree, or out of order among the siblings both versions share.
  const moved = new Set<string>();
  const groups = new Map<string, string[]>();
  for (const [id, spot] of now) {
    const old = was.get(id);
    if (!old) continue;
    if ((old.parent?.id ?? null) !== (spot.parent?.id ?? null) || old.slot !== spot.slot) moved.add(id);
    else {
      const key = `${spot.parent?.id ?? ""}/${spot.slot ?? ""}`;
      groups.set(key, [...(groups.get(key) ?? []), id]);
    }
  }
  for (const ids of groups.values()) {
    const sorted = [...ids].sort((x, y) => now.get(x)!.index - now.get(y)!.index);
    const kept = keptInOrder(sorted, (id) => was.get(id)!.index);
    for (const id of sorted) if (!kept.has(id)) moved.add(id);
  }

  const listed: { key: number; change: Change }[] = [];
  for (const [id, spot] of now) {
    const old = was.get(id);
    if (!old) {
      listed.push({ key: spot.order, change: { kind: "added", block: id, name: nameOf(spot.block), where: whereIn(spot) } });
      continue;
    }
    if (moved.has(id)) listed.push({ key: spot.order, change: { kind: "moved", block: id, name: nameOf(spot.block), from: besideIn(old), where: besideIn(spot) } });
    const props = component(spot.block.type)?.props ?? {};
    const names = [...new Set([...Object.keys(props), ...Object.keys(old.block.props), ...Object.keys(spot.block.props)])];
    const changed = [
      ...names.flatMap((name) => fieldChanges(props[name], name, labelOf(props[name], name), old.block.props[name], spot.block.props[name])),
      ...(same(old.block.variant, spot.block.variant) ? [] : [{ path: "$variant", label: "Style variant", change: { kind: "value" as const, before: humanize(old.block.variant ?? ""), after: humanize(spot.block.variant ?? "") } }]),
      ...styleChanges(old.block.styles, spot.block.styles),
      ...(same(old.block.anchor, spot.block.anchor) ? [] : [{ path: "$anchor", label: "Anchor", change: { kind: "value" as const, before: old.block.anchor ?? "", after: spot.block.anchor ?? "" } }]),
    ];
    if (changed.length > 0) listed.push({ key: spot.order + 0.25, change: { kind: "changed", block: id, name: nameOf(spot.block), where: whereIn(spot), fields: changed } });
  }
  // A removed block is listed where it was: after the block before it that is still there.
  const kept = [...was.values()].sort((x, y) => x.order - y.order);
  let anchor = -1;
  let step = 0;
  for (const spot of kept) {
    const there = now.get(spot.block.id);
    if (there) {
      anchor = there.order;
      step = 0;
      continue;
    }
    step += 1;
    listed.push({ key: anchor + 0.5 + step / 1000, change: { kind: "removed", block: spot.block.id, name: nameOf(spot.block), where: whereIn(spot) } });
  }
  return listed.sort((x, y) => x.key - y.key).map((each) => each.change);
}

/** A block's styles, by condition and property: "Style · padding-top (md)". */
function styleChanges(before: Block["styles"], after: Block["styles"]): FieldChange[] {
  const value = (held: { token: string } | { raw: string } | undefined) => (!held ? "" : "token" in held ? held.token : held.raw);
  const conditions = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return conditions.flatMap((condition) => {
    const a = before?.[condition] ?? {};
    const b = after?.[condition] ?? {};
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((property) => {
      const from = value(a[property]);
      const to = value(b[property]);
      if (from === to) return [];
      const when = condition === "base" || condition === "" ? "" : ` (${condition})`;
      return [{ path: `$styles.${condition}.${property}`, label: `Style · ${property}${when}`, change: { kind: "value" as const, before: from, after: to } }];
    });
  });
}
