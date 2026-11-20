import { FRAGMENT, FRAGMENT_TYPE, type Block } from "../content/blocks";
import { ELEMENT_CHOICES, type ComponentDef, type SlotMap } from "./component";
import { ASSET_TYPE, assetSelect, f, fieldsOf, isCountSelect, isQuery, isRef, itemOf, type AnyField, type BlocksField, type Field, type FieldMap, type LooseSelect, type RefShape } from "./fields";
import { checkQueries } from "../fetch/queries";
import { HIDDEN_PROPERTY, resolveStyleRules, type ResolvedStyleRules, type StyleRules } from "../style/sections";
import { validateStyles } from "../style/styles";
import type { ColorRules } from "../style/color";
import { assetType, type TypeDef } from "./types";
import { SYSTEM_COLUMNS, columnName, tableName } from "../storage/names";

type PageSystemFields = { path: Field<"text", string, { required: true }>; blocks: BlocksField<{}> };

export interface PageTypeDef<Name extends string = string, Fields extends FieldMap = FieldMap> extends TypeDef<Name, Fields & PageSystemFields> {
  /** Route pattern, e.g. "/*path" or "/blog/:slug". */
  readonly route: string;
  /** Starting points for a new page of this type, besides a blank one. */
  readonly templates: readonly PageTemplate[];
  /** Queries run once per page of this type, read by blocks' `f.pageQuery` props (NEEDS-2). */
  readonly queries?: Readonly<Record<string, AnyField>>;
}

/** A block of a page template: a block without an id. Each page made from the template gets ids of its own. */
export interface TemplateBlock {
  type: string;
  props?: Record<string, unknown>;
  slots?: Record<string, TemplateBlock[]>;
}

/** A starting point for a new page of a type, declared in code beside the type. */
export interface PageTemplate {
  name: string;
  label?: string;
  description?: string;
  blocks: readonly TemplateBlock[];
}

