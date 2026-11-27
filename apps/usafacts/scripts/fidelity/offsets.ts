import type { Collected } from "./collect";

/** A block that sits higher or lower (or further across) in its parent than live's same block, by how much. */
export interface Offset {
  component: string;
  /** The nearest block above it that both sides have; "page" for a block at the top of the page's blocks. */
  parent: string;
  /** Here's offset from that block's top, less live's: positive is lower here. */
  top: number;
  /** The same across: positive is further right here. */
  left: number;
  /** The block before it in the same parent, whose height is often the cause. */
  after?: string;
  /**
   * Where a difference in the block before it starts (FID-20): the innermost block both sides have whose height differs
   * by as much, and the blocks only one side draws inside it, if any; or "between", when the step isn't in the block
   * before, with the blocks between the two that only one side draws; or "before", for the first block both have in a
   * parent, with what only one side draws ahead of it.
   */
  root?: { component: string; dh: number; onlyHere: string[]; onlyLive: string[] };
}

type Blocks = Collected["blocks"];
const named = (block: Blocks[number], types: ReadonlyMap<string, string>) => block.name ?? types.get(block.id) ?? "unknown";

/** A step under 8 px between two blocks is close enough to live's (v8.38, section 2 row 30): it isn't listed. */
export const CLOSE_ENOUGH = 7;

/**
 * Where each block both sides have sits in the nearest block above it that both have, against live's: listed where it
 * differs by more than `tolerance` px, and only where the difference starts, so the siblings a taller block pushes
 * down by the same amount aren't each listed. The blocks at the top level on both sides (an article's, say) are read
 * against the first of them both sides show, as "page" (FID-20). Each entry after a sibling names where the sibling's
 * height difference comes from (`root`). Reported, not scored.
 */
export function offsetsInParent(live: Collected, here: Collected, types: ReadonlyMap<string, string>, tolerance = CLOSE_ENOUGH): Offset[] {
  const liveAt = new Map(live.blocks.map((block, index) => [block.id, index]));
  const hereAt = new Map(here.blocks.map((block, index) => [block.id, index]));
  const liveAbove = (index: number, ancestor: number) => {
    for (let at = live.blocks[index]!.parent; at !== null && at !== undefined; at = live.blocks[at]!.parent) if (at === ancestor) return true;
    return false;
  };
  const seen = (box: readonly number[]) => box[2]! > 0 && box[3]! > 0;
  const topLevel = (block: Blocks[number]) => block.parent === null || block.parent === undefined;
  const children = (blocks: Blocks, index: number) => blocks.filter((block) => block.parent === index);
  /** Whether a block of here's holds a block live has too, at any depth. */
  const holdsPaired = (index: number): boolean => children(here.blocks, index).some((block) => liveAt.has(block.id) || holdsPaired(hereAt.get(block.id)!));
  /** A block's children, read through one only here that holds paired blocks: a Columns block's column has no id on live. */
  const through = (index: number): Blocks =>
    children(here.blocks, index).flatMap((block) => (!liveAt.has(block.id) && holdsPaired(hereAt.get(block.id)!) ? through(hereAt.get(block.id)!) : [block]));
  /** The innermost paired block under here's block `index` whose height differs most, while it differs. */
  const rootOf = (index: number): Offset["root"] => {
    let at = index;
    for (let depth = 0; depth < 12; depth++) {
      const li = liveAt.get(here.blocks[at]!.id);
      const kids = through(at);
      const paired = kids.filter((block) => liveAt.has(block.id)).map((block) => ({ index: hereAt.get(block.id)!, dh: Math.round(block.box[3]! - live.blocks[liveAt.get(block.id)!]!.box[3]!) }));
      const largest = paired.sort((a, b) => Math.abs(b.dh) - Math.abs(a.dh))[0];
      if (largest && Math.abs(largest.dh) > tolerance) {
        at = largest.index;
        continue;
      }
      const onlyHere = kids.filter((block) => !liveAt.has(block.id) && seen(block.box)).map((block) => named(block, types));
      const onlyLive = li === undefined ? [] : children(live.blocks, li).filter((block) => !hereAt.has(block.id) && seen(block.box)).map((block) => named(block, types));
      return { component: named(here.blocks[at]!, types), dh: li === undefined ? 0 : Math.round(here.blocks[at]!.box[3]! - live.blocks[li]!.box[3]!), onlyHere, onlyLive };
    }
    return undefined;
  };
  const last = new Map<number, { top: number; left: number; index: number }>();
  /** The blocks drawn between two siblings (or a parent and its first child), on one side, that the other side doesn't have. */
  const between = (blocks: Blocks, has: ReadonlyMap<string, number>, from: number, to: number) =>
    blocks.slice(from + 1, to).filter((block) => (block.parent ?? null) === (blocks[to]!.parent ?? null) && !has.has(block.id) && seen(block.box)).map((block) => named(block, types));
  const out: Offset[] = [];
  const PAGE = -1;
  const first = here.blocks.find((block) => {
    const li = liveAt.get(block.id);
    return li !== undefined && topLevel(block) && topLevel(live.blocks[li]!) && seen(block.box) && seen(live.blocks[li]!.box);
  });
  const pageBoxes: [readonly number[], readonly number[]] | undefined = first ? [first.box, live.blocks[liveAt.get(first.id)!]!.box] : undefined;
  here.blocks.forEach((block, index) => {
    const li = liveAt.get(block.id);
    if (li === undefined) return;
    const other = live.blocks[li]!;
    let key: number;
    let boxes: [readonly number[], readonly number[]];
    let parentName: string;
    if (topLevel(block) && topLevel(other)) {
      if (!pageBoxes || !seen(block.box) || !seen(other.box)) return;
      [key, boxes, parentName] = [PAGE, pageBoxes, "page"];
    } else {
      let parent = block.parent;
      let liveParent: number | undefined;
      for (; parent !== null && parent !== undefined; parent = here.blocks[parent]!.parent) {
        const match = liveAt.get(here.blocks[parent]!.id);
        if (match !== undefined && liveAbove(li, match)) {
          liveParent = match;
          break;
        }
      }
      if (parent === null || parent === undefined || liveParent === undefined) return;
      boxes = [here.blocks[parent]!.box, live.blocks[liveParent]!.box];
      if (![block.box, other.box, ...boxes].every(seen)) return;
      [key, parentName] = [parent, named(here.blocks[parent]!, types)];
    }
    const [hp, lp] = boxes;
    const top = Math.round(block.box[1]! - hp[1]! - (other.box[1]! - lp[1]!));
    const left = Math.round(block.box[0]! - hp[0]! - (other.box[0]! - lp[0]!));
    const before = last.get(key);
    last.set(key, { top, left, index });
    if (Math.abs(top) <= tolerance && Math.abs(left) <= tolerance) return;
    if (before && Math.abs(before.top - top) <= tolerance && Math.abs(before.left - left) <= tolerance) return;
    let root = before ? rootOf(before.index) : undefined;
    // A step the block before doesn't account for is in what lies between them.
    // The first block both have in a parent: what only one side draws before it.
    if (!before) {
      const parentHere = key === PAGE ? -1 : key;
      const parentLive = key === PAGE ? -1 : liveAt.get(here.blocks[key]!.id)!;
      const onlyHere = between(here.blocks, liveAt, parentHere, index);
      const onlyLive = between(live.blocks, hereAt, parentLive, li);
      if (onlyHere.length || onlyLive.length) root = { component: "before", dh: top, onlyHere, onlyLive };
    }
    const prevLive = before ? liveAt.get(here.blocks[before.index]!.id)! : -1;
    const prevDh = before ? Math.round(here.blocks[before.index]!.box[3]! - live.blocks[prevLive]!.box[3]!) : 0;
    if (before && Math.abs(top - before.top - prevDh) > tolerance) {
      root = { component: "between", dh: top - before.top - prevDh, onlyHere: between(here.blocks, liveAt, before.index, index), onlyLive: between(live.blocks, hereAt, prevLive, li) };
    }
    out.push({ component: named(block, types), parent: parentName, top, left, ...(before ? { after: named(here.blocks[before.index]!, types) } : {}), ...(root ? { root } : {}) });
  });
  return out;
}

