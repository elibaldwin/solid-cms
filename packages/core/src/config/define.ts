import type { PurgeTarget } from "../cache/purge";
import { lifetimeSeconds, seconds } from "../schema/lifetimes";
import { FRAGMENT, FRAGMENT_TYPE, walkBlocks } from "../schema/blocks";
import { ELEMENT_CHOICES, type ComponentDef, type SlotMap } from "../schema/component";
import { f, isQuery, type FieldMap } from "../schema/fields";
import { checkQueries, querySites } from "../schema/queries";
import type { CodePageDef } from "../schema/code-pages";
import { HIDDEN_PROPERTY, resolveStyleRules } from "../style/sections";
import { validateStyles } from "../style/styles";
import { assetType, type TypeDef } from "../schema/types";
import { SYSTEM_COLUMNS, columnName, tableName } from "../schema/names";
import { type PageTypeDef, type RegionDef, type TemplateBlock, type CmsConfigInput, regionFragmentId, resolveTokens, type CmsConfig, ConfigError, refSites, siteProjections, richFields } from "../schema/config";

/** Code pages (ROUTE-1): a name no type has, an address of their own, and a `found` among their queries. */
function checkCodePages(input: CmsConfigInput<unknown>, types: ReadonlyMap<string, TypeDef>, regions: ReadonlyMap<string, RegionDef>): Map<string, CodePageDef> {
  const codePages = new Map<string, CodePageDef>();
  const addresses = new Map<string, string>();
  for (const def of input.codePages ?? []) {
    const where = `Code page "${def.name}"`;
    if (types.has(def.name)) throw new ConfigError(`${where} has the name of a type. A code page's name is its own.`);
    if (codePages.has(def.name)) throw new ConfigError(`${where} is declared twice.`);
    if (!def.address.startsWith("/") || def.address.includes("*") || (def.address.length > 1 && def.address.endsWith("/"))) throw new ConfigError(`${where} has the address "${def.address}". Give a path, such as "/search", or one with parts, such as "/authors/:slug".`);
    const shape = def.address.replace(/:[^/]+/g, ":");
    const other = addresses.get(shape);
    if (other) throw new ConfigError(`${where} has the address of code page "${other}".`);
    addresses.set(shape, def.name);
    if (def.found !== undefined && !isQuery(def.queries?.[def.found] ?? f.text())) throw new ConfigError(`${where} is found by "${def.found}", which isn't one of its queries.`);
    for (const name of def.regions ?? []) if (!regions.has(name)) throw new ConfigError(`${where} draws region "${name}", which the layout doesn't have.`);
    codePages.set(def.name, def);
  }
  return codePages;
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
/** A type's summary fields are text fields it has (CHOOSE-4). */
function checkSummaries(types: ReadonlyMap<string, TypeDef>): void {
  for (const def of types.values()) {
    for (const [role, name] of Object.entries(def.summary ?? {})) {
      const field = def.fields[name];
      if (!field) throw new ConfigError(`Type "${def.name}" names its entries' ${role} by field "${name}", which it doesn't have.`);
      if (field.kind !== "text") throw new ConfigError(`Type "${def.name}" names its entries' ${role} by field "${name}", which isn't a text field.`);
    }
  }
}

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
      const declared = def.fields[field]!;
      if (declared.options.unique && !["text", "number", "date", "datetime"].includes(declared.kind)) throw new ConfigError(`${where} is marked unique, which only a text, number or date field can be.`);
      if (QUERY_KEYS.has(field) || field.startsWith("$")) throw new ConfigError(`${where} ${field.startsWith("$") ? 'starts with "$", as query keys like "$or" do' : `is named like the query key "${field}"`}, so a query couldn't tell them apart. Rename the field.`);
    }
  }
}

const VARIANT_NAME = /^[a-z][a-z0-9-]*$/;

