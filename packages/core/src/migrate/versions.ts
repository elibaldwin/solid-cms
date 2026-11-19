import type { CmsConfig } from "../schema/config";
import { applyDefaults } from "../schema/fields";
import { migrateEntryData } from "./content";
import { renameKeys, type Migration } from "./runner";

type Config = Pick<CmsConfig, "types" | "components" | "removedComponents" | "tokenAliases" | "tokens">;

/**
 * Upgrades data that was stored under an older schema: replays the field renames and data transforms of every
 * migration applied since, then upgrades its block trees and tokens. Used when an old version is read or restored.
 */
export function upgradeData(
  config: Config,
  migrations: readonly Migration[],
  typeName: string,
  data: Record<string, unknown>,
  writtenAt: string | null,
): Record<string, unknown> {
  const later = migrations.filter((migration) => writtenAt === null || migration.id > writtenAt);
  // The type may have been renamed since. Walk back from its current name to find its name at each migration.
  const nameAfter: string[] = [];
  let name = typeName;
  for (let index = later.length - 1; index >= 0; index--) {
    nameAfter[index] = name;
    name = later[index]!.renames.types[name] ?? name;
  }
  let current = data;
  later.forEach((migration, index) => {
    const at = nameAfter[index]!;
    current = renameKeys(current, migration.renames.fields[at]);
    const transform = migration.transform?.[at];
    if (transform) current = transform(current);
  });
  // Live rows got new defaults backfilled by their migrations; old versions get them here.
  const migrated = migrateEntryData(config, typeName, current);
  const def = config.types.get(typeName);
  return def ? { ...migrated, ...applyDefaults(def.fields, migrated) } : migrated;
}
