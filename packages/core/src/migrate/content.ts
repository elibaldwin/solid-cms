import { FRAGMENT, FRAGMENT_TYPE, type Block } from "../content/blocks";
import type { FragmentOverrides, FragmentParam } from "../content/fragments";
import { findBlock } from "../content/ops";
import type { BlockMigration, ComponentDef } from "../schema/component";
import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { fieldsOf, itemOf, type AnyField, type FieldMap } from "../schema/fields";
import { REFS, modelOf, type Stage } from "../storage/names";
import { extractRefs } from "../storage/refs";
import { CONTENT_KEY, ensureMeta, readMeta, readRowsAfter, writeMeta, writeRow } from "./runner";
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

type Def = ComponentDef<string, FieldMap>;
const currentDef = (config: Config, type: string): Def | undefined => config.components.get(type) ?? [...config.components.values()].find((candidate) => candidate.renamedFrom?.includes(type));

const PROBE = "cms:which-prop-is-this";
const propsOf = (result: ReturnType<BlockMigration>): Record<string, unknown> =>
  "props" in result && "slots" in result && Object.keys(result).length === 2 ? (result.props as Record<string, unknown>) : (result as Record<string, unknown>);

/**
 * What one prop becomes under a block migration, which is written for whole blocks: its name afterwards, found by
 * sending a marker through as its value, and its value, by sending the value through alone.
 */
function migrateProp(migration: BlockMigration, prop: string, value: unknown): { prop: string; value: unknown } {
  let name = prop;
  try {
    const probed = propsOf(migration({ [prop]: PROBE }, {}));
    name = Object.keys(probed).find((key) => probed[key] === PROBE) ?? prop;
  } catch {
    // A migration that needs its other props says nothing about this one's name.
  }
  try {
    const moved = propsOf(migration({ [prop]: value }, {}));
    return { prop: name, value: name in moved && moved[name] !== undefined ? moved[name] : value };
  } catch {
    return { prop: name, value };
  }
}

/** The name a prop of a stored block has under the current component, and the component: undefined when either is gone. */
function currentProp(config: Config, type: string, version: number | undefined, prop: string, value: unknown = PROBE): { def: Def; prop: string; value: unknown } | undefined {
  const def = currentDef(config, type);
  if (!def) return undefined;
  let at = { prop, value };
  for (let next = (version ?? 1) + 1; next <= (def.version ?? 1); next++) at = migrateProp(def.migrations![next]!, at.prop, at.value);
  return at.prop in def.props ? { def, ...at } : undefined;
}

/** A fragment instance's parameter values, each brought to the current version of the component it is for. */
function migrateOverrides(config: Config, overrides: unknown): unknown {
  if (typeof overrides !== "object" || overrides === null || Array.isArray(overrides)) return overrides;
  const out: FragmentOverrides = {};
  for (const [inner, given] of Object.entries(overrides as FragmentOverrides)) {
    const def = typeof given?.type === "string" ? currentDef(config, given.type) : undefined;
    if (!def) {
      // A removed component's values go with it. An unknown one is left for `cms check` to report.
      if (!(given?.type in config.removedComponents)) out[inner] = given;
      continue;
    }
    const props: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(given.props ?? {})) {
      const now = currentProp(config, given.type, given.v, name, value);
      if (now) props[now.prop] = rewriteValue(config, def.props[now.prop]!, now.value);
    }
    out[inner] = { type: def.name, props, ...((def.version ?? 1) > 1 ? { v: def.version } : {}) };
  }
  return out;
}

/** A fragment's parameters after its blocks were migrated: each follows its prop to the prop's new name, or goes with it. */
function migrateParams(config: Config, params: unknown, before: readonly Block[], after: readonly Block[]): unknown {
  if (!Array.isArray(params)) return params;
  return (params as FragmentParam[]).flatMap((param) => {
    const was = findBlock(before, param.block);
    // A parameter for a block that isn't there was stale already, and stays for the editor to show as such.
    if (!was) return [param];
    const now = findBlock(after, param.block);
    if (!now) return [];
    const followed = was.type === now.type || currentDef(config, was.type)?.name === now.type ? currentProp(config, was.type, was.v, param.prop) : undefined;
    const prop = followed?.prop ?? param.prop;
    return config.components.get(now.type)?.props[prop] ? [{ ...param, prop }] : [];
  });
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
  // What the block is besides its props stays: its variant and anchor.
  if (current.variant !== undefined) next.variant = current.variant;
  if (current.anchor !== undefined) next.anchor = current.anchor;
  if (current.type === FRAGMENT && "overrides" in next.props) next.props.overrides = migrateOverrides(config, next.props.overrides);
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
  if (!def) return data;
  const next = rewriteFields(config, def.fields, data);
  if (typeName === FRAGMENT_TYPE && Array.isArray(data.blocks) && Array.isArray(next.blocks)) next.params = migrateParams(config, next.params, data.blocks as Block[], next.blocks as Block[]);
  return next;
}

/** JSON with every object's keys in order: two values that differ only in how the database ordered them compare equal. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, inner: unknown) =>
    inner && typeof inner === "object" && !Array.isArray(inner) ? Object.fromEntries(Object.entries(inner as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : inner,
  );

/** How many rows the content pass reads at a time: what it holds in memory, whatever the size of the table. */
export const CONTENT_BATCH = 250;

/**
 * Rewrites every stored entry to the current components and tokens, in both stages, and rebuilds each one's rows of
 * the reference index from the rewritten content. Returns how many rows changed. One transaction, read a page of rows
 * at a time (SCALE-4). Content already migrated to the current components and tokens is left alone, unless `force`.
 */
export async function migrateContent(db: Db, config: Config, options: { force?: boolean; batch?: number } = {}): Promise<number> {
  await ensureMeta(db);
  const { components, tokens } = snapshotOf(config);
  if (!options.force && canonical((await readMeta(db, CONTENT_KEY)) ?? null) === canonical({ components, tokens })) return 0;
  const batch = options.batch ?? CONTENT_BATCH;
  return db.transaction(async (tx) => {
    let changed = 0;
    for (const def of config.types.values()) {
      const model = modelOf(def);
      let after: { id: string; stage: Stage } | undefined;
      for (;;) {
        const rows = await readRowsAfter(tx, model, after, batch);
        if (rows.length === 0) break;
        const refs: { source: string; stage: string; site: string; path: string; position: number; target: string }[] = [];
        for (const row of rows) {
          const next = migrateEntryData(config, def.name, row.data);
          if (canonical(next) !== canonical(row.data)) {
            await writeRow(tx, model, row.id, row.stage, next);
            changed++;
          }
          for (const ref of extractRefs(config, def.name, next)) refs.push({ source: row.id, stage: row.stage, ...ref });
        }
        // These rows' references, as the rewritten content has them.
        await tx.query(`delete from ${REFS} where (source_id, stage) in (select * from unnest($1::text[], $2::text[]))`, [rows.map((row) => row.id), rows.map((row) => row.stage)]);
        if (refs.length > 0) {
          await tx.query(
            `insert into ${REFS} (source_id, stage, site, path, position, target_id)
             select source, stage, site, path, position, target
             from jsonb_to_recordset($1::jsonb) as r(source text, stage text, site text, path text, position int, target text)`,
            [JSON.stringify(refs)],
          );
        }
        after = { id: rows.at(-1)!.id, stage: rows.at(-1)!.stage };
      }
    }
    await writeMeta(tx, CONTENT_KEY, { components, tokens });
    return changed;
  });
}
