import type { CmsConfig } from "../schema/config";
import type { Block } from "../schema/blocks";
import { FRAGMENT, walkBlocks } from "../schema/blocks";
import { fragmentPlacementProblem } from "./fragments";
import { findBlock, locate } from "./ops";

type Config = Pick<CmsConfig, "types" | "components">;

export interface Placement {
  /** The content type the tree belongs to, and the name of its block-tree field. */
  type: string;
  field?: string;
}

/** The slot rules at a place in the tree: the page type's allow-list at the root, the parent component's slot otherwise. */
function rulesAt(config: Config, placement: Placement, blocks: Block[], parent: string | null, slot: string) {
  if (parent === null) {
    const field = config.types.get(placement.type)?.fields[placement.field ?? "blocks"] as { allow?: readonly string[] } | undefined;
    return { allow: field?.allow, max: undefined as number | undefined, list: blocks, exists: true };
  }
  const block = findBlock(blocks, parent);
  const rule = block ? config.components.get(block.type)?.slots[slot] : undefined;
  return { allow: rule?.allow, max: rule?.max, list: block?.slots?.[slot] ?? [], exists: !!rule };
}

/** The components that may be placed in a slot (or at the root), by its allow-list alone. */
export function allowedComponents(config: Config, placement: Placement, blocks: Block[], parent: string | null, slot: string): string[] {
  const rules = rulesAt(config, placement, blocks, parent, slot);
  if (!rules.exists) return [];
  // A fragment isn't offered as a component: each fragment is offered by itself, where what is at its top may go.
  return [...config.components.keys()].filter((name) => name !== FRAGMENT && (!rules.allow || rules.allow.includes(name)));
}

/**
 * Whether the editor offers a component in a tree of a type (OFFER-1, OFFER-3): what its definition says, and never a
 * layout region's own component, which is the region's and has no place inside a page or a fragment.
 */
export function offered(config: Pick<CmsConfig, "components" | "regions">, name: string, type: string): boolean {
  if ([...config.regions.values()].some((region) => region.component === name)) return false;
  const offer = config.components.get(name)?.offer;
  return offer === undefined || offer === true || (Array.isArray(offer) && offer.includes(type));
}

/**
 * Whether a component may go at a position: allowed there, room left, and (for a move) not inside itself.
 * The editor asks this for every palette entry and drop target; the server enforces the same rules on save.
 * For a fragment, `roots` are the components at its top: it may go only where every one of them may.
 */
export function canPlace(
  config: Config,
  placement: Placement,
  blocks: Block[],
  target: { parent: string | null; slot: string },
  component: string,
  moving?: string,
  roots: readonly string[] = [],
): { ok: true } | { ok: false; reason: string } {
  const rules = rulesAt(config, placement, blocks, target.parent, target.slot);
  if (!rules.exists) return { ok: false, reason: "There is no such slot." };
  if (component === FRAGMENT) {
    const problem = fragmentPlacementProblem(roots, rules.allow);
    if (problem) return { ok: false, reason: `This fragment ${problem}.` };
  } else if (rules.allow && !rules.allow.includes(component)) return { ok: false, reason: `${component} is not allowed here.` };
  const occupied = rules.list.filter((block) => block.id !== moving).length;
  if (rules.max !== undefined && occupied >= rules.max) return { ok: false, reason: rules.max === 1 ? "Only 1 block is allowed here." : `Only ${rules.max} blocks are allowed here.` };
  if (moving && target.parent !== null) {
    const subject = findBlock(blocks, moving);
    if (subject && [...walkBlocks([subject])].some((block) => block.id === target.parent)) return { ok: false, reason: "A block can't be moved inside itself." };
  }
  return { ok: true };
}

/** Whether a block may be removed without leaving its slot under its minimum. */
export function canRemove(config: Config, blocks: Block[], id: string): { ok: true } | { ok: false; reason: string } {
  const at = locate(blocks, id);
  if (!at || at.parent === null) return { ok: true };
  const parent = findBlock(blocks, at.parent);
  const min = parent ? config.components.get(parent.type)?.slots[at.slot]?.min : undefined;
  return min !== undefined && at.list.length <= min ? { ok: false, reason: `This slot needs at least ${min}.` } : { ok: true };
}
