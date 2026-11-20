import type { Block } from "../content/blocks";
import { isDesignMark } from "../content/richtext";
import { walkBlocks } from "../content/blocks";
import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { validateEntry } from "../schema/validate";
import { ENTRIES, VERSIONS, modelOf } from "../storage/names";
import { eachRow, type Migration } from "./runner";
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
    for await (const rows of eachRow(db, modelOf(def))) {
      for (const row of rows) for (const problem of problems(config, def.name, row.data)) issues.push({ entry: row.id, type: def.name, where: row.stage, ...problem });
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

/** One entry's legacy rich text values: imported colors and sizes that match no design token (RT-2). */
export interface LegacyCount {
  entry: string;
  type: string;
  where: string;
  count: number;
  values: Record<string, number>;
}

/** Counts the legacy values in every stored row, wherever rich text holds them: fields, blocks, embedded blocks. */
export async function checkContent(db: Db, config: CmsConfig): Promise<LegacyCount[]> {
  const found: LegacyCount[] = [];
  for (const def of config.types.values()) {
    for await (const rows of eachRow(db, modelOf(def))) for (const row of rows) {
      const values: Record<string, number> = {};
      const walk = (value: unknown): void => {
        if (Array.isArray(value)) return void value.forEach(walk);
        if (typeof value !== "object" || value === null) return;
        const node = value as { marks?: unknown; [key: string]: unknown };
        if (Array.isArray(node.marks)) {
          for (const mark of node.marks as { type?: string; attrs?: { legacy?: unknown } }[]) {
            if (mark.type && isDesignMark(mark.type) && typeof mark.attrs?.legacy === "string") values[mark.attrs.legacy] = (values[mark.attrs.legacy] ?? 0) + 1;
          }
        }
        for (const inner of Object.values(node)) walk(inner);
      };
      walk(row.data);
      const count = Object.values(values).reduce((sum, each) => sum + each, 0);
      if (count > 0) found.push({ entry: row.id, type: def.name, where: row.stage, count, values });
    }
  }
  return found.sort((a, b) => b.count - a.count || (a.entry < b.entry ? -1 : 1));
}
