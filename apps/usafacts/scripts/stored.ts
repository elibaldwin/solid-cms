import type { Block, Db } from "@cms/core";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";
import { url } from "../cms.db";
import { privatePageTypes } from "../src/scope";

// Reads of the imported content for the measuring tools (SIDE-1, COVER-4). They only read: the connection is
// read-only, so a mistake here can't change the owner's import.

/** Page types with no public route (BASE-2). */
export const EXCLUDED_PAGE_TYPES: readonly string[] = [...privatePageTypes];

export const publicPageTypes = () => [...config.pages.keys()].filter((type) => !EXCLUDED_PAGE_TYPES.includes(type));

export const openReadOnly = (): Db => createPostgresDb(`${url}${url.includes("?") ? "&" : "?"}default_transaction_read_only=on`, { max: 2 });

export const table = (type: string) => `"cms_t_${type.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`).replace(/"/g, '""')}"`;

/** The published fragments' blocks, by entry id. */
export async function readFragments(db: Db): Promise<Map<string, Block[]>> {
  const { rows } = await db.query<{ id: string; blocks: Block[] | null }>(`select entry_id as id, blocks from ${table("fragment")} where stage = 'published'`);
  return new Map(rows.map((row) => [row.id, row.blocks ?? []]));
}

export interface StoredPage {
  id: string;
  path: string;
  blocks: Block[];
}

/** A page type's published pages, a batch at a time, so the 36k answer pages never sit in memory at once. */
export async function* publishedPages(db: Db, type: string, batch = 1000): AsyncGenerator<StoredPage> {
  let after = "";
  for (;;) {
    const { rows } = await db.query<{ id: string; path: string; blocks: Block[] | null }>(
      `select entry_id as id, path, blocks from ${table(type)} where stage = 'published' and entry_id > $1 order by entry_id limit ${batch}`,
      [after],
    );
    for (const row of rows) yield { id: row.id, path: row.path, blocks: row.blocks ?? [] };
    if (rows.length < batch) return;
    after = rows.at(-1)!.id;
  }
}
