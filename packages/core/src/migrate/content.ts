import type { Block } from "../content/blocks";
import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { fieldsOf, itemOf, type AnyField, type FieldMap } from "../schema/fields";
import { REFS, modelOf } from "../storage/names";
import { extractRefs } from "../storage/refs";
import { CONTENT_KEY, ensureMeta, readRows, writeMeta, writeRow } from "./runner";
import { snapshotOf } from "./snapshot";

type Config = Pick<CmsConfig, "types" | "components" | "removedComponents" | "tokenAliases" | "tokens">;

function rewriteValue(config: Config, field: AnyField, value: unknown): unknown {
  if (value === undefined || value === null) return value;
  if (field.kind === "token") {
    const name = (value as { token: string }).token;
    return name in config.tokenAliases ? { token: config.tokenAliases[name] } : value;
  }
  if (field.kind === "blocks" && Array.isArray(value)) return migrateBlocks(config, value as Block[]);
  const item = itemOf(field);
  if (item && Array.isArray(value)) return value.map((entry) => rewriteValue(config, item, entry));
  const nested = fieldsOf(field);
  if (nested && typeof value === "object") return rewriteFields(config, nested, value as Record<string, unknown>);
  return value;
}

function rewriteFields(config: Config, fields: FieldMap, data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...data };
  for (const [name, field] of Object.entries(fields)) if (name in out) out[name] = rewriteValue(config, field, out[name]);
  return out;
}

function migrateBlock(config: Config, block: Block): Block[] {
  let current = block;
  let def = config.components.get(current.type);
  if (!def) {
    const renamed = [...config.components.values()].find((candidate) => candidate.renamedFrom?.includes(current.type));
    const removal = config.removedComponents[current.type];
    if (renamed) {
      current = { ...current, type: renamed.name };
      def = renamed;
    } else if (removal === "remove") return [];
    else if (removal) return migrateBlock(config, removal(current));
    // Unknown and undeclared: left as it is, for `cms check` to report.
    else return [current];
  }

  let props = current.props;
  let slots = current.slots ?? {};
  const target = def.version ?? 1;
  for (let version = (current.v ?? 1) + 1; version <= target; version++) {
    const result = def.migrations![version]!(props, slots);
    if ("props" in result && "slots" in result && Object.keys(result).length === 2) {
      props = result.props as Record<string, unknown>;
      slots = result.slots as Record<string, Block[]>;
    } else props = result as Record<string, unknown>;
  }

  const next: Block = { id: current.id, type: current.type, props: rewriteFields(config, def.props, props) };
  if (current.styles) {
    next.styles = Object.fromEntries(
      Object.entries(current.styles).map(([condition, map]) => [
        condition,
        Object.fromEntries(
          Object.entries(map).map(([property, value]) => [
            property,
            "token" in value && value.token in config.tokenAliases ? { token: config.tokenAliases[value.token]! } : value,
          ]),
        ),
      ]),
    );
  }
  const children = Object.entries(slots).map(([name, list]) => [name, migrateBlocks(config, list)] as const);
  if (children.length > 0) next.slots = Object.fromEntries(children);
  if (target > 1) next.v = target;
  return [next];
}

/** Brings a stored block tree up to the current components: renames, removals, version upgrades and token aliases. */
export function migrateBlocks(config: Config, blocks: readonly Block[]): Block[] {
  return blocks.flatMap((block) => migrateBlock(config, block));
}

/** The same for a whole entry: every block tree and token value in its fields. */
export function migrateEntryData(config: Config, typeName: string, data: Record<string, unknown>): Record<string, unknown> {
  const def = config.types.get(typeName);
  return def ? rewriteFields(config, def.fields, data) : data;
}

/**
 * Rewrites every stored entry to the current components and tokens, in both stages,
 * then rebuilds the reference index from the rewritten content. Returns how many rows changed.
 */
export async function migrateContent(db: Db, config: Config): Promise<number> {
  await ensureMeta(db);
  return db.transaction(async (tx) => {
    let changed = 0;
    const refs: { source: string; stage: string; site: string; path: string; position: number; target: string }[] = [];
    for (const def of config.types.values()) {
      const model = modelOf(def);
      for (const row of await readRows(tx, model)) {
        const next = migrateEntryData(config, def.name, row.data);
        if (JSON.stringify(next) !== JSON.stringify(row.data)) {
          await writeRow(tx, model, row.id, row.stage, next);
          changed++;
        }
        for (const ref of extractRefs(config, def.name, next)) refs.push({ source: row.id, stage: row.stage, ...ref });
      }
    }
    await tx.query(`delete from ${REFS}`);
    if (refs.length > 0) {
      await tx.query(
        `insert into ${REFS} (source_id, stage, site, path, position, target_id)
         select source, stage, site, path, position, target
         from jsonb_to_recordset($1::jsonb) as r(source text, stage text, site text, path text, position int, target text)`,
        [JSON.stringify(refs)],
      );
    }
    const { components, tokens } = snapshotOf(config);
    await writeMeta(tx, CONTENT_KEY, { components, tokens });
    return changed;
  });
}