/**
 * FID-21: the space between the page's blocks and the shell around them, edge to edge of what is drawn (text, pictures,
 * grounds): from the part above (the banner, the header) to the first thing a block draws, and from the last one to the part below (the
 * sources, the footer). A part beside the blocks (the date rail) or an opened state isn't one. Each differs from live's
 * as an entry of the same list, "after" the part above or "in" the page above the part below.
 */
export function shellGaps(live: Collected, here: Collected, types: ReadonlyMap<string, string>, tolerance = CLOSE_ENOUGH): Offset[] {
  const read = (page: Collected) => {
    const top = (index: number) => {
      let at = index;
      while ((page.blocks[at]!.parent ?? null) !== null) at = page.blocks[at]!.parent!;
      return page.blocks[at]!;
    };
    // What the shell draws outside the blocks counts too (live's answer shell draws its related pages itself).
    const drawn = [...page.runs, ...page.images, ...(page.looks ?? [])].filter((item) => !item.part && item.box[2]! > 0 && item.box[3]! > 0);
    if (drawn.length === 0) return undefined;
    const first = drawn.reduce((a, b) => (b.box[1]! < a.box[1]! ? b : a));
    const last = drawn.reduce((a, b) => (b.box[1]! + b.box[3]! > a.box[1]! + a.box[3]! ? b : a));
    const bottom = last.box[1]! + last.box[3]!;
    const flow = (page.parts ?? []).filter((part) => !part.name.startsWith("state:") && part.name !== "date-rail" && part.box[3]! > 0);
    const above = flow.filter((part) => part.box[1]! + part.box[3]! <= first.box[1]! + 1).sort((a, b) => b.box[1]! + b.box[3]! - (a.box[1]! + a.box[3]!))[0];
    const below = flow.filter((part) => part.box[1]! >= bottom - 1).sort((a, b) => a.box[1]! - b.box[1]!)[0];
    return {
      first: first.block === null || first.block === undefined ? "page" : named(top(first.block), types),
      last: last.block === null || last.block === undefined ? "page" : named(top(last.block), types),
      above: above && { name: above.name, gap: Math.round(first.box[1]! - (above.box[1]! + above.box[3]!)) },
      below: below && { name: below.name, gap: Math.round(below.box[1]! - bottom) },
    };
  };
  const [l, h] = [read(live), read(here)];
  if (!l || !h) return [];
  const out: Offset[] = [];
  if (l.above && h.above && l.above.name === h.above.name && Math.abs(h.above.gap - l.above.gap) > tolerance) out.push({ component: h.first, parent: "page", after: `shell:${h.above.name}`, top: h.above.gap - l.above.gap, left: 0 });
  if (l.below && h.below && l.below.name === h.below.name && Math.abs(h.below.gap - l.below.gap) > tolerance) out.push({ component: `shell:${h.below.name}`, parent: "page", after: h.last, top: h.below.gap - l.below.gap, left: 0 });
  return out;
}
