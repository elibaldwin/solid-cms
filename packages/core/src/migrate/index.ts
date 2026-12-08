import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { migrateContent } from "./content";
import { MigrationError, appliedMigrations, appliedSnapshot, applyMigration, type Migration } from "./runner";
import { sameSnapshot, snapshotOf } from "./snapshot";

/**
 * Applies every pending migration, each in its own transaction, then rewrites stored content
 * (block trees, tokens) and the reference index to match the config.
 */
export async function migrate(db: Db, config: CmsConfig, migrations: readonly Migration[]): Promise<{ applied: string[]; rewritten: number }> {
  const done = await appliedMigrations(db);
  const applied: string[] = [];
  for (const migration of migrations) {
    if (done.includes(migration.id)) continue;
    await applyMigration(db, migration, { config });
    applied.push(migration.id);
  }
  if (!sameSnapshot(await appliedSnapshot(db), snapshotOf(config))) {
    throw new MigrationError('The config has changes that no migration covers. Run "cms migrate:generate" first.');
  }
  return { applied, rewritten: await migrateContent(db, config) };
}

export { check, checkContent, type CheckIssue, type LegacyCount } from "./check";
export { migrateBlocks, migrateContent, migrateEntryData } from "./content";
export {
  MigrationError,
  OutOfSyncError,
  appliedMigrations,
  appliedSnapshot,
  applyMigration,
  assertInSync,
  defineMigration,
  migrationStatus,
  readMeta,
  writeMeta,
  type EntryTransform,
  type Migration,
  type MigrationStatus,
} from "./runner";
export { emptySnapshot, sameSnapshot, snapshotOf, type Snapshot } from "./snapshot";
export { upgradeData } from "./versions";
export { moveEntriesSql, type EntryMove } from "./move";
export { blockProp, groupsOf, hasBlock, linksOf, menuItems, regionComponentSql } from "./regions";
export type { MigrationPlan, Renames } from "./plan";
