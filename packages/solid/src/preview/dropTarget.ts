import { canPlace, findBlock, locate, walkBlocks, type Block, type CmsConfig } from "@cms/core";
import type { BlockRegistry } from "./registry";

/** What is being dragged: a new block of a component, or an existing block. */
export interface Dragged {
  type: string;
  id?: string;
  /** For a fragment: the components at its top, which decide where it may go. */
  roots?: readonly string[];
  /** For a new instance of a fragment: the fragment. */
  fragment?: string;
}

export interface DropTarget {
  parent: string | null;
  slot: string;
  /** Insert before the block currently at this index of the target list. */
  index: number;
  /** False when the component may not go there. The drop is then refused. */
  ok: boolean;
  reason?: string;
  /** Where to draw the indicator, in viewport coordinates: a thin bar between blocks, or a box for "into this block". */
  indicator: { left: number; top: number; width: number; height: number };
}

const EDGE = 0.25;
const BAR = 3;

/** Whether a block and its neighbour sit side by side, so that "before" means left of it rather than above it. */
function isHorizontal(registry: BlockRegistry, list: readonly Block[], index: number): boolean {
  const own = registry.rectOf(list[index]!.id);
  const other = list[index + 1] ?? list[index - 1];
  const neighbour = other ? registry.rectOf(other.id) : undefined;
  return !!own && !!neighbour && Math.abs(neighbour.top - own.top) < own.height / 2 && Math.abs(neighbour.left - own.left) > 1;
}

/**
 * Finds where a drop at a point would land. Near a block's edge it lands before or after that block.
 * In its middle it lands inside the block's first slot that accepts the component, if there is one.
 */
export function dropTargetAt(options: {
  config: CmsConfig;
  type: string;
  blocks: Block[];
  registry: BlockRegistry;
  x: number;
  y: number;
  dragged: Dragged;
}): DropTarget | null {
  const { config, blocks, registry, x, y, dragged } = options;
  const placement = { type: options.type };
  const finish = (parent: string | null, slot: string, index: number, indicator: DropTarget["indicator"]): DropTarget => {
    const allowed = canPlace(config, placement, blocks, { parent, slot }, dragged.type, dragged.id, dragged.roots);
    return { parent, slot, index, indicator, ok: allowed.ok, ...(allowed.ok ? {} : { reason: allowed.reason }) };
  };

  const over = registry.blockAt(document.elementFromPoint(x, y));
  if (!over) {
    const last = blocks.at(-1);
    const rect = last ? registry.rectOf(last.id) : undefined;
    const width = rect?.width ?? document.documentElement.clientWidth;
    return finish(null, "", blocks.length, { left: rect?.left ?? 0, top: rect?.bottom ?? 0, width, height: BAR });
  }
  const moving = dragged.id ? findBlock(blocks, dragged.id) : undefined;
  if (moving && [...walkBlocks([moving])].some((block) => block.id === over)) return null;

  const at = locate(blocks, over);
  const rect = registry.rectOf(over);
  const block = findBlock(blocks, over);
  if (!at || !rect || !block) return null;

  const horizontal = isHorizontal(registry, at.list, at.index);
  const along = horizontal ? (x - rect.left) / rect.width : (y - rect.top) / rect.height;
  const inside = along > EDGE && along < 1 - EDGE;
  if (inside) {
    const slots = Object.keys(config.components.get(block.type)?.slots ?? {});
    const slot = slots.find((name) => canPlace(config, placement, blocks, { parent: over, slot: name }, dragged.type, dragged.id, dragged.roots).ok);
    if (slot) return finish(over, slot, block.slots?.[slot]?.length ?? 0, { left: rect.left, top: rect.top, width: rect.width, height: rect.height });
  }

  const after = along >= 0.5;
  const indicator = horizontal
    ? { left: (after ? rect.right : rect.left) - BAR / 2, top: rect.top, width: BAR, height: rect.height }
    : { left: rect.left, top: (after ? rect.bottom : rect.top) - BAR / 2, width: rect.width, height: BAR };
  return finish(at.parent, at.slot, at.index + (after ? 1 : 0), indicator);
}
