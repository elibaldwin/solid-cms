import { generateDrizzleJson, generateMigration } from "drizzle-kit/api";
import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { META } from "./names";
import { buildTables } from "./tables";

type Snapshot = ReturnType<typeof generateDrizzleJson>;
const SNAPSHOT_KEY = "schema_snapshot";

async function storedSnapshot(db: Db): Promise<Snapshot | undefined> {
  const exists = await db.query<{ present: boolean }>("select to_regclass($1) is not null as present", [META]);
  if (!exists.rows[0]?.present) return undefined;
  const { rows } = await db.query<{ value: Snapshot }>(`select value from ${META} where key = $1`, [SNAPSHOT_KEY]);
  return rows[0]?.value;
}

/** The SQL that takes the database from its recorded schema to the one the config describes. */
export async function schemaDiff(db: Db, config: Pick<CmsConfig, "types">): Promise<{ statements: string[]; snapshot: Snapshot }> {
  const previous = (await storedSnapshot(db)) ?? generateDrizzleJson({});
  const snapshot = generateDrizzleJson(buildTables(config), previous.id);
  return { statements: await generateMigration(previous, snapshot), snapshot };
}

/**
 * Applies the diff directly, with no migration file and no data-loss checks.
 * For tests and throwaway development databases. Real schema changes go through migrations (M4).
 */
export async function syncSchema(db: Db, config: Pick<CmsConfig, "types">): Promise<string[]> {
  const { statements, snapshot } = await schemaDiff(db, config);
  if (statements.length === 0) return statements;
  await db.transaction(async (tx) => {
    for (const statement of statements) await tx.query(statement);
    await tx.query(
      `insert into ${META} (key, value) values ($1, $2::jsonb) on conflict (key) do update set value = excluded.value`,
      [SNAPSHOT_KEY, JSON.stringify(snapshot)],
    );
  });
  return statements;
}
