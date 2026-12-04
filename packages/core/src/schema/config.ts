import type { PurgeTarget } from "../cache/purge";
import type { Lifetimes, Seconds } from "./lifetimes";
import { FRAGMENT, type Block } from "./blocks";
import type { CodePageDef } from "./code-pages";
import { type ComponentDef, type SlotMap } from "./component";
import { ASSET_TYPE, assetSelect, f, fieldsOf, isCountSelect, isRef, itemOf, type AnyField, type BlocksField, type Field, type FieldMap, type LooseSelect, type RefShape } from "./fields";
import { type ResolvedStyleRules, type StyleRules } from "../style/sections";
import type { ColorRules } from "../style/color";
import { type TypeDef } from "./types";
import type { SummaryFields } from "./summary";

type PageSystemFields = { path: Field<"text", string, { required: true }>; blocks: BlocksField<{}> };

export interface PageTypeDef<Name extends string = string, Fields extends FieldMap = FieldMap> extends TypeDef<Name, Fields & PageSystemFields> {
  /** Route pattern, e.g. "/*path" or "/blog/:slug". */
  readonly route: string;
  /** Starting points for a new page of this type, besides a blank one. */
  readonly templates: readonly PageTemplate[];
  /** Queries run once per page of this type, read by blocks' `f.pageQuery` props (NEEDS-2). */
  readonly queries?: Readonly<Record<string, AnyField>>;
  /** The layout regions drawn around its pages (LAYOUT-4). Every region when left out. */
  readonly regions?: readonly string[];
  /** False when its pages are never served to the public: they stay in the editor, and its preview (BASE-2). */
  readonly public?: false;
  /** How long its pages may be kept, over the site's (FRESH-1). */
  readonly cache?: Lifetimes;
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
    /** Which text field names its pages, and which gives their second line: the title and the address when left out (CHOOSE-4). */
    summary?: SummaryFields;
    templates?: readonly PageTemplate[];
    /** Queries the page type runs once per page, which its blocks' `f.pageQuery` props read (NEEDS-2). */
    queries?: Readonly<Record<string, AnyField>>;
    /** The layout regions drawn around its pages (LAYOUT-4): `["header"]` draws no footer. Every region when left out. */
    regions?: readonly string[];
    /** False for pages that are only edited and previewed, never served to the public (BASE-2). */
    public?: false;
    /** How long its pages may be kept, by a browser and by a CDN, over the site's `cache` (FRESH-1). */
    cache?: Lifetimes;
  },
): PageTypeDef<Name, Fields> {
  const allow = def.allow.map((entry) => (typeof entry === "string" ? entry : entry.name));
  // A page's address comes right after its title, in the title's group (SMALL-10).
  const declared = Object.entries(def.fields ?? {}).filter(([name]) => name !== "path" && name !== "blocks");
  const title = declared.findIndex(([name]) => name === "title");
  const group = title < 0 ? undefined : (declared[title]![1] as AnyField).options.group;
  const path = f.text({ required: true, ...(group ? { group } : {}) });
  const fields = Object.fromEntries([...declared.slice(0, title + 1), ["path", path], ...declared.slice(title + 1), ["blocks", f.blocks({ allow })]]);
  return {
    name,
    route: def.route,
    templates: def.templates ?? [],
    singleton: false,
    renamedFrom: def.renamedFrom,
    ...(def.label ? { label: def.label } : {}),
    ...(def.summary ? { summary: def.summary } : {}),
    ...(def.queries ? { queries: def.queries } : {}),
    ...(def.regions ? { regions: def.regions } : {}),
    ...(def.public === false ? { public: false as const } : {}),
    ...(def.cache ? { cache: def.cache } : {}),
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
  /** Pages that are only code (ROUTE-1): `codePage("search", { address: "/search", … })`. */
  codePages?: readonly CodePageDef[];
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
  /**
   * The styles a block's stored styles are drawn with: return others to change what its class compiles to (the stored
   * styles, and what the editor shows, stay as they are). Left out, a block is drawn with its stored styles.
   */
  styleOutput?: (block: Block) => Block["styles"];
  /** How pasted and imported text colors are judged: what is residue, and how close counts as a token (RT-3). */
  richText?: ColorRules & {
    /** Semantic highlight themes (an import's `data-highlight-theme`), each drawn with a token (RT-5). */
    highlightThemes?: Readonly<Record<string, string>>;
  };
  /** The hosts an image may come from by address (MEDIA-3): "cdn.example.org", or "*.example.org" for its subdomains. Any host when left out. */
  remoteHosts?: readonly string[];
  /** The site's own addresses, which the editor tidies an address against (INPUT-7). */
  site?: SiteRule;
  /** What the site's layout draws around every page (LAYOUT-1): each region is one component with fields, or opts in to blocks, edited from any page (REGION-1). */
  layout?: { regions?: Readonly<Record<string, RegionInput>> };
  /** How long a page may be kept, by a browser and by a CDN (FRESH-1); a page type or code page sets its own over it. None when left out. */
  cache?: Lifetimes;
  /**
   * Where purges go (PURGE-1): `() => purgeTargetsFromEnv()`, or `() => cloudflare({ … })`. Called on the server only, once.
   * Nothing is sent when it is left out or gives none.
   */
  purge?: () => PurgeTarget | readonly PurgeTarget[] | undefined;
}

/**
 * A region of the layout as the config declares it (REGION-1, REGION-2): one component, with its fields,
 * `region({ label: "Site header", component: Header })`; or, opted in to, blocks a page's editor composes,
 * `region({ label: "Promo strip", blocks: { allow: ["Heading", "Text"] } })`.
 */
export type RegionInput =
  | { readonly label: string; readonly component: string | { readonly name: string }; readonly blocks?: undefined; readonly initial?: RegionInitial }
  | { readonly label: string; readonly blocks: { readonly allow?: readonly string[] }; readonly component?: undefined; readonly initial?: undefined };

/** What a region reads to fill its component's props, once, when it is first made: entries by type, as published. */
export interface RegionReader {
  find(type: string, options?: { select?: Record<string, unknown>; limit?: number }): Promise<Record<string, unknown>[]>;
}
/** A component region's first props, from content the site already has (an imported header entry, say). */
export type RegionInitial = (read: RegionReader) => Promise<Record<string, unknown>>;

/**
 * A layout region: its name, its label, and the fragment that holds it. A component region's fragment is locked to
 * exactly one block of its component, whose id is the region's name; a block region's holds what its editor composes.
 */
export interface RegionDef {
  readonly name: string;
  readonly label: string;
  readonly fragment: string;
  /** The component a component region is (REGION-1). */
  readonly component?: string;
  /** A block region's components (REGION-2). Every component when left out. */
  readonly allow?: readonly string[];
  /** A component region's first props, read when its fragment is made (SHELL-1). Its component's defaults otherwise. */
  readonly initial?: RegionInitial;
}

/** Declares a region of the site's layout, such as its header or footer (REGION-1). */
export const region = (options: RegionInput): RegionInput => options;

/** The one block a component region's fragment holds: its id is the region's name. */
export const regionBlock = (region: Pick<RegionDef, "name" | "component">, props: Record<string, unknown> = {}): Block => ({ id: region.name, type: region.component ?? "", props });

/**
 * What is wrong with a component region's blocks, if anything: there is exactly one, of its component, with the
 * region's name for its id and nothing inside it. Empty for a block region, and for any other fragment.
 */
export function regionShapeProblem(region: RegionDef | undefined, blocks: unknown): string | undefined {
  if (!region?.component) return undefined;
  const list = Array.isArray(blocks) ? (blocks as Block[]) : [];
  const only = list.length === 1 ? list[0] : undefined;
  if (!only || only.type !== region.component || only.id !== region.name || Object.keys(only.slots ?? {}).length > 0) {
    return `the ${region.label.toLowerCase()} is one ${region.component} block, with the id "${region.name}"`;
  }
  return undefined;
}

/** The id of the fragment behind a region: stable, from the region's name. */
export const regionFragmentId = (name: string) => `region-${name}`;

/** The region a fragment backs, if it backs one. */
export const regionOfFragment = (config: Pick<CmsConfig, "regions">, id: string): RegionDef | undefined => [...config.regions.values()].find((each) => each.fragment === id);

/** The fragment instance that shows a region where the layout draws it, in the editor's preview. Its id is the fragment's, so the blocks inside get the ids the published page gives them. */
export const regionInstance = (region: RegionDef): Block => ({ id: region.fragment, type: FRAGMENT, props: { fragment: region.fragment } });

/** The regions drawn around a page of a type (LAYOUT-4): the type's own list, or every region. Without a type, every region. */
export function regionsOf(config: Pick<CmsConfig, "regions" | "pages"> & Partial<Pick<CmsConfig, "codePages">>, type?: string): RegionDef[] {
  const named = type === undefined ? undefined : (config.pages.get(type)?.regions ?? config.codePages?.get(type)?.regions);
  return [...config.regions.values()].filter((each) => named === undefined || named.includes(each.name));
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
  /** The color the preview draws over the site in: a block's outline, its label and buttons, a drop's target. The accent when left out. */
  outline?: PerScheme<string>;
  /** Any other editor design token, by its custom property name: `{ "--cms-radius-md": "2px" }`. */
  tokens?: PerScheme<Readonly<Record<`--cms-${string}`, string>>>;
}

/** A preview size offered in the editor's viewport menu. Without a height the preview is as tall as the canvas. */
export interface ViewportPreset {
  name: string;
  width: number;
  height?: number;
}

/**
 * A made-up page a fragment can be previewed in (PROTO-2). Its page type draws its view around the blocks and, where it
 * has them, the layout's regions. The one Fragment block among the blocks with no fragment chosen is where the fragment
 * being edited goes; the rest stands for a page around it, so it should hold nothing taken from real content.
 */
export interface PreviewScene {
  name: string;
  label: string;
  type: string;
  fields?: Readonly<Record<string, unknown>>;
  blocks: readonly Block[];
}

export interface EditorSettings {
  theme?: EditorThemeSettings;
  /** The made-up pages the fragment editor offers to show a fragment in, after "On its own" (PROTO-2). */
  scenes?: readonly PreviewScene[];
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
  /**
   * The Insert panel's groups, in order (INSERT-1, INSERT-4). A group lists its components in the order they are offered,
   * whatever group each declares, and may start folded. A group with no list places and folds the components that
   * declare it. Groups no entry names follow, in the order they first appear.
   */
  insert?: readonly InsertGroup[];
  /**
   * The order of the side navigation's groups of types (GROUP-1), by the names the types declare as their `group`.
   * Groups it doesn't name follow, in the order their first type appears; types with no group come before them all.
   */
  typeGroups?: readonly string[];
  /**
   * How many minutes a page's or fragment's editor is kept, out of sight, after the person goes to another screen, so
   * Back finds it as it was (KEEP-3). 30 unless set; 0 lets it go at once.
   */
  keepEditorMinutes?: number;
  /** Deleting more than this many entries at once asks for the count to be typed (BULK-2). 25 unless set. */
  bulkDeleteConfirmAbove?: number;
}

export interface InsertGroup {
  name: string;
  components?: readonly string[];
  folded?: boolean;
}

/**
 * A token's value: one for both color schemes, or one for each. A string may name other tokens in braces,
 * `{palette.blue.500}`, alone or inside a value (`color-mix(in srgb, {palette.white} 60%, transparent)`): it takes their values.
 */
export type TokenValue = string | number | { light: string | number; dark: string | number };

export interface TokenLeaf {
  $value: TokenValue;
  /** Values from a breakpoint's width up, by the breakpoint's name: a type size that grows on wider screens. */
  $breakpoints?: Readonly<Record<string, string | number>>;
}

export interface TokenGroup {
  [name: string]: TokenGroup | TokenLeaf;
}

const perScheme = (value: unknown): value is { light: string | number; dark: string | number } =>
  typeof value === "object" && value !== null && "light" in value && "dark" in value;

const leavesOf = (group: TokenGroup, prefix = ""): [string, TokenLeaf][] =>
  Object.entries(group).flatMap(([name, value]) => ("$value" in value ? [[prefix + name, value as TokenLeaf] as [string, TokenLeaf]] : leavesOf(value as TokenGroup, `${prefix}${name}.`)));

const REFERENCE = /\{([^{}\s]+)\}/g;
const WHOLE_REFERENCE = /^\{([^{}\s]+)\}$/;
const BREAKPOINTS = "breakpoint.";
/** A width in px, from px, rem or em (at the browser's 16px). */
export const widthPx = (value: string | number) => (typeof value === "number" ? value : /r?em$/.test(value.trim()) ? Number.parseFloat(value) * 16 : Number.parseFloat(value));

/** Every token's value where each leaf's own value is `own`, its references followed. */
function valuesWith(leaves: ReadonlyMap<string, TokenLeaf>, own: (leaf: TokenLeaf) => string | number): Record<string, string | number> {
  const done = new Map<string, string | number>();
  const visiting = new Set<string>();
  const valueOf = (name: string, from: string): string | number => {
    const leaf = leaves.get(name);
    if (!leaf) throw new ConfigError(`Token "${from}" refers to unknown token "${name}".`);
    const known = done.get(name);
    if (known !== undefined) return known;
    if (visiting.has(name)) throw new ConfigError(`Token "${name}" refers back to itself.`);
    visiting.add(name);
    const raw = own(leaf);
    const whole = typeof raw === "string" ? WHOLE_REFERENCE.exec(raw.trim()) : null;
    const value = whole ? valueOf(whole[1]!, name) : typeof raw === "string" ? raw.replace(REFERENCE, (_, ref: string) => String(valueOf(ref, name))) : raw;
    visiting.delete(name);
    done.set(name, value);
    return value;
  };
  return Object.fromEntries([...leaves.keys()].map((name) => [name, valueOf(name, name)]));
}

/**
 * Flattens token groups to dotted names, `{ color: { brand: { $value } } }` becoming `color.brand`, with references
 * resolved. `tokens` holds each token's plain value (for a token with a value per color scheme, its light one);
 * `darkTokens` the tokens whose value differs in the dark scheme, theirs or one they refer to; and `tokensAt`, by
 * breakpoint, the tokens whose value changes from that breakpoint up.
 */
export function resolveTokens(group: TokenGroup): Pick<CmsConfig, "tokens" | "darkTokens" | "tokensAt"> {
  const leaves = new Map(leavesOf(group));
  const light = (leaf: TokenLeaf) => (perScheme(leaf.$value) ? leaf.$value.light : leaf.$value);
  const tokens = valuesWith(leaves, light);
  const dark = valuesWith(leaves, (leaf) => (perScheme(leaf.$value) ? leaf.$value.dark : leaf.$value));
  const darkTokens = Object.fromEntries(
    [...leaves].filter(([name, leaf]) => perScheme(leaf.$value) || dark[name] !== tokens[name]).map(([name]) => [name, dark[name]!]),
  );

  const breakpoints = Object.keys(tokens)
    .filter((name) => name.startsWith(BREAKPOINTS))
    .sort((a, b) => widthPx(tokens[a]!) - widthPx(tokens[b]!))
    .map((name) => name.slice(BREAKPOINTS.length));
  for (const [name, leaf] of leaves) {
    for (const at of Object.keys(leaf.$breakpoints ?? {})) {
      if (!breakpoints.includes(at)) throw new ConfigError(`Token "${name}" has a value for unknown breakpoint "${at}".`);
      if (perScheme(leaf.$value)) throw new ConfigError(`Token "${name}" has a value per color scheme and per breakpoint: give it one or the other.`);
    }
  }
  const tokensAt: Record<string, Record<string, string | number>> = {};
  let before = tokens;
  breakpoints.forEach((breakpoint, index) => {
    const upTo = breakpoints.slice(0, index + 1).reverse();
    const at = valuesWith(leaves, (leaf) => upTo.map((each) => leaf.$breakpoints?.[each]).find((value) => value !== undefined) ?? light(leaf));
    const changed = Object.entries(at).filter(([name, value]) => value !== before[name]);
    if (changed.length > 0) tokensAt[breakpoint] = Object.fromEntries(changed);
    before = at;
  });
  return { tokens, darkTokens, tokensAt };
}

export interface CmsConfig<Impl = unknown> {
  /** Every content type, page types and the built-in asset type included. */
  readonly types: ReadonlyMap<string, TypeDef>;
  readonly pages: ReadonlyMap<string, PageTypeDef>;
  /** Pages declared in code (ROUTE-1): no entry, no page type, nowhere in the editor. */
  readonly codePages: ReadonlyMap<string, CodePageDef>;
  readonly components: ReadonlyMap<string, ComponentDef<string, FieldMap, SlotMap, Impl>>;
  readonly maxDepth: number;
  readonly removedComponents: Readonly<Record<string, "remove" | ((block: Block) => Block)>>;
  /** Token values by dotted name. For a token with a value per color scheme, this is the light one. */
  readonly tokens: Readonly<Record<string, string | number>>;
  /** The dark values of the tokens that have one. */
  readonly darkTokens: Readonly<Record<string, string | number>>;
  /** By breakpoint name, the tokens whose value changes from that breakpoint's width up. */
  readonly tokensAt: Readonly<Record<string, Readonly<Record<string, string | number>>>>;
  readonly tokenAliases: Readonly<Record<string, string>>;
  readonly plugins: readonly CmsPlugin<Impl>[];
  readonly editor: EditorSettings;
  readonly richText: ColorRules & { highlightThemes?: Readonly<Record<string, string>> };
  readonly remoteHosts?: readonly string[];
  readonly site: Required<SiteRule>;
  /** The styles a block is drawn with, where the host rewrites its stored styles for output. */
  readonly styleOutput?: (block: Block) => Block["styles"];
  /** The layout's regions, by name (LAYOUT-1). Empty for a site whose layout is code. */
  readonly regions: ReadonlyMap<string, RegionDef>;
  /** How long a page may be kept, in seconds (FRESH-1): the site's, and each page type's and code page's own. */
  readonly cache: { readonly site: Seconds; readonly byType: ReadonlyMap<string, Seconds> };
  /** Where purges go (PURGE-1): the targets the config names, made the first time they are asked for. */
  purgeTargets(): readonly PurgeTarget[];
  /** What a user may style on a component of a page type: the component's own sections, narrowed by the host's rule. */
  stylesFor(context: { user: CmsUser | null; type: string; component: string }): ResolvedStyleRules;
  /** The hooks that apply to a type, in order: the config's own, then each plugin's. */
  hooksFor(type: string): TypeHooks[];
  /** The access rules that apply to a type. Every one of them has to allow an action. */
  accessFor(type: string): AccessRules[];
}

/** The site's own hosts, whose addresses are kept as paths, and whether a path ends with a slash. */
export interface SiteRule {
  hosts?: readonly string[];
  /** "never" unless set: a page's path has none. */
  trailingSlash?: "never" | "always";
  /** The zone the site shows dates in ("America/Los_Angeles"); UTC unless set (TZ-2). */
  timeZone?: string;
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
export function* richFields(fields: FieldMap, prefix = ""): Generator<{ path: string; embeds: readonly string[] }> {
  for (const [name, field] of Object.entries(fields)) {
    const inner = itemOf(field) ?? field;
    if (inner.kind === "richText") yield { path: prefix + name, embeds: (inner as AnyField & { embeds?: readonly string[] }).embeds ?? [] };
    const nested = fieldsOf(inner);
    if (nested) yield* richFields(nested, `${prefix}${name}.`);
  }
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
