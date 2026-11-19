export interface Block {
  id: string;
  type: string;
  props: Record<string, unknown>;
  slots?: Record<string, Block[]>;
  /** The component schema version the block was written with. Absent means 1. */
  v?: number;
}

/** Depth-first walk over a block tree, parents before children. */
export function* walkBlocks(blocks: readonly Block[]): Generator<Block> {
  for (const block of blocks) {
    yield block;
    for (const children of Object.values(block.slots ?? {})) yield* walkBlocks(children);
  }
}
