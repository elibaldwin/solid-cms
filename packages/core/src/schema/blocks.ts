export interface Block {
  id: string;
  type: string;
  props: Record<string, unknown>;
  slots?: Record<string, Block[]>;
  /** CSS for this block, by condition. Token values are stored by name. */
  styles?: Record<string, Record<string, { token: string } | { raw: string }>>;
  /** The component schema version the block was written with. Absent means 1. */
  v?: number;
  /** One of the style variants its component declares. Absent means the first. */
  variant?: string;
  /** The block's id in the page's HTML, for in-page links. */
  anchor?: string;
}

/** The built-in component that places a fragment, and the content type a fragment is an entry of. */
export const FRAGMENT = "Fragment";
export const FRAGMENT_TYPE = "fragment";
/** Where a fetched page holds an instance's blocks: a slot only the fetcher fills. Nothing is stored in it. */
export const FRAGMENT_SLOT = "content";
/** Joins an instance's id to the ids of the blocks inside it, so a fragment placed twice has no two blocks alike. */
export const FRAGMENT_SEP = "__";

/** Depth-first walk over a block tree, parents before children. */
export function* walkBlocks(blocks: readonly Block[]): Generator<Block> {
  for (const block of blocks) {
    yield block;
    for (const children of Object.values(block.slots ?? {})) yield* walkBlocks(children);
  }
}
