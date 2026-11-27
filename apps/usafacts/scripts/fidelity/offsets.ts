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
}

const named = (block: Collected["blocks"][number], types: ReadonlyMap<string, string>) => block.name ?? types.get(block.id) ?? "unknown";

/**
 * Where each block both sides have sits in the nearest block above it that both have, against live's: listed where it
 * differs by more than `tolerance` px, and only where the difference starts, so the siblings a taller block pushes
 * down by the same amount aren't each listed. The blocks at the top level on both sides (an article's, say) are read
 * against the first of them both sides show, as "page" (FID-20). Reported, not scored.
 */
export function offsetsInParent(live: Collected, here: Collected, types: ReadonlyMap<string, string>, tolerance = 4): Offset[] {
  const liveAt = new Map(live.blocks.map((block, index) => [block.id, index]));
  const liveAbove = (index: number, ancestor: number) => {
    for (let at = live.blocks[index]!.parent; at !== null && at !== undefined; at = live.blocks[at]!.parent) if (at === ancestor) return true;
    return false;
  };
  const seen = (box: readonly number[]) => box[2]! > 0 && box[3]! > 0;
  const last = new Map<number, { top: number; left: number; name: string }>();
  const out: Offset[] = [];
  const PAGE = -1;
  const topLevel = (block: Collected["blocks"][number]) => block.parent === null || block.parent === undefined;
  const first = here.blocks.find((block) => {
    const li = liveAt.get(block.id);
    return li !== undefined && topLevel(block) && topLevel(live.blocks[li]!) && seen(block.box) && seen(live.blocks[li]!.box);
  });
  const pageBoxes: [readonly number[], readonly number[]] | undefined = first ? [first.box, live.blocks[liveAt.get(first.id)!]!.box] : undefined;
  for (const block of here.blocks) {
    const li = liveAt.get(block.id);
    if (li === undefined) continue;
    const other = live.blocks[li]!;
    if (topLevel(block) && topLevel(other)) {
      if (!pageBoxes || !seen(block.box) || !seen(other.box)) continue;
      const [hp, lp] = pageBoxes;
      const top = Math.round(block.box[1] - hp[1]! - (other.box[1] - lp[1]!));
      const left = Math.round(block.box[0] - hp[0]! - (other.box[0] - lp[0]!));
      const before = last.get(PAGE);
      last.set(PAGE, { top, left, name: named(block, types) });
      if (Math.abs(top) <= tolerance && Math.abs(left) <= tolerance) continue;
      if (before && Math.abs(before.top - top) <= tolerance && Math.abs(before.left - left) <= tolerance) continue;
      out.push({ component: named(block, types), parent: "page", top, left, ...(before ? { after: before.name } : {}) });
      continue;
    }
    let parent = block.parent;
    let liveParent: number | undefined;
    for (; parent !== null && parent !== undefined; parent = here.blocks[parent]!.parent) {
      const match = liveAt.get(here.blocks[parent]!.id);
      if (match !== undefined && liveAbove(li, match)) {
        liveParent = match;
        break;
      }
    }
    if (parent === null || parent === undefined || liveParent === undefined) continue;
    const [hp, lp] = [here.blocks[parent]!.box, live.blocks[liveParent]!.box];
    if (![block.box, other.box, hp, lp].every(seen)) continue;
    const top = Math.round(block.box[1] - hp[1] - (other.box[1] - lp[1]));
    const left = Math.round(block.box[0] - hp[0] - (other.box[0] - lp[0]));
    const before = last.get(parent);
    last.set(parent, { top, left, name: named(block, types) });
    if (Math.abs(top) <= tolerance && Math.abs(left) <= tolerance) continue;
    if (before && Math.abs(before.top - top) <= tolerance && Math.abs(before.left - left) <= tolerance) continue;
    out.push({ component: named(block, types), parent: named(here.blocks[parent]!, types), top, left, ...(before ? { after: before.name } : {}) });
  }
  return out;
}
