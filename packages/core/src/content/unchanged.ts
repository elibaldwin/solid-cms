import type { Queryable } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { REFS, decodeRow, quote, type TableModel } from "../schema/names";
import { diffEntry } from "./diff";

type Config = Pick<CmsConfig, "types" | "components">;

/** CHANGED-1: a draft is a change only where the diff finds one against the published version. */
export const sameAsPublished = (config: Config, type: string, published: Record<string, unknown>, draft: Record<string, unknown>): boolean =>
  diffEntry(config, type, published, draft).length === 0;

/**
 * Removes the drafts that equal their published version, with their draft references: of the entries given, or of
 * every entry of the type (CHANGED-4). Returns the ids whose draft went.
 */
export async function clearUnchangedDrafts(tx: Queryable, config: Config, type: string, model: TableModel, ids?: readonly string[]): Promise<string[]> {
  const table = quote(model.table);
  const { rows } = await tx.query<{ id: string; draft: Record<string, unknown>; published: Record<string, unknown> }>(
    `select d.entry_id as id, to_jsonb(d) - 'cms_search' as draft, to_jsonb(p) - 'cms_search' as published
     from ${table} d join ${table} p on p.entry_id = d.entry_id and p.stage = 'published'
     where d.stage = 'draft' ${ids ? "and d.entry_id = any($1::text[])" : ""}`,
    ids ? [[...ids]] : [],
  );
  const same = rows.filter((row) => sameAsPublished(config, type, decodeRow(model, row.published), decodeRow(model, row.draft))).map((row) => row.id);
  if (same.length > 0) {
    await tx.query(`delete from ${table} where entry_id = any($1::text[]) and stage = 'draft'`, [same]);
    await tx.query(`delete from ${REFS} where source_id = any($1::text[]) and stage = 'draft'`, [same]);
  }
  return same;
}
