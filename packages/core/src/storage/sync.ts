import type { Db } from "../db/types";
import { migrateContent } from "../migrate/content";
import { planMigration } from "../migrate/plan";
import { appliedSnapshot, applyMigration } from "../migrate/runner";
import type { CmsConfig } from "../schema/config";

/**
 * Brings a database straight to the config's structure, with no migration file and no data-loss checks.
 * For tests and throwaway development databases. Real schema changes go through migration files.
 */
export async function syncSchema(db: Db, config: CmsConfig): Promise<string[]> {
  const plan = await planMigration(config, await appliedSnapshot(db), { allowDestructive: true });
  if (plan.changed) await applyMigration(db, { id: "sync", ...plan }, { record: false });
  await migrateContent(db, config);
  return plan.sql;
}
