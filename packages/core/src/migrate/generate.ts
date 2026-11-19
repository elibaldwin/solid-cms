import type { CmsConfig } from "../schema/config";
import { planMigration, type MigrationPlan } from "./plan";
import { emptySnapshot, type Snapshot } from "./snapshot";
import type { Migration } from "./runner";

export { DestructiveChangeError, planMigration, type MigrationPlan } from "./plan";

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "migration";

/** The id of the next migration: a zero-padded sequence number and a name. Ids sort in the order they apply. */
export function nextMigrationId(existing: readonly string[], name: string): string {
  const last = existing.map((id) => Number.parseInt(id, 10)).filter(Number.isFinite).reduce((a, b) => Math.max(a, b), 0);
  return `${String(last + 1).padStart(4, "0")}_${slug(name)}`;
}

const indent = (text: string, by: string) => text.replace(/\n/g, `\n${by}`);

/** The source of a migration file. Types that need a data transform get a stub that fails until it is written. */
export function renderMigration(id: string, plan: MigrationPlan): string {
  const stubs = Object.entries(plan.needsTransform).map(
    ([type, reasons]) =>
      `    // ${reasons.join("; ")}\n    ${JSON.stringify(type)}: (data) => {\n      throw new Error(${JSON.stringify(`Write the data transform for "${type}" in ${id}.ts`)});\n      return data;\n    },`,
  );
  return [
    `import { defineMigration } from "@cms/core/migrate";`,
    ``,
    ...(plan.destructive.length > 0 ? [`// This migration loses data: ${plan.destructive.join("; ")}.`] : []),
    `export default defineMigration({`,
    `  id: ${JSON.stringify(id)},`,
    `  sql: ${indent(JSON.stringify(plan.sql, null, 2), "  ")},`,
    `  renames: ${JSON.stringify(plan.renames)},`,
    `  needsTransform: ${JSON.stringify(plan.needsTransform)},`,
    ...(stubs.length > 0 ? [`  // Each function maps an entry's stored data from before this migration to after it.`, `  transform: {`, ...stubs, `  },`] : []),
    `  snapshot: ${JSON.stringify(plan.snapshot)},`,
    `});`,
    ``,
  ].join("\n");
}

/** The source of `migrations/index.ts`, which lists every migration in order. */
export function renderIndex(ids: readonly string[]): string {
  const sorted = [...ids].sort();
  return [
    ...sorted.map((id, index) => `import m${index} from "./${id}";`),
    ``,
    `export default [${sorted.map((_id, index) => `m${index}`).join(", ")}];`,
    ``,
  ].join("\n");
}

/** Plans the next migration against the latest existing one. Returns undefined when nothing changed. */
export async function generateMigration(
  config: Pick<CmsConfig, "types" | "components" | "tokens">,
  existing: readonly Migration[],
  options: { name: string; allowDestructive?: boolean },
): Promise<{ id: string; plan: MigrationPlan; source: string } | undefined> {
  const previous: Snapshot = existing.at(-1)?.snapshot ?? emptySnapshot();
  const plan = await planMigration(config, previous, options);
  if (!plan.changed) return undefined;
  const id = nextMigrationId(existing.map((migration) => migration.id), options.name);
  return { id, plan, source: renderMigration(id, plan) };
}
