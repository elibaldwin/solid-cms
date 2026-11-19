import type { Block } from "@cms/core";

export const ISLAND_DATA_ID = "cms-islands";

/** What the client needs to hydrate one interactive block. Static children are reduced to a count per slot. */
export interface IslandData {
  id: string;
  type: string;
  props: Record<string, unknown>;
  slots: Record<string, number>;
}

/** Hydration ids must be prefix-free, because the client claims nodes by key prefix. Block ids never contain ":". */
export const islandRenderId = (blockId: string) => `${blockId}:`;

export function islandData(block: Block, props: Record<string, unknown>): IslandData {
  const slots: Record<string, number> = {};
  for (const [name, children] of Object.entries(block.slots ?? {})) slots[name] = children.length;
  return { id: block.id, type: block.type, props, slots };
}

/** JSON that is safe inside a script element. */
export const scriptJson = (value: unknown) =>
  JSON.stringify(value).replace(/[<>&]/g, (char) => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"));