/** Whether a path fits a page type's route: "/blog/:slug" takes one segment, "/*path" takes anything. */
export function routeMatches(route: string, path: string): boolean {
  const pattern = route
    .split("/")
    .map((segment) => (segment.startsWith(":") ? "[^/]+" : segment.startsWith("*") ? ".*" : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("/");
  return new RegExp(`^${pattern}$`).test(path);
}

/** A content type with a route and a block tree. `allow` lists the components permitted at the top level. */
export function page<const Name extends string, Fields extends FieldMap = {}>(
  name: Name,
  def: {
    route: string;
    fields?: Fields;
    allow: readonly (ComponentDef | string)[];
    renamedFrom?: string;
    label?: string;
    templates?: readonly PageTemplate[];
    /** Queries the page type runs once per page, which its blocks' `f.pageQuery` props read (NEEDS-2). */
    queries?: Readonly<Record<string, AnyField>>;
  },
): PageTypeDef<Name, Fields> {
  const allow = def.allow.map((entry) => (typeof entry === "string" ? entry : entry.name));
  const fields = { ...(def.fields ?? ({} as Fields)), path: f.text({ required: true }), blocks: f.blocks({ allow }) };
  return {
    name,
    route: def.route,
    templates: def.templates ?? [],
    singleton: false,
    renamedFrom: def.renamedFrom,
    ...(def.label ? { label: def.label } : {}),
    ...(def.queries ? { queries: def.queries } : {}),
    fields: fields as unknown as Fields & PageSystemFields,
  };
}

/** Whoever is acting: a signed-in editor, or null for an anonymous visitor. */
export interface CmsUser {
  id: string;
  role?: string;
}

export interface HookContext {
  type: string;
  /** Absent while an entry is being created. */
  id?: string;
  data: Record<string, unknown>;
  user: CmsUser | null;
}

type MaybePromise<T> = T | Promise<T>;

/** Code that runs around writes to a content type. The "before" hooks may return replacement data. */
export interface TypeHooks {
  beforeValidate?(context: HookContext): MaybePromise<Record<string, unknown> | void>;
  beforeSave?(context: HookContext): MaybePromise<Record<string, unknown> | void>;
  afterSave?(context: HookContext & { id: string }): MaybePromise<void>;
  afterPublish?(context: { type: string; id: string; user: CmsUser | null }): MaybePromise<void>;
  afterUnpublish?(context: { type: string; id: string; user: CmsUser | null }): MaybePromise<void>;
}

export interface AccessContext {
  user: CmsUser | null;
  type: string;
  id?: string;
  /** The entry's stored data, when the decision is about one existing entry. */
  data?: Record<string, unknown>;
}
export type AccessRule = (context: AccessContext) => MaybePromise<boolean>;
/** Who may do what to a content type. A missing rule allows the action. Deleting needs `update`. */
export interface AccessRules {
  read?: AccessRule;
  create?: AccessRule;
  update?: AccessRule;
  publish?: AccessRule;
}

/**
 * A plugin is an ordinary object in the config. It can add content types and components, add fields to
 * existing types, hook into writes, restrict access, and extend the editor.
 */
export interface CmsPlugin<Impl = unknown, EditorExtensions = unknown> {
  name: string;
  types?: readonly TypeDef[];
  components?: readonly ComponentDef<string, FieldMap, SlotMap, Impl>[];
  /** Fields to add to a content type. Called once for every type in the config. */
  extendType?(def: TypeDef, context: { page: boolean }): FieldMap | undefined;
  /** Hooks by content type name. "*" applies to every type. */
  hooks?: Readonly<Record<string, TypeHooks>>;
  /** Access rules by content type name. "*" applies to every type. */
  access?: Readonly<Record<string, AccessRules>>;
  /** Editor inputs, panels and actions. Their shape belongs to the editor package; keep the components behind lazy imports. */
  editor?: EditorExtensions;
}

export interface CmsConfigInput<Impl> {
  types?: readonly TypeDef[];
  pages?: readonly PageTypeDef[];
  components?: readonly ComponentDef<string, FieldMap, SlotMap, Impl>[];
  plugins?: readonly (CmsPlugin<Impl> | (() => CmsPlugin<Impl>))[];
  hooks?: Readonly<Record<string, TypeHooks>>;
  access?: Readonly<Record<string, AccessRules>>;
  /** The deepest chain of references a projection may follow. */
  maxDepth?: number;
  /** What `cms migrate` does with stored blocks of a component that no longer exists: drop them, or map them to another block. */
  removedComponents?: Readonly<Record<string, "remove" | ((block: Block) => Block)>>;
  /** Design tokens, as nested groups whose leaves have a `$value`. */
  tokens?: TokenGroup;
  /** Old token name to current token name. Stored references are rewritten by `cms migrate`. */
  tokenAliases?: Readonly<Record<string, string>>;
  /** How the editor looks and behaves in this host. */
  editor?: EditorSettings;
  /**
   * What may be styled, by who is editing, the page type and the component. Return nothing for no limits.
   * For example: `({ user }) => (user?.role === "admin" ? undefined : { raw: false })` keeps editors to design tokens.
   */
  styleRules?: (context: { user: CmsUser | null; type: string; component: string }) => StyleRules | undefined;
  /** How pasted and imported text colors are judged: what is residue, and how close counts as a token (RT-3). */
  richText?: ColorRules & {
    /** Semantic highlight themes (an import's `data-highlight-theme`), each drawn with a token (RT-5). */
    highlightThemes?: Readonly<Record<string, string>>;
  };
  /** The hosts an image may come from by address (MEDIA-3): "cdn.example.org", or "*.example.org" for its subdomains. Any host when left out. */
  remoteHosts?: readonly string[];
}

type PerScheme<T> = T | { light: T; dark: T };

/** The host's branding for the editor. It changes the editor's own look only, never the site. */
export interface EditorThemeSettings {
  /** Shown in the editor's corner and on the sign-in screen. */
  productName?: string;
  /** A URL, or SVG markup, for a small square mark beside the product name. */
  logo?: string;
  /** The accent color, as hex. Give two when the dark theme needs a lighter one. */
  accent?: PerScheme<string>;
  /** The color of text on the accent. Chosen for contrast when left out. */
  accentContrast?: PerScheme<string>;
  /** Any other editor design token, by its custom property name: `{ "--cms-radius-md": "2px" }`. */
  tokens?: PerScheme<Readonly<Record<`--cms-${string}`, string>>>;
}

/** A preview size offered in the editor's viewport menu. Without a height the preview is as tall as the canvas. */
export interface ViewportPreset {
  name: string;
  width: number;
  height?: number;
}

export interface EditorSettings {
  theme?: EditorThemeSettings;
  /** Preview sizes of the host's own, listed after Desktop, Tablet and Mobile. */
  viewports?: readonly ViewportPreset[];
  /** Set to false to offer only the host's own preview sizes. */
  defaultViewports?: boolean;
  /**
   * An attribute the site also honors for its color scheme, e.g. `{ attribute: "data-theme" }` for a site with a
   * theme switch of its own. Per-scheme tokens then switch on it as well as on `prefers-color-scheme`,
   * and the editor's preview sets it to "light" or "dark".
   */
  colorScheme?: { attribute: string };
}

/** A token's value: one for both color schemes, or one for each. */
export type TokenValue = string | number | { light: string | number; dark: string | number };

export interface TokenGroup {
  [name: string]: TokenGroup | { $value: TokenValue };
}

const perScheme = (value: unknown): value is { light: string | number; dark: string | number } =>
  typeof value === "object" && value !== null && "light" in value && "dark" in value;

/**
 * Flattens token groups to dotted names: `{ color: { brand: { $value } } }` becomes `color.brand`.
 * A token with a value per color scheme is given by its light one, the default.
 */
export function flattenTokens(group: TokenGroup, prefix = ""): Record<string, string | number> {
  const flat: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(group)) {
    if ("$value" in value) flat[prefix + name] = perScheme(value.$value) ? value.$value.light : (value.$value as string | number);
    else Object.assign(flat, flattenTokens(value as TokenGroup, `${prefix}${name}.`));
  }
  return flat;
}

/** The dark values of the tokens that have one, by dotted name. */
export function flattenDarkTokens(group: TokenGroup, prefix = ""): Record<string, string | number> {
  const flat: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(group)) {
    if (!("$value" in value)) Object.assign(flat, flattenDarkTokens(value as TokenGroup, `${prefix}${name}.`));
    else if (perScheme(value.$value)) flat[prefix + name] = value.$value.dark;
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
  /** Token values by dotted name. For a token with a value per color scheme, this is the light one. */
  readonly tokens: Readonly<Record<string, string | number>>;
  /** The dark values of the tokens that have one. */
  readonly darkTokens: Readonly<Record<string, string | number>>;
  readonly tokenAliases: Readonly<Record<string, string>>;
  readonly plugins: readonly CmsPlugin<Impl>[];
  readonly editor: EditorSettings;
  readonly richText: ColorRules & { highlightThemes?: Readonly<Record<string, string>> };
  readonly remoteHosts?: readonly string[];
  /** What a user may style on a component of a page type: the component's own sections, narrowed by the host's rule. */
  stylesFor(context: { user: CmsUser | null; type: string; component: string }): ResolvedStyleRules;
  /** The hooks that apply to a type, in order: the config's own, then each plugin's. */
  hooksFor(type: string): TypeHooks[];
  /** The access rules that apply to a type. Every one of them has to allow an action. */
  accessFor(type: string): AccessRules[];
}

export class ConfigError extends Error {}

/** A place in the schema that holds a reference: a field of a type or a prop of a component, possibly nested. */
export interface RefSite {
  /** Stable id: "product.category" or "@ProductCard.product". Array positions are not part of it. */
  id: string;
  field: AnyField & RefShape;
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
  /** References to follow. `variants` has one projection per type the reference may point at. */
  refs: { name: string; many: boolean; variants: Projection[] }[];
  /** The rich text fields among `fields`, with what it takes to resolve the references inside them. */
  rich: RichProjection[];
  /** Counts of the entry's references from blocks of some components (NEEDS-2), by the name they are read as. */
  counts?: { name: string; components: readonly string[]; type?: string }[];
}

/**
 * A field of a projected entry with references inside its value, and what those may point at. Rich text holds links,
 * images and embedded blocks; a link field holds a page; a list or an object may hold any of these, or references.
 */
export interface RichProjection {
  /** The type the field is on, which is what reads the value back. */
  type: string;
  field: string;
  asset: Projection;
  /** Page types, for links. */
  pages: string[];
  /** The reference props of the components the field may embed. */
  sites: { id: string; variants: Projection[] }[];
}

type ProjectionConfig = Pick<CmsConfig, "types" | "maxDepth"> & Partial<Pick<CmsConfig, "components" | "pages">>;

/** The projections of a reference site: one per target type. */
export function siteProjections(config: ProjectionConfig, site: RefSite): Projection[] {
  return site.field.targets.map((target) => expandProjection(config, target, site.field.selects[target] ?? {}, `Reference "${site.id}"`));
}

/**
 * `plain` is for projections inside a rich text field's own references: their rich text comes back as stored,
 * with nothing inside it resolved, which is what keeps a statement finite.
 */
export function expandProjection(
  config: ProjectionConfig,
  target: string,
  select: LooseSelect,
  where: string,
  trail: readonly string[] = [],
  plain = false,
): Projection {
  const def = config.types.get(target);
  if (!def) throw new ConfigError(`${where} targets unknown type "${target}".`);
  if (trail.length >= config.maxDepth) {
    throw new ConfigError(`${where} follows references deeper than maxDepth (${config.maxDepth}).`);
  }
  const projection: Projection = { type: target, fields: [], refs: [], rich: [] };
  for (const [name, selected] of Object.entries(select)) {
    if (isCountSelect(selected)) {
      for (const component of selected.$count.components) if (config.components && !config.components.has(component)) throw new ConfigError(`${where} counts references from "${component}", which is not a component.`);
      if (selected.$count.type && !config.types.has(selected.$count.type)) throw new ConfigError(`${where} counts references to unknown type "${selected.$count.type}".`);
      (projection.counts ??= []).push({ name, components: selected.$count.components, ...(selected.$count.type ? { type: selected.$count.type } : {}) });
      continue;
    }
    const field = def.fields[name];
    if (!field) throw new ConfigError(`${where} selects unknown field "${target}.${name}".`);
    if (!isRef(field)) {
      if (selected !== true) throw new ConfigError(`${where} selects into "${target}.${name}", which is not a reference.`);
      projection.fields.push(name);
      if (!plain && holdsReferences(field)) projection.rich.push(richProjection(config, target, name, field, where));
      continue;
    }
    const step = `${target}.${name}`;
    if (selected === true && trail.includes(step)) {
      throw new ConfigError(`${where} has a cyclic projection: ${[...trail, step].join(" -> ")}.`);
    }
    if (selected !== true && field.targets.length > 1) {
      throw new ConfigError(`${where} selects into "${step}", which has several target types. Select it with true to use its own projections.`);
    }
    projection.refs.push({
      name,
      many: field.kind === "refs",
      variants: field.targets.map((next) => expandProjection(config, next, selected === true ? (field.selects[next] ?? {}) : selected, where, [...trail, step], plain)),
    });
  }
  return projection;
}

/** Yields every rich text field in a field map, nested ones included. */
function* richFields(fields: FieldMap, prefix = ""): Generator<{ path: string; embeds: readonly string[] }> {
  for (const [name, field] of Object.entries(fields)) {
    const inner = itemOf(field) ?? field;
    if (inner.kind === "richText") yield { path: prefix + name, embeds: (inner as AnyField & { embeds?: readonly string[] }).embeds ?? [] };
    const nested = fieldsOf(inner);
    if (nested) yield* richFields(nested, `${prefix}${name}.`);
  }
}

/** What may sit inside text is narrower than what may sit on a page: a static component with props and nothing else. */
function checkEmbeds(config: Pick<CmsConfig, "types" | "components">): void {
  const check = (owner: string, fields: FieldMap) => {
    for (const { path, embeds } of richFields(fields)) {
      for (const embed of embeds) {
        const where = `"${owner}.${path}" embeds "${embed}"`;
        const def = config.components.get(embed) as ComponentDef<string, FieldMap, SlotMap, unknown> | undefined;
        if (!def) throw new ConfigError(`${where}, which is not a registered component.`);
        if (embed === FRAGMENT) throw new ConfigError(`${where}. A fragment is placed among blocks, not inside text.`);
        if (def.mode !== "static") throw new ConfigError(`${where}, which is interactive. Only static components can be embedded in text.`);
        if (Object.keys(def.slots).length > 0) throw new ConfigError(`${where}, which has slots. A component embedded in text has props only.`);
        if (Object.values(def.props).some(isQuery)) throw new ConfigError(`${where}, which has a query prop. Queries run for blocks on a page, not inside text.`);
      }
    }
  };
  for (const def of config.types.values()) check(def.name, def.fields);
  for (const def of config.components.values()) check(`@${def.name}`, def.props);
}

/** Whether a field's value can have references inside it that a plain column read would leave unresolved. */
function holdsReferences(field: AnyField): boolean {
  if (field.kind === "richText" || field.kind === "link") return true;
  const inner = itemOf(field);
  if (inner) return isRef(inner) || holdsReferences(inner);
  return Object.values(fieldsOf(field) ?? {}).some((nested) => isRef(nested) || holdsReferences(nested));
}

function richProjection(config: ProjectionConfig, type: string, name: string, field: AnyField, where: string): RichProjection {
  const plain = (targets: readonly string[], selects: Readonly<Record<string, LooseSelect>>) => targets.map((next) => expandProjection(config, next, selects[next] ?? {}, where, [], true));
  const sites: RichProjection["sites"] = [];
  // References nested in the value: in a list, or in the objects of one.
  for (const site of refFields({ [name]: field })) sites.push({ id: typeSiteId(type, site.path), variants: plain(site.field.targets, site.field.selects) });
  // And those of the components that rich text anywhere in it may embed.
  for (const { embeds } of richFields({ [name]: field })) {
    for (const embed of embeds) {
      const def = config.components?.get(embed);
      for (const site of def ? refFields(def.props) : []) sites.push({ id: componentSiteId(embed, site.path), variants: plain(site.field.targets, site.field.selects) });
    }
  }
  return { type, field: name, asset: expandProjection(config, ASSET_TYPE, assetSelect, where, [], true), pages: [...(config.pages?.keys() ?? [])], sites };
}

/** A component that declares its element choices receives the chosen one as an ordinary prop, `element`. */
function withElement<Def extends ComponentDef>(def: Def): Def {
  if (!def.elements) return def;
  const choices = def.elements;
  if (choices.length === 0) throw new ConfigError(`Component "${def.name}" declares an empty list of elements.`);
  for (const name of choices) {
    if (!(ELEMENT_CHOICES as readonly string[]).includes(name)) throw new ConfigError(`Component "${def.name}" offers element "${name}". Choose from: ${ELEMENT_CHOICES.join(", ")}.`);
  }
  if ("element" in def.props) throw new ConfigError(`Component "${def.name}" declares elements and a prop called "element", which is where it receives the chosen one.`);
  const element = f.select(choices, { default: choices[0], label: "Element", group: "HTML", help: "What kind of region this is, for assistive technology and search engines." });
  return { ...def, props: { ...def.props, element } };
}

/** Postgres keeps the first 63 bytes of a name: two longer names that start alike are one. */
function identifier(name: string): string {
  let bytes = 0;
  let kept = "";
  for (const char of name) {
    bytes += new TextEncoder().encode(char).length;
    if (bytes > 63) break;
    kept += char;
  }
  return kept;
}
const SYSTEM_COLUMN_ROLES: Record<(typeof SYSTEM_COLUMNS)[number], string> = { entry_id: "the entry's id", stage: "draft or published", cms_search: "the full-text search column" };
/** Keys queries read as operators, not fields (`find`'s and query props'). "id" is the entry's own id there. */
const QUERY_KEYS = new Set(["id", "and", "or", "not", "eq", "ne", "gt", "gte", "lt", "lte", "in", "contains", "has", "hasAny", "hasAll"]);

/**
 * Refuses names that would collide once mapped to SQL (SAFE-9): two types in one table, two fields in one column, a
 * field in a system column, or a field a query couldn't tell from an operator or a path. Each message names both.
 */
function checkSqlNames(types: ReadonlyMap<string, TypeDef>): void {
  const tables = new Map<string, string>();
  for (const def of types.values()) {
    const table = identifier(tableName(def.name));
    const other = tables.get(table);
    if (other !== undefined) throw new ConfigError(`Types "${other}" and "${def.name}" would both be stored in table "${table}". Rename one of them.`);
    tables.set(table, def.name);
    const columns = new Map<string, string>();
    for (const field of Object.keys(def.fields)) {
      const where = `Field "${field}" of type "${def.name}"`;
      const column = identifier(columnName(field));
      const system = SYSTEM_COLUMNS.find((name) => name === column);
      if (system) throw new ConfigError(`${where} would be stored in column "${column}", which is the CMS's own (${SYSTEM_COLUMN_ROLES[system]}). Rename the field.`);
      const same = columns.get(column);
      if (same !== undefined) throw new ConfigError(`Fields "${same}" and "${field}" of type "${def.name}" would both be stored in column "${column}". Rename one of them.`);
      columns.set(column, field);
      if (field.includes(".")) throw new ConfigError(`${where} has a ".", which queries read as a path through a reference. Rename the field.`);
      if (QUERY_KEYS.has(field) || field.startsWith("$")) throw new ConfigError(`${where} ${field.startsWith("$") ? 'starts with "$", as query keys like "$or" do' : `is named like the query key "${field}"`}, so a query couldn't tell them apart. Rename the field.`);
    }
  }
}

const VARIANT_NAME = /^[a-z][a-z0-9-]*$/;

function checkVariants(def: ComponentDef, tokens: Readonly<Record<string, string | number>>): void {
  for (const [name, variant] of Object.entries(def.variants ?? {})) {
    const where = `Variant "${name}" of component "${def.name}"`;
    if (!VARIANT_NAME.test(name)) throw new ConfigError(`${where} needs a name in lowercase letters, digits and dashes.`);
    const issues = validateStyles({ tokens }, variant.styles, "styles");
    if (issues.length > 0) throw new ConfigError(`${where}: ${issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}.`);
    if (Object.values(variant.styles).some((map) => HIDDEN_PROPERTY in map)) throw new ConfigError(`${where} hides the block, which only a block's own styles may do.`);
  }
}

export function defineConfig<Impl>(input: CmsConfigInput<Impl>): CmsConfig<Impl> {
  const plugins = (input.plugins ?? []).map((plugin) => (typeof plugin === "function" ? plugin() : plugin));
  const components = new Map<string, ComponentDef<string, FieldMap, SlotMap, Impl>>();
  for (const def of [...(input.components ?? []), ...plugins.flatMap((plugin) => plugin.components ?? [])]) {
    if (components.has(def.name)) throw new ConfigError(`Component "${def.name}" is registered twice.`);
    components.set(def.name, withElement(def));
  }
  // Declaring the fragment type brings the block that places one.
  const declared = [...(input.types ?? []), ...plugins.flatMap((plugin) => plugin.types ?? [])];
  const fragment = declared.find((def) => def.name === FRAGMENT_TYPE);
  if (fragment) {
    if (fragment.fields.blocks?.kind !== "blocks" || fragment.fields.params?.kind !== "array" || fragment.fields.name?.kind !== "text") {
      throw new ConfigError(`The "${FRAGMENT_TYPE}" type is the CMS's own. Declare it with fragmentType().`);
    }
    if (components.has(FRAGMENT)) throw new ConfigError(`"${FRAGMENT}" is the name of the built-in component that places a fragment.`);
    components.set(FRAGMENT, {
      name: FRAGMENT,
      mode: "static",
      props: { fragment: f.ref(FRAGMENT_TYPE, { select: { name: true }, required: true }), overrides: f.json() },
      slots: {},
      // Never drawn: a renderer draws the fragment's own blocks in its place.
      impl: undefined as Impl,
      label: "Fragment",
      styleSections: [],
    });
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
  const pageNames = new Set((input.pages ?? []).map((def) => def.name));
  const contentTypes = [...(input.types ?? []), ...plugins.flatMap((plugin) => plugin.types ?? [])];
  // A page type and a content type of one name would be read as each other, so the name is refused before either is.
  const clash = contentTypes.find((def) => pageNames.has(def.name));
  if (clash) throw new ConfigError(`Type "${clash.name}" is declared twice, as a content type and as a page type${clash.name === "menu" || clash.name === FRAGMENT_TYPE ? ` ("${clash.name}" is the name of the built-in ${clash.name} type)` : ""}.`);
  for (const declared of [...contentTypes, ...(input.pages ?? [])]) {
    if (declared.name === FRAGMENT_TYPE && pageNames.has(declared.name)) throw new ConfigError(`A page type can't be called "${FRAGMENT_TYPE}".`);
    if (types.has(declared.name)) throw new ConfigError(`Type "${declared.name}" is declared twice.`);
    // Plugins may add fields to any type, their own included.
    let def = declared;
    for (const plugin of plugins) {
      const extra = plugin.extendType?.(def, { page: pageNames.has(def.name) });
      for (const name of Object.keys(extra ?? {})) {
        if (name in def.fields) throw new ConfigError(`Plugin "${plugin.name}" adds field "${name}" to "${def.name}", which already has it.`);
      }
      if (extra) def = { ...def, fields: { ...def.fields, ...extra } };
    }
    types.set(def.name, def);
    if (pageNames.has(def.name)) {
      const pageDef = def as PageTypeDef;
      for (const name of pageDef.fields.blocks.allow ?? []) known(name, `Page type "${def.name}"`);
      // A template that names a component that isn't there would fail every time someone used it.
      const inTemplate = (blocks: readonly TemplateBlock[], where: string): void => {
        for (const block of blocks) {
          if (!components.has(block.type)) throw new ConfigError(`${where} uses unknown component "${block.type}".`);
          for (const children of Object.values(block.slots ?? {})) inTemplate(children, where);
        }
      };
      for (const template of pageDef.templates ?? []) inTemplate(template.blocks, `Template "${template.name}" of page type "${def.name}"`);
      pages.set(def.name, pageDef);
    }
  }

  const tokens = flattenTokens(input.tokens ?? {});
  for (const [from, to] of Object.entries(input.tokenAliases ?? {})) {
    if (!(to in tokens)) throw new ConfigError(`Token alias "${from}" points at unknown token "${to}".`);
  }
  for (const def of components.values()) checkVariants(def, tokens);
  const config: CmsConfig<Impl> = {
    types,
    pages,
    components,
    maxDepth: input.maxDepth ?? 8,
    removedComponents: input.removedComponents ?? {},
    tokens,
    darkTokens: flattenDarkTokens(input.tokens ?? {}),
    tokenAliases: input.tokenAliases ?? {},
    plugins,
    editor: input.editor ?? {},
    richText: input.richText ?? {},
    ...(input.remoteHosts ? { remoteHosts: input.remoteHosts } : {}),
    stylesFor: (context) => resolveStyleRules(components.get(context.component)?.styleSections, input.styleRules?.(context)),
    hooksFor: (type) => [input.hooks, ...plugins.map((plugin) => plugin.hooks)].flatMap((hooks) => [hooks?.["*"], hooks?.[type]]).filter((hooks) => hooks !== undefined),
    accessFor: (type) => [input.access, ...plugins.map((plugin) => plugin.access)].flatMap((rules) => [rules?.["*"], rules?.[type]]).filter((rules) => rules !== undefined),
  };
  checkSqlNames(types);
  for (const site of refSites(config)) siteProjections(config, site);
  checkQueries(config);
  checkEmbeds(config);
  return config;
}