/** The layout's regions (LAYOUT-1): names in lowercase letters, digits and dashes, a fragment type to hold them, and page types naming only regions there are. */
function checkRegions(input: CmsConfigInput<unknown>, types: ReadonlyMap<string, TypeDef>, pages: ReadonlyMap<string, PageTypeDef>, components: ReadonlyMap<string, unknown>): Map<string, RegionDef> {
  const regions = new Map<string, RegionDef>();
  for (const [name, declared] of Object.entries(input.layout?.regions ?? {})) {
    const where = `Region "${name}"`;
    if (!VARIANT_NAME.test(name)) throw new ConfigError(`${where} needs a name in lowercase letters, digits and dashes.`);
    if (!declared.label.trim()) throw new ConfigError(`${where} needs a label.`);
    if (!types.has(FRAGMENT_TYPE)) throw new ConfigError(`${where} is held by a fragment, so the config needs fragmentType().`);
    const component = typeof declared.component === "string" ? declared.component : declared.component?.name;
    if (component === undefined && !declared.blocks) throw new ConfigError(`${where} needs a component, or blocks: { allow } to be composed from blocks.`);
    if (component !== undefined && declared.blocks) throw new ConfigError(`${where} is either one component or composed from blocks, not both.`);
    if (component !== undefined && !components.has(component)) throw new ConfigError(`${where} is the component "${component}", which the config doesn't declare.`);
    for (const allowed of declared.blocks?.allow ?? []) if (!components.has(allowed)) throw new ConfigError(`${where} allows "${allowed}", which the config doesn't declare.`);
    regions.set(name, { name, label: declared.label, fragment: regionFragmentId(name), ...(component === undefined ? {} : { component }), ...(declared.blocks?.allow ? { allow: declared.blocks.allow } : {}), ...(declared.initial ? { initial: declared.initial } : {}) });
  }
  for (const def of pages.values()) {
    for (const name of def.regions ?? []) if (!regions.has(name)) throw new ConfigError(`Page type "${def.name}" draws region "${name}", which the layout doesn't declare.`);
  }
  return regions;
}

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

  const listed = new Map<string, string>();
  for (const group of input.editor?.insert ?? []) {
    for (const name of group.components ?? []) {
      if (!components.has(name)) throw new ConfigError(`Insert group "${group.name}" lists unknown component "${name}".`);
      const other = listed.get(name);
      if (other !== undefined) throw new ConfigError(`Component "${name}" is listed in two insert groups, "${other}" and "${group.name}".`);
      listed.set(name, group.name);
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

  const declaredGroups = new Set([...types.values()].map((def) => def.group).filter((group) => group !== undefined));
  for (const group of input.editor?.typeGroups ?? []) if (!declaredGroups.has(group)) throw new ConfigError(`Type group "${group}" is listed in editor.typeGroups, but no type declares it.`);
  for (const scene of input.editor?.scenes ?? []) {
    const where = `Scene "${scene.name}"`;
    if (!pages.has(scene.type)) throw new ConfigError(`${where} is a page of "${scene.type}", which is not a page type.`);
    const blocks = [...walkBlocks(scene.blocks)];
    for (const block of blocks) if (!components.has(block.type)) throw new ConfigError(`${where} uses unknown component "${block.type}".`);
    if (blocks.filter((block) => block.type === FRAGMENT && !block.props.fragment).length !== 1) throw new ConfigError(`${where} needs one Fragment block with no fragment chosen: where the fragment goes.`);
  }

  const { tokens, darkTokens, tokensAt } = resolveTokens(input.tokens ?? {});
  for (const [from, to] of Object.entries(input.tokenAliases ?? {})) {
    if (!(to in tokens)) throw new ConfigError(`Token alias "${from}" points at unknown token "${to}".`);
  }
  for (const def of components.values()) checkVariants(def, tokens);
  const regions = checkRegions(input, types, pages, components);
  const codePages = checkCodePages(input, types, regions);
  let targets: readonly PurgeTarget[] | undefined;
  const config: CmsConfig<Impl> = {
    types,
    pages,
    codePages,
    components,
    maxDepth: input.maxDepth ?? 8,
    removedComponents: input.removedComponents ?? {},
    tokens,
    darkTokens,
    tokensAt,
    tokenAliases: input.tokenAliases ?? {},
    plugins,
    editor: input.editor ?? {},
    richText: input.richText ?? {},
    ...(input.remoteHosts ? { remoteHosts: input.remoteHosts } : {}),
    site: { hosts: input.site?.hosts ?? [], trailingSlash: input.site?.trailingSlash ?? "never", timeZone: input.site?.timeZone ?? "UTC" },
    ...(input.styleOutput ? { styleOutput: input.styleOutput } : {}),
    regions,
    cache: {
      site: lifetimeSeconds(input.cache, "The site's cache"),
      byType: new Map([...pages.values(), ...codePages.values()].filter((def) => def.cache).map((def) => [def.name, lifetimeSeconds(def.cache, `"${def.name}"'s cache`)])),
    },
    purgeTargets: () => (targets ??= purgeTargetsOf(input.purge)),
    stylesFor: (context) => resolveStyleRules(components.get(context.component)?.styleSections, input.styleRules?.(context)),
    hooksFor: (type) => [input.hooks, ...plugins.map((plugin) => plugin.hooks)].flatMap((hooks) => [hooks?.["*"], hooks?.[type]]).filter((hooks) => hooks !== undefined),
    accessFor: (type) => [input.access, ...plugins.map((plugin) => plugin.access)].flatMap((rules) => [rules?.["*"], rules?.[type]]).filter((rules) => rules !== undefined),
  };
  checkSqlNames(types);
  checkSummaries(types);
  for (const site of refSites(config)) siteProjections(config, site);
  checkQueries(config);
  for (const site of querySites(config)) if (site.query.tolerance !== undefined) seconds(site.query.tolerance, `Query "${site.component}.${site.prop}"'s tolerance`);
  checkEmbeds(config);
  return config;
}

/** The targets a config names, each under a name of its own. */
function purgeTargetsOf(purge: CmsConfigInput<unknown>["purge"]): readonly PurgeTarget[] {
  const made = purge?.();
  const targets = made === undefined ? [] : "send" in made ? [made as PurgeTarget] : [...(made as readonly PurgeTarget[])];
  const names = targets.map((target) => target.name);
  const twice = names.find((name, index) => names.indexOf(name) !== index);
  if (twice) throw new ConfigError(`Two purge targets are named "${twice}": give one a name of its own.`);
  return targets;
}
