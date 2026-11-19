import type { Block } from "../content/blocks";
import type { ComponentDef, SlotMap } from "./component";
import { f, fieldsOf, isRef, itemOf, type AnyField, type BlocksField, type Field, type FieldMap, type LooseSelect } from "./fields";
import { assetType, type TypeDef } from "./types";

type PageSystemFields = { path: Field<"text", string, { required: true }>; blocks: BlocksField<{}> };

export interface PageTypeDef<Name extends string = string, Fields extends FieldMap = FieldMap> extends TypeDef<Name, Fields & PageSystemFields> {
  /** Route pattern, e.g. "/*path" or "/blog/:slug". */
  readonly route: string;
}

/** A content type with a route and a block tree. `allow` lists the components permitted at the top level. */
export function page<const Name extends string, Fields extends FieldMap = {}>(
  name: Name,
  def: { route: string; fields?: Fields; allow: readonly (ComponentDef | string)[]; renamedFrom?: string },
): PageTypeDef<Name, Fields> {
  const allow = def.allow.map((entry) => (typeof entry === "string" ? entry : entry.name));
  const fields = { ...(def.fields ?? ({} as Fields)), path: f.text({ required: true }), blocks: f.blocks({ allow }) };
  return { name, route: def.route, singleton: false, renamedFrom: def.renamedFrom, fields: fields as unknown as Fields & PageSystemFields };
}

export interface CmsConfigInput<Impl> {
  types?: readonly TypeDef[];
  pages?: readonly PageTypeDef[];
  components?: readonly ComponentDef<string, FieldMap, SlotMap, Impl>[];
  /** The deepest chain of references a projection may follow. */
  maxDepth?: number;
  /** What `cms migrate` does with stored blocks of a component that no longer exists: drop them, or map them to another block. */
  removedComponents?: Readonly<Record<string, "remove" | ((block: Block) => Block)>>;
  /** Design tokens, as nested groups whose leaves have a `$value`. */
  tokens?: TokenGroup;
  /** Old token name to current token name. Stored references are rewritten by `cms migrate`. */
  tokenAliases?: Readonly<Record<string, string>>;
}

export interface TokenGroup {
  [name: string]: TokenGroup | { $value: string | number };
}

/** Flattens token groups to dotted names: `{ color: { brand: { $value } } }` becomes `color.brand`. */
export function flattenTokens(group: TokenGroup, prefix = ""): Record<string, string | number> {
  const flat: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(group)) {
    if ("$value" in value) flat[prefix + name] = value.$value as string | number;
    else Object.assign(flat, flattenTokens(value as TokenGroup, `${prefix}${name}.`));
  }
  return flat;
}

export interface CmsConfig<Impl = unknown> {
  /** Every content type, page types and the built-in asset type included. */
  readonly types: ReadonlyMap<string, TypeDef>;
  readonly pages: ReadonlyMap<string, PageTypeDef>;
  readonly components: ReadonlyMap<string, ComponentDef<string, FieldMap, SlotMap, Impl>>;
  readonly maxDepth: number;
  readonly removedComponents: Readonly<Record<string, "remove" | ((block: Block) => Block)>>;
  /** Token values by dotted name. */
  readonly tokens: Readonly<Record<string, string | number>>;
  readonly tokenAliases: Readonly<Record<string, string>>;
}

export class ConfigError extends Error {}

/** A place in the schema that holds a reference: a field of a type or a prop of a component, possibly nested. */
export interface RefSite {
  /** Stable id: "product.category" or "@ProductCard.product". Array positions are not part of it. */
  id: string;
  field: AnyField & { target: string; select: LooseSelect };
  many: boolean;
}

/** Yields every reference in a field map, with the dotted path that leads to it. */
export function* refFields(fields: FieldMap, prefix = ""): Generator<{ path: string; field: RefSite["field"]; many: boolean }> {
  for (const [name, field] of Object.entries(fields)) {
    const path = prefix + name;
    if (isRef(field)) yield { path, field, many: field.kind === "refs" };
    const nested = fieldsOf(field) ?? fieldsOf(itemOf(field) ?? field);
    if (nested) yield* refFields(nested, `${path}.`);
    const item = itemOf(field);
    if (item && isRef(item)) yield { path, field: item, many: item.kind === "refs" };
  }
}

