import type { Block } from "../content/blocks";
import { walkBlocks } from "../content/blocks";
import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { validateEntry } from "../schema/validate";
import { ENTRIES, VERSIONS, modelOf } from "../storage/names";
import { readRows, type Migration } from "./runner";
import { upgradeData } from "./versions";

export interface CheckIssue {
  entry: string;
  type: string;
  /** "draft", "published" or "version 3". */
  where: string;
  path: string;
  message: string;
}

function problems(config: CmsConfig, typeName: string, data: Record<string, unknown>): { path: string; message: string }[] {
  const found = validateEntry(config, typeName, data);
  const def = config.types.get(typeName);
  for (const [name, field] of Object.entries(def?.fields ?? {})) {
    if (field.kind !== "blocks" || !Array.isArray(data[name])) continue;
    for (const block of walkBlocks(data[name] as Block[])) {
      const wanted = config.components.get(block.type)?.version ?? 1;
      if (config.components.has(block.type) && (block.v ?? 1) !== wanted) {
        found.push({ path: `${name}/${block.id}`, message: `is at version ${block.v ?? 1}, but ${block.type} is at version ${wanted}` });
      }
    }
  }
  return found;
}

/**
 * Validates everything stored against the current config: every entry in both stages, and every
 * historical version as it would be after upgrading. An empty result means the content is clean.
 */
export async function check(db: Db, config: CmsConfig, migrations: readonly Migration[] = []): Promise<CheckIssue[]> {
  const issues: CheckIssue[] = [];
  for (const def of config.types.values()) {
    for (const row of await readRows(db, modelOf(def))) {
      for (const problem of problems(config, def.name, row.data)) issues.push({ entry: row.id, type: def.name, where: row.stage, ...problem });
    }
  }
  const { rows } = await db.query<{ id: string; type: string; version: number; migration: string | null; data: Record<string, unknown> }>(
    `select v.entry_id as id, e.type, v.version, v.migration, v.data from ${VERSIONS} v join ${ENTRIES} e on e.id = v.entry_id order by v.entry_id, v.version`,
  );
  for (const row of rows) {
    if (!config.types.has(row.type)) continue;
    const upgraded = upgradeData(config, migrations, row.type, row.data, row.migration);
    for (const problem of problems(config, row.type, upgraded)) issues.push({ entry: row.id, type: row.type, where: `version ${row.version}`, ...problem });
  }
  return issues;
}
