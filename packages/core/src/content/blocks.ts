export interface Block {
  id: string;
  type: string;
  props: Record<string, unknown>;
  slots?: Record<string, Block[]>;
}

export interface PageDoc {
  id: string;
  type: string;
  path: string;
  title: string;
  blocks: Block[];
}

/** Depth-first walk over a block tree, parents before children. */
export function* walkBlocks(blocks: readonly Block[]): Generator<Block> {
  for (const block of blocks) {
    yield block;
    for (const children of Object.values(block.slots ?? {})) yield* walkBlocks(children);
  }
}