export const typeSiteId = (typeName: string, path: string) => `${typeName}.${path}`;
export const componentSiteId = (componentName: string, path: string) => `@${componentName}.${path}`;

export function refSites(config: Pick<CmsConfig, "types" | "components">): RefSite[] {
  const sites: RefSite[] = [];
  for (const def of config.types.values()) {
    for (const { path, field, many } of refFields(def.fields)) sites.push({ id: typeSiteId(def.name, path), field, many });
  }
  for (const def of config.components.values()) {
    for (const { path, field, many } of refFields(def.props)) sites.push({ id: componentSiteId(def.name, path), field, many });
  }
  return sites;
}

/** A projection with every `true` on a reference expanded to that reference's own projection. */
export interface Projection {
  type: string;
  /** Plain fields to read. */
  fields: string[];
  refs: { name: string; many: boolean; projection: Projection }[];
}

export function expandProjection(
  config: Pick<CmsConfig, "types" | "maxDepth">,
  target: string,
  select: LooseSelect,
  where: string,
  trail: readonly string[] = [],
): Projection {
  const def = config.types.get(target);
  if (!def) throw new ConfigError(`${where} targets unknown type "${target}".`);
  if (trail.length >= config.maxDepth) {
    throw new ConfigError(`${where} follows references deeper than maxDepth (${config.maxDepth}).`);
  }
  const projection: Projection = { type: target, fields: [], refs: [] };
  for (const [name, selected] of Object.entries(select)) {
    const field = def.fields[name];
    if (!field) throw new ConfigError(`${where} selects unknown field "${target}.${name}".`);
    if (!isRef(field)) {
      if (selected !== true) throw new ConfigError(`${where} selects into "${target}.${name}", which is not a reference.`);
      projection.fields.push(name);
      continue;
    }
    const step = `${target}.${name}`;
    if (selected === true && trail.includes(step)) {
      throw new ConfigError(`${where} has a cyclic projection: ${[...trail, step].join(" -> ")}.`);
    }
    const nested = selected === true ? field.select : selected;
    projection.refs.push({
      name,
      many: field.kind === "refs",
      projection: expandProjection(config, field.target, nested, where, [...trail, step]),
    });
  }
  return projection;
}

export function defineConfig<Impl>(input: CmsConfigInput<Impl>): CmsConfig<Impl> {
  const components = new Map<string, ComponentDef<string, FieldMap, SlotMap, Impl>>();
  for (const def of input.components ?? []) {
    if (components.has(def.name)) throw new ConfigError(`Component "${def.name}" is registered twice.`);
    components.set(def.name, def);
  }
  const known = (name: string, where: string) => {
    if (!components.has(name)) throw new ConfigError(`${where} allows unknown component "${name}".`);
  };
  for (const def of components.values()) {
    for (const [slot, slotDef] of Object.entries(def.slots)) {
      for (const name of slotDef.allow ?? []) known(name, `Slot "${def.name}.${slot}"`);
    }
    for (let version = 2; version <= (def.version ?? 1); version++) {
      if (!def.migrations?.[version]) throw new ConfigError(`Component "${def.name}" is at version ${def.version} but has no migration to version ${version}.`);
    }
  }

  const types = new Map<string, TypeDef>([[assetType.name, assetType]]);
  const pages = new Map<string, PageTypeDef>();
  for (const def of [...(input.types ?? []), ...(input.pages ?? [])]) {
    if (types.has(def.name)) throw new ConfigError(`Type "${def.name}" is declared twice.`);
    types.set(def.name, def);
  }
  for (const def of input.pages ?? []) {
    for (const name of def.fields.blocks.allow ?? []) known(name, `Page type "${def.name}"`);
    pages.set(def.name, def);
  }

  const tokens = flattenTokens(input.tokens ?? {});
  for (const [from, to] of Object.entries(input.tokenAliases ?? {})) {
    if (!(to in tokens)) throw new ConfigError(`Token alias "${from}" points at unknown token "${to}".`);
  }
  const config: CmsConfig<Impl> = {
    types,
    pages,
    components,
    maxDepth: input.maxDepth ?? 8,
    removedComponents: input.removedComponents ?? {},
    tokens,
    tokenAliases: input.tokenAliases ?? {},
  };
  for (const site of refSites(config)) expandProjection(config, site.field.target, site.field.select, `Reference "${site.id}"`);
  return config;
}
