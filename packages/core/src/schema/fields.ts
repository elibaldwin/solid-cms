import type { Duration } from "./lifetimes";
import type { Block } from "./blocks";

export interface FieldOptions<Stored> {
  required?: boolean;
  /** A text field edited as several lines: `f.multiline()` sets it. Stored as plain text all the same. */
  multiline?: boolean;
  default?: Stored;
  /**
   * What a new block or item starts with, where that isn't what is drawn when the value is missing (DEF-1): a stored
   * block without the value is drawn by `default`, or by the component's own fallback when there is none.
   */
  initial?: Stored;
  /** Shown in the field while it is empty: what the block draws then. */
  placeholder?: string;
  help?: string;
  /** What the editor calls the field. Defaults to its name in words ("seoTitle" becomes "Seo title"). */
  label?: string;
  /** The field's previous name. Makes the next migration a rename instead of a drop and an add. */
  renamedFrom?: string;
  /** A heading the editor shows the field under, with the other fields of the same group. */
  group?: string;
  /** The name of an input an editor extension offers for the field (an icon picker); the field's own input otherwise. */
  input?: string;
  /**
   * When the editor shows the field, by the value of a sibling field: equal to a value, one of several, or set at
   * all. A field that isn't shown isn't required, and a value it holds is kept.
   */
  showIf?: ShowIf;
  /**
   * A text field that holds a web address. The editor tidies it on paste and on leaving the field, as it does a link's
   * (INPUT-7), and doesn't keep one it can't read.
   */
  address?: boolean;
  /**
   * Set once (LOCK-1): a person gives it when making the entry, and nothing in the editor changes it after. The import and
   * the site's own code write it as before.
   */
  once?: boolean;
  /** Never a person's (LOCK-2): a value the system makes, not asked for when making an entry and fixed after. */
  system?: boolean;
  /**
   * UNIQUE-1: no two entries of the type hold the same value, in any stage. Compared as written; any number may be
   * empty. For text, number, date and date-and-time fields at the top of a type.
   */
  unique?: boolean;
}

/** Choices taken from what other fields of the same object refer to: a field of each entry, each value once (INPUT-1). */
export interface ChoicesFrom {
  /** The reference fields, siblings of this one. */
  readonly refs: readonly string[];
  /** The field of the entries they refer to that holds the choices: text, or a list of text. */
  readonly field: string;
  /** Each choice stored as its slug ("Crime rate" as "crime-rate") and shown as written. */
  readonly slug?: boolean;
}
/** A choice's slug: lowercase letters, digits and single hyphens, as `ChoicesFrom.slug` stores it. */
export const choiceSlug = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
/** What the choices are called on screen, where that isn't the stored value (INPUT-2). */
export interface ChoiceOptions {
  labels?: Readonly<Record<string, string>>;
}
/** The library folder an image is chosen from, or one by another field's value (INPUT-3, INPUT-4). Subfolders included. */
export type FolderRule = string | { readonly field: string; readonly folders: Readonly<Record<string, string>> };
/**
 * A narrowing of the images offered, by another field's value (INPUT-4): those whose file name holds the value, or one
 * of the words listed for it ("GREEN" taking "green" and "olive"). A field named with dots is read from the entry's top.
 */
export interface NarrowRule {
  readonly field: string;
  readonly words?: Readonly<Record<string, readonly string[]>>;
}
/** How a reference's candidates may be drawn in its picker: as this component, with the candidate as this prop. The picker shows its table for now (CHOOSE-3). */
export interface RefPreview {
  readonly component: string;
  readonly prop: string;
}
/**
 * An object edited as one choice of its reference field (INPUT-6): choosing an entry stores it, and copies the entry's
 * fields named in `copy` (by this object's field, the entry's field) beside it.
 */
export interface PickRule {
  readonly ref: string;
  readonly copy?: Readonly<Record<string, string>>;
}

/** The condition of a field's `showIf`, on another field of the same object. */
export type ShowIf = { field: string; equals: string | number | boolean } | { field: string; in: readonly (string | number | boolean)[] } | { field: string; set: boolean };

/** Whether a field with this `showIf` is shown, given the values of the object it is in. */
export function isShown(showIf: ShowIf | undefined, values: Readonly<Record<string, unknown>>): boolean {
  if (!showIf) return true;
  const value = values[showIf.field];
  if ("equals" in showIf) return value === showIf.equals;
  if ("in" in showIf) return showIf.in.includes(value as string | number | boolean);
  const set = value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0);
  return set === showIf.set;
}

/**
 * A field has two value types. `Stored` is what the database holds and the editor edits.
 * `Value` is what components and queries receive. They differ for references.
 */
export interface Field<
  Kind extends string = string,
  Value = unknown,
  Options extends FieldOptions<unknown> = FieldOptions<Value>,
  Stored = Value,
> {
  readonly kind: Kind;
  readonly options: Options;
  /** Type-level only. */
  readonly _value?: Value;
  readonly _stored?: Stored;
}

// oxlint-disable-next-line typescript/no-explicit-any -- the generic field constraint
export type AnyField = Field<string, any, any, any>;
export type FieldMap = Record<string, AnyField>;

type Present<Options> = Options extends { required: true } ? true : Options extends { default: {} | null } ? true : false;
type Maybe<Options, T> = Present<Options> extends true ? T : T | undefined;

// These read the phantom properties directly. Inferring several type parameters of Field at once fails for RefField.
/** A field's resolved value type, ignoring whether it may be absent. */
export type FieldValue<F> = F extends { readonly _value?: infer Value } ? Value : never;
export type FieldStored<F> = F extends { readonly _stored?: infer Stored } ? Stored : never;
type OptionsOf<F> = F extends { readonly options: infer Options } ? Options : never;

/** The value a field yields to components and queries, once defaults are applied. */
export type InferField<F> = Maybe<OptionsOf<F>, FieldValue<F>>;
/** The value a field accepts on write. */
export type InferStoredField<F> = Maybe<OptionsOf<F>, FieldStored<F>>;

type OptionalKeys<T> = { [K in keyof T]: undefined extends T[K] ? K : never }[keyof T];
type Optionalize<T> = { [K in Exclude<keyof T, OptionalKeys<T>>]: T[K] } & { [K in OptionalKeys<T>]?: T[K] };

export type InferFields<S extends FieldMap> = Optionalize<{ [K in keyof S]: InferField<S[K]> }>;
export type InferStoredFields<S extends FieldMap> = Optionalize<{ [K in keyof S]: InferStoredField<S[K]> }>;

// Rich text is stored in ProseMirror's JSON shape, so a ProseMirror or TipTap editor reads and writes it as is.
export interface RichTextMark {
  type: "bold" | "italic" | "code" | "strike" | "link" | "underline" | "superscript" | "subscript" | "textColor" | "highlight" | "textSize" | "highlightTheme";
  /**
   * A link has `href` for a URL, or `ref` for the id of a page. A resolved internal link has both.
   * A text color, highlight or size has `token`, one of the design tokens the field names, or `legacy` for an
   * imported value that matches none: kept as it was, and flagged in the editor (RT-2).
   */
  attrs?: { href?: string; ref?: string; token?: string; legacy?: string; theme?: string };
}
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
/** What a rich text field allows beyond the basics: heading levels, and the token groups its colors, highlights and sizes come from. */
export interface RichTextStyleOptions {
  /** Heading levels the text may use. Default 2 to 4. */
  headings?: readonly HeadingLevel[];
  /** The token group text colors come from, e.g. "palette". Without it, text has no color of its own. */
  colors?: string;
  /** The token group highlights come from. */
  highlights?: string;
  /** The token group text sizes come from, e.g. "text". */
  sizes?: string;
  /** Tables: a header row, then rows of cells of inline content (RT-4). */
  tables?: boolean;
  /** Paragraphs and headings set in by 1 to 8 steps, as `attrs.indent` (RT-6). */
  indent?: boolean;
}
/**
 * A node of a rich text document: paragraph, heading, bulletList, orderedList, listItem, blockquote, codeBlock,
 * horizontalRule, hardBreak, text, and two that point elsewhere: `image` (`attrs.asset` is an asset's id, or the
 * asset once resolved) and `embed` (`attrs.block` is a block of a component the field allows).
 */
export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  text?: string;
  marks?: RichTextMark[];
}
export interface RichTextDoc {
  type: "doc";
  content: RichTextNode[];
}
export interface RichTextField<Options extends FieldOptions<RichTextDoc>> extends Field<"richText", RichTextDoc, Options> {
  /** Names of the components that may be embedded in the text. */
  readonly embeds: readonly string[];
  readonly styles: RichTextStyleOptions;
}

/** A link: an address, a page by its entry id, or a page built into the site by its name (ROUTE-2). */
export type LinkValue = { type: "external"; url: string } | { type: "internal"; ref: string } | { type: "code"; page: string };
/** A link as components receive it. `href` is null when an internal target has no readable page. */
export type ResolvedLink = LinkValue & { href: string | null };
export interface TokenRef {
  token: string;
}

/** An image as stored: a library asset's id, or an address on another host, with alt text and a size. */
export interface StoredImage {
  asset?: string;
  url?: string;
  alt?: string;
  width?: number;
  height?: number;
}
/** An image as a component receives it, whichever kind: what `<Image>` takes. `remote` marks one from another host. */
export interface ImageValue {
  url: string;
  alt?: string;
  width?: number;
  height?: number;
  mime?: string;
  focalX?: number;
  focalY?: number;
  storageKey?: string;
  remote?: boolean;
}
export interface ImageField<Options extends FieldOptions<StoredImage>> extends Field<"object", ImageValue, Options, StoredImage> {
  readonly fields: FieldMap;
  readonly image: true;
}
/** A file as stored: a library asset's id, or an address on another host. */
export interface StoredFile {
  asset?: string;
  url?: string;
}
/** A file as a component receives it: its address, and for a library file its type and name. `remote` marks one from another host. */
export interface FileValue {
  url: string;
  mime?: string;
  filename?: string;
  size?: number;
  remote?: boolean;
}
export interface FileField<Options extends FieldOptions<StoredFile>> extends Field<"object", FileValue, Options, StoredFile> {
  readonly fields: FieldMap;
  readonly file: true;
}
/** Whether a field is a file (`f.file()`). */
export const isFileField = (field: AnyField): boolean => field.kind === "object" && (field as { file?: boolean }).file === true;
/** A color field's stored value: a token by name, or a raw CSS color. */
export type ColorValue = { token: string } | { raw: string };
export interface ColorField<Options extends FieldOptions<ColorValue>> extends Field<"color", string, Options, ColorValue> {
  readonly group: string;
}
/** Whether a field is an image (`f.image()`). */
export const isImageField = (field: AnyField): boolean => field.kind === "object" && (field as { image?: boolean }).image === true;

export interface MultiSelectField<Option extends string, Options extends FieldOptions<readonly Option[]>> extends Field<"multiSelect", Option[], Options> {
  readonly choices: readonly Option[];
  /** Set when the choices come from other fields' entries; `choices` is then empty (INPUT-1). */
  readonly from?: ChoicesFrom;
}
export interface SelectField<Option extends string, Options extends FieldOptions<Option>> extends Field<"select", Option, Options> {
  readonly choices: readonly Option[];
  readonly from?: ChoicesFrom;
}
/** Where a select's or a multi-select's choices come from, when another field's entries hold them. */
export const choicesFromOf = (field: AnyField): ChoicesFrom | undefined => (field.kind === "select" || field.kind === "multiSelect" ? (field as { from?: ChoicesFrom }).from : undefined);
export interface ArrayField<Item extends AnyField, Options extends FieldOptions<readonly FieldStored<Item>[]>>
  extends Field<"array", FieldValue<Item>[], Options, FieldStored<Item>[]> {
  readonly of: Item;
}
export interface ObjectField<Shape extends FieldMap, Options extends FieldOptions<InferStoredFields<Shape>>>
  extends Field<"object", InferFields<Shape>, Options, InferStoredFields<Shape>> {
  readonly fields: Shape;
}
export interface BlocksField<Options extends FieldOptions<Block[]>> extends Field<"blocks", Block[], Options> {
  /** Component names allowed at the top level. Omit to allow any registered component. */
  readonly allow?: readonly string[];
}
export interface TokenField<Options extends FieldOptions<TokenRef>> extends Field<"token", string, Options, TokenRef> {
  /** Token group the value must come from, e.g. "color". */
  readonly group: string;
}

/** The slice of a content type that a reference needs. Declared here to avoid a module cycle. */
export interface RefTarget<Name extends string = string, Fields extends FieldMap = FieldMap> {
  readonly name: Name;
  readonly fields: Fields;
}

/** Which fields to read from a referenced entry. A nested object follows that field's own reference. */
export type Select<Fields extends FieldMap> = {
  [K in keyof Fields]?: Fields[K] extends { readonly _target?: infer Target }
    ? Target extends RefTarget
      ? true | Select<Target["fields"]>
      : true | LooseSelect
    : true;
};
export interface LooseSelect {
  [field: string]: true | LooseSelect | CountSelect;
}
/**
 * In a projection, the number of the entry's references from blocks of some components ("how many answer cards does
 * this guide have"), optionally only those to one type (NEEDS-2).
 */
export interface CountSelect {
  $count: { components: readonly string[]; type?: string };
}
export const isCountSelect = (value: unknown): value is CountSelect => typeof value === "object" && value !== null && "$count" in value;

type SelectedField<F, S> = S extends true
  ? InferField<F>
  : F extends { readonly _target?: infer Target; readonly _many?: infer Many }
    ? Maybe<OptionsOf<F>, Many extends true ? Projected<Target, S>[] : Projected<Target, S>>
    : never;

/** The object a projection yields for a target type. */
export type Projected<Target, S> = Target extends RefTarget<infer Name, infer Fields>
  ? { id: string; type: Name } & Optionalize<{ [K in keyof S & keyof Fields]: SelectedField<Fields[K], S[K]> }>
  : { id: string; type: string } & { [K in keyof S]: unknown };

export interface RefField<
  Target extends RefTarget | string,
  S,
  Many extends boolean,
  Options extends FieldOptions<unknown>,
> extends Field<
    Many extends true ? "refs" : "ref",
    Many extends true ? Projected<Target, S>[] : Projected<Target, S>,
    Options,
    Many extends true ? string[] : string
  > {
  /** Name of the target content type. For a reference with several, the first. */
  readonly target: string;
  readonly select: LooseSelect;
  /** Every allowed target type, and the projection for each. */
  readonly targets: readonly string[];
  readonly selects: Readonly<Record<string, LooseSelect>>;
  readonly min?: number;
  readonly max?: number;
  /** Type-level only. */
  readonly _target?: Target;
  readonly _select?: S;
  readonly _many?: Many;
}

/** What a reference to one of several types yields: the projection of whichever type the entry is, told apart by `type`. */
export type PolyProjected<Targets extends readonly (RefTarget | string)[], S> =
  | {
      [T in Extract<Targets[number], RefTarget> as T["name"]]: Projected<T, S[T["name"] & keyof S]>;
    }[Extract<Targets[number], RefTarget>["name"]]
  // A type named by string, as a generated config writes it: its projection isn't known to TypeScript.
  | (Extract<Targets[number], string> extends never ? never : Record<string, unknown>);

/** A projection for each target type, by type name. */
type PolySelect<Targets extends readonly (RefTarget | string)[], S> = { [T in Extract<Targets[number], string>]: LooseSelect } & {
  [T in Extract<Targets[number], RefTarget> as T["name"]]: Select<T["fields"]> & ExactSelect<T["fields"], S[T["name"] & keyof S]>;
};

export interface PolyRefField<Targets extends readonly (RefTarget | string)[], S, Many extends boolean, Options extends FieldOptions<unknown>>
  extends Field<
    Many extends true ? "refs" : "ref",
    Many extends true ? PolyProjected<Targets, S>[] : PolyProjected<Targets, S>,
    Options,
    Many extends true ? string[] : string
  > {
  readonly target: string;
  readonly select: LooseSelect;
  readonly targets: readonly string[];
  readonly selects: Readonly<Record<string, LooseSelect>>;
  readonly min?: number;
  readonly max?: number;
}

function scalar<Kind extends string, Value>(kind: Kind) {
  return <const Options extends FieldOptions<Value> = {}>(options?: Options): Field<Kind, Value, Options> => ({
    kind,
    options: options ?? ({} as Options),
  });
}

const targetName = (target: RefTarget | string) => (typeof target === "string" ? target : target.name);

/** The runtime description every reference field carries, whatever its static type. */
export interface RefShape {
  target: string;
  select: LooseSelect;
  targets: readonly string[];
  selects: Readonly<Record<string, LooseSelect>>;
  min?: number;
  max?: number;
}
const single = (target: string, select: LooseSelect): RefShape => ({ target, select, targets: [target], selects: { [target]: select } });
function several(targets: readonly (RefTarget | string)[], selects: Record<string, LooseSelect>): RefShape {
  // By definition, or by name, as a generated config writes them.
  const names = targets.map((target) => (typeof target === "string" ? target : target.name));
  return { target: names[0] ?? "", select: selects[names[0] ?? ""] ?? {}, targets: names, selects };
}

type SelectFor<Target, S> = Target extends RefTarget ? Select<Target["fields"]> & ExactSelect<Target["fields"], S> : LooseSelect;
/** Maps every key that is not a field of the target to never, so a projection can't name unknown fields. */
type ExactSelect<Fields extends FieldMap, S> = {
  [K in keyof S]: K extends keyof Fields
    ? S[K] extends true
      ? true
      : Fields[K] extends { readonly _target?: infer Target }
        ? Target extends RefTarget
          ? ExactSelect<Target["fields"], S[K]>
          : S[K]
        : never
    : never;
};
type RefOptions<Target, S, Stored> = FieldOptions<Stored> & { select: S & SelectFor<Target, S>; preview?: RefPreview };

/** Where a query takes a value from at render time: a sibling prop of the block, the page's URL, or the page's own fields ("id" for its id). */
export type QuerySource = { prop: string } | { url: string } | { page: string };
export type QueryValue = string | number | boolean | null | QuerySource;
/**
 * A list of values: written out, a list prop's, or a list field of the page's own (NEEDS-2). A list prop of objects gives
 * one `key` of each; a dotted key ("cards.url") reads through the lists inside them.
 */
export type QueryList_ = readonly (string | number | boolean)[] | { prop: string; only?: readonly string[]; key?: string } | { page: string } | { url: string };
/**
 * A comparison on one field of the queried type. A bare value means equality. `has` is for list-of-reference fields;
 * `in` takes a list, as do `hasAny` and `hasAll` on list fields (NEEDS-2).
 */
export type QueryCondition =
  | QueryValue
  | {
      eq?: QueryValue;
      ne?: QueryValue;
      gt?: QueryValue;
      gte?: QueryValue;
      lt?: QueryValue;
      lte?: QueryValue;
      contains?: QueryValue;
      has?: QueryValue;
      in?: QueryList_;
      hasAny?: QueryList_;
      hasAll?: QueryList_;
    };
/**
 * The one query language (ONE-1), for `cms.find` and query props alike. Every condition must hold: on a field of the
 * entry, on a field of an entry it references ("geoLocation.type", through a reference or a list of them), every one of
 * several sets (`$and`) or any one (`$or`), and that it references an entry matching conditions (`$references`, which
 * nests). A value can come from a prop, the URL or the page only in a query prop.
 */
export interface QueryWhere {
  readonly [field: string]: QueryCondition | readonly QueryWhere[] | QueryReferences | undefined;
}
export interface QueryReferences {
  /** The type of the entry referenced. */
  type: string;
  /** Only references from blocks of these components. */
  components?: readonly string[];
  where?: QueryWhere;
}

/** The runtime description of a query prop. Everything is static, so it compiles into the page's statement once. */
export interface QueryShape {
  /** The type read. For a query over several types, the first. */
  target: string;
  /** Every type read: the query's results are one list across them (NEEDS-2). */
  targets: readonly string[];
  /** Conditions for one of the types only, on fields the others don't have. */
  byType: Readonly<Record<string, QueryWhere>>;
  /** Only the types a list prop names, when it is set. */
  types: { prop: string } | undefined;
  /**
   * Entries matching the first set of conditions come first, then those matching the next, and an entry matching
   * none is left out. A condition whose value isn't given here matches nothing, rather than not filtering.
   */
  tiers: readonly QueryWhere[];
  select: LooseSelect;
  /** More fields to read from one of the types, which the others don't have. */
  selectByType?: Readonly<Record<string, LooseSelect>>;
  where: QueryWhere;
  orderBy: Readonly<Record<string, "asc" | "desc">>;
  /** How many entries a page of results holds: a number, or a sibling number prop the editor sets. */
  limit: number | { prop: string; default: number; max: number };
  /** The URL parameter that carries the page number. Without one the query always yields its first page. */
  pageParam: string | undefined;
  /** Pages that add up ("load more"): page N holds the items of pages 1 to N, up to MORE_PAGES pages. */
  pageMore?: boolean;
  /** Orders a reader can choose by a URL parameter, by name, before `orderBy`. */
  sort: { param: string; options: Readonly<Record<string, Readonly<Record<string, "asc" | "desc">>>>; default: string } | undefined;
  /** Where the words a full-text search looks for come from. Without them, the query doesn't filter by words. */
  search?: { url: string; needed?: boolean } | { prop: string } | undefined;
  /** More URL parameters the component reads beside its list (a form's other fields): in the list's params, and the page is cached by them. */
  params?: readonly string[];
  /** How stale the list may be (FRESH-2): no change to it purges a page, which is kept no longer than this. Exact when left out. */
  tolerance?: Duration;
}

/** What a query prop yields to its component. */
export interface QueryList<T> {
  items: T[];
  /** How many entries match in all. */
  total: number;
  /** The page shown, from 1, and how many there are. */
  page: number;
  pages: number;
  pageSize: number;
  /**
   * The parameters of the page's address that the query read, as they were given ("q", "page"). A list's links to
   * its other pages keep them; a search shows what was searched for. Empty in the editor, which has no address.
   */
  params: Record<string, string>;
}

export interface ExternalField<Value, Options extends FieldOptions<string>> extends Field<"external", Value | null, Options, string> {
  readonly source: string;
}
export const isExternal = (field: AnyField): field is AnyField & { source: string } => field.kind === "external";

export interface QueryField<Target extends RefTarget | string, S> extends Field<"query", QueryList<Projected<Target, S>>, { required: true }, never> {
  readonly query: QueryShape;
}

export const isQuery = (field: AnyField): field is AnyField & { query: QueryShape } => field.kind === "query";
export interface PageQueryField extends Field<"pageQuery", QueryList<unknown>, { required: true }, never> {
  readonly pageQuery: string;
}
export const isPageQuery = (field: AnyField): field is AnyField & { pageQuery: string } => field.kind === "pageQuery";

export const ASSET_TYPE = "asset";
export const assetSelect = { url: true, width: true, height: true, alt: true, mime: true, focalX: true, focalY: true, storageKey: true } as const;
/** What an asset field yields. */
export interface AssetValue {
  id: string;
  type: "asset";
  url: string;
  width?: number;
  height?: number;
  alt?: string;
  mime?: string;
  /** The part of the image to keep in view when it is cropped, from 0 to 1. */
  focalX?: number;
  focalY?: number;
  /** Set for an uploaded file, which the media route can resize. */
  storageKey?: string;
}

export const f = {
  text: scalar<"text", string>("text"),
  /** Plain text of several lines, kept as typed, line breaks and all: an address, a caption, a short note (OWN-2). */
  multiline<const Options extends FieldOptions<string> = {}>(options?: Options): Field<"text", string, Options & { multiline: true }> {
    return { kind: "text", options: { ...(options ?? ({} as Options)), multiline: true } };
  },
  /** Formatted text. `embeds` lists the components an editor may place between its paragraphs. */
  richText<const Options extends FieldOptions<RichTextDoc> & RichTextStyleOptions & { embeds?: readonly (string | { readonly name: string })[] } = {}>(options?: Options): RichTextField<Options> {
    const styles: RichTextStyleOptions = {
      ...(options?.headings ? { headings: options.headings } : {}),
      ...(options?.colors ? { colors: options.colors } : {}),
      ...(options?.highlights ? { highlights: options.highlights } : {}),
      ...(options?.sizes ? { sizes: options.sizes } : {}),
      ...(options?.tables ? { tables: true } : {}),
      ...(options?.indent ? { indent: true } : {}),
    };
    return { kind: "richText", embeds: (options?.embeds ?? []).map((embed) => (typeof embed === "string" ? embed : embed.name)), styles, options: options ?? ({} as Options) };
  },
  number: scalar<"number", number>("number"),
  boolean: scalar<"boolean", boolean>("boolean"),
  /** A calendar date, "YYYY-MM-DD". */
  date: scalar<"date", string>("date"),
  /** An instant, as an ISO 8601 string. */
  datetime: scalar<"datetime", string>("datetime"),
  /** An external URL or a reference to a page. */
  link<const Options extends FieldOptions<LinkValue> = {}>(options?: Options): Field<"link", ResolvedLink, Options, LinkValue> {
    return { kind: "link", options: options ?? ({} as Options) };
  },
  json: scalar<"json", unknown>("json"),
  /**
   * An id in another system, such as a product in a commerce platform. It is stored as the id, and read as whatever
   * the host's source of that name answers for it: one call per source for everything on a page, beside the page's
   * one database round trip. Null when the source doesn't know the id.
   */
  external<Value = unknown, const Options extends FieldOptions<string> = {}>(source: string, options?: Options): ExternalField<Value, Options> {
    return { kind: "external", source, options: options ?? ({} as Options) };
  },
  select<const Option extends string, const Options extends FieldOptions<Option> & ChoiceOptions = {}>(
    choices: readonly Option[],
    options?: Options,
  ): SelectField<Option, Options> {
    return { kind: "select", choices, options: options ?? ({} as Options) };
  },
  /** Several of a fixed list of choices, stored as a list in the choices' order (FIELD-3). */
  multiSelect<const Option extends string, const Options extends FieldOptions<readonly Option[]> & ChoiceOptions = {}>(choices: readonly Option[], options?: Options): MultiSelectField<Option, Options> {
    return { kind: "multiSelect", choices, options: options ?? ({} as Options) };
  },
  /** One choice among what other fields' entries hold: `f.selectFrom({ refs: ["category"], field: "tags" })` (INPUT-1). */
  selectFrom<const Options extends FieldOptions<string> = {}>(from: ChoicesFrom, options?: Options): SelectField<string, Options> {
    return { kind: "select", choices: [], from, options: options ?? ({} as Options) };
  },
  /**
   * Several of what other fields' entries hold, "the tags of the chosen categories" (INPUT-1). A value they no longer
   * hold is kept, and the editor marks it, until someone removes it.
   */
  multiSelectFrom<const Options extends FieldOptions<readonly string[]> = {}>(from: ChoicesFrom, options?: Options): MultiSelectField<string, Options> {
    return { kind: "multiSelect", choices: [], from, options: options ?? ({} as Options) };
  },
  array<Item extends AnyField, const Options extends FieldOptions<readonly FieldStored<Item>[]> = {}>(
    of: Item,
    options?: Options,
  ): ArrayField<Item, Options> {
    return { kind: "array", of, options: options ?? ({} as Options) };
  },
  /**
   * An image: one of the library's assets, or the address of one on another host, with alt text, and its width and
   * height when known (MEDIA-1). A component receives one shape either way: `{ url, alt, width, height, … }`.
   */
  image<const Options extends FieldOptions<StoredImage> & { accept?: string; folder?: FolderRule; narrow?: NarrowRule } = {}>(options?: Options): ImageField<Options> {
    const fields = {
      asset: f.asset({ accept: options?.accept ?? "image/*" }),
      url: f.text({ label: "Address" }),
      alt: f.text({ label: "Alt text" }),
      width: f.number(),
      height: f.number(),
    };
    return { kind: "object", fields, image: true, options: options ?? ({} as Options) };
  },
  /** A file: a library asset of any accepted kind, or an address on another host (MEDIA-4). */
  file<const Options extends FieldOptions<StoredFile> & { accept?: string } = {}>(options?: Options): FileField<Options> {
    const fields = { asset: f.asset(options?.accept ? { accept: options.accept } : {}), url: f.text({ label: "Address" }) };
    return { kind: "object", fields, file: true, options: options ?? ({} as Options) };
  },
  /** A color: a token of one group, or a CSS color of its own, which the editor flags as not in the design system (FIELD-1). */
  color<const Options extends FieldOptions<ColorValue> = {}>(group: string, options?: Options): ColorField<Options> {
    return { kind: "color", group, options: options ?? ({} as Options) };
  },
  object<Shape extends FieldMap, const Options extends FieldOptions<InferStoredFields<Shape>> & { pick?: PickRule } = {}>(
    fields: Shape,
    options?: Options,
  ): ObjectField<Shape, Options> {
    return { kind: "object", fields, options: options ?? ({} as Options) };
  },
  /** A reference to one entry. Pass the type itself for inferred results, or its name for a type declared later. */
  ref<Target extends RefTarget | string, const S, const Options extends RefOptions<Target, S, string>>(
    target: Target,
    options: Options & { select: S },
  ): RefField<Target, S, false, Options> {
    return { kind: "ref", ...single(targetName(target), options.select as LooseSelect), options };
  },
  /** An ordered list of references. */
  refs<Target extends RefTarget | string, const S, const Options extends RefOptions<Target, S, readonly string[]> & { min?: number; max?: number }>(
    target: Target,
    options: Options & { select: S },
  ): RefField<Target, S, true, Options> {
    return { kind: "refs", ...single(targetName(target), options.select as LooseSelect), min: options.min, max: options.max, options };
  },
  /** A reference to one entry of any of several types. `select` holds one projection per type, by type name. */
  refAny<const Targets extends readonly (RefTarget | string)[], const S, const Options extends FieldOptions<string> & { select: S & PolySelect<Targets, S> }>(
    targets: Targets,
    options: Options & { select: S },
  ): PolyRefField<Targets, S, false, Options> {
    return { kind: "ref", ...several(targets, options.select as Record<string, LooseSelect>), options };
  },
  /** An ordered list of references, each to an entry of any of several types. */
  refsAny<
    const Targets extends readonly (RefTarget | string)[],
    const S,
    const Options extends FieldOptions<readonly string[]> & { select: S & PolySelect<Targets, S>; min?: number; max?: number },
  >(targets: Targets, options: Options & { select: S }): PolyRefField<Targets, S, true, Options> {
    return { kind: "refs", ...several(targets, options.select as Record<string, LooseSelect>), min: options.min, max: options.max, options };
  },
  /**
   * A list of entries found by a query, for a component prop. Nothing is stored for it: the query runs with the page,
   * in the page's one statement, filtered by the block's other props, the URL or the page's fields.
   */
  query<Target extends RefTarget | string, const S>(
    target: Target,
    options: {
      select: S & SelectFor<Target, S>;
      where?: (Target extends RefTarget ? { [K in keyof Target["fields"] | "id"]?: QueryCondition } : Record<string, QueryCondition>) & { $or?: readonly QueryWhere[]; $references?: QueryReferences } & QueryWhere;
      orderBy?: Target extends RefTarget ? { [K in keyof Target["fields"] | "id" | "$publishedAt"]?: "asc" | "desc" } : Record<string, "asc" | "desc">;
      limit: number | { prop: string; default: number; max: number };
      /** The URL parameter that carries the page number, for paginated lists; `more` makes the pages add up ("load more"). */
      page?: { url: string; more?: boolean };
      /** Orders a reader chooses with a URL parameter (`?sort=newest`), by name. An unknown or missing value means `default`. */
      sort?: { url: string; options: Record<string, Target extends RefTarget ? { [K in keyof Target["fields"] | "id"]?: "asc" | "desc" } : Record<string, "asc" | "desc">>; default: string };
      /** Words to find in the entries' text, with full-text search (as `cms.find`'s `search`): from the URL (`?q=`) or a prop. */
      search?: { url: string; needed?: boolean } | { prop: string };
      tiers?: readonly QueryWhere[];
      /** More URL parameters the component reads beside the list, such as a form's other fields. The page is cached by them. */
      params?: readonly string[];
      /** How stale the list may be ("1h"): nothing that joins, leaves or changes in it purges a page, which is kept no longer than this (FRESH-2). */
      tolerance?: Duration;
    },
  ): QueryField<Target, S> {
    return {
      kind: "query",
      options: { required: true },
      query: {
        target: targetName(target),
        targets: [targetName(target)],
        byType: {},
        types: undefined,
        tiers: options.tiers ?? [],
        select: options.select as LooseSelect,
        where: (options.where ?? {}) as QueryWhere,
        orderBy: (options.orderBy ?? {}) as Record<string, "asc" | "desc">,
        limit: options.limit,
        pageParam: options.page?.url,
        ...(options.page?.more ? { pageMore: true } : {}),
        sort: options.sort ? { param: options.sort.url, options: options.sort.options as Record<string, Record<string, "asc" | "desc">>, default: options.sort.default } : undefined,
        search: options.search,
        params: options.params,
        ...(options.tolerance !== undefined ? { tolerance: options.tolerance } : {}),
      },
    };
  },
  /**
   * A list of entries of several types, found by one query: each must have the fields it selects, filters on and sorts
   * by, except those in `byType`. `types` narrows it to the types a list prop names. `$publishedAt` sorts by when an
   * entry was last published, whatever its type.
   */
  queryAny<const S>(
    targets: readonly string[],
    options: {
      select: S & LooseSelect;
      /** More fields to read from one of the types, which the others don't have. */
      selectByType?: Record<string, LooseSelect>;
      where?: QueryWhere;
      byType?: Record<string, QueryWhere>;
      types?: { prop: string };
      tiers?: readonly QueryWhere[];
      orderBy?: Record<string, "asc" | "desc">;
      limit: number | { prop: string; default: number; max: number };
      /** The URL parameter that carries the page number; `more` makes the pages add up ("load more"). */
      page?: { url: string; more?: boolean };
      /** Words to find in the entries' text (`?query=`), in every type it reads; with no order, best matches first. */
      search?: { url: string; needed?: boolean } | { prop: string };
      /** How stale the list may be ("1h"): nothing that joins, leaves or changes in it purges a page, which is kept no longer than this (FRESH-2). */
      tolerance?: Duration;
    },
  ): QueryField<string, S> {
    return {
      kind: "query",
      options: { required: true },
      query: {
        target: targets[0] ?? "",
        targets,
        byType: options.byType ?? {},
        types: options.types,
        tiers: options.tiers ?? [],
        select: options.select as LooseSelect,
        selectByType: options.selectByType,
        where: options.where ?? {},
        orderBy: options.orderBy ?? {},
        limit: options.limit,
        pageParam: options.page?.url,
        ...(options.page?.more ? { pageMore: true } : {}),
        sort: undefined,
        search: options.search,
        ...(options.tolerance !== undefined ? { tolerance: options.tolerance } : {}),
      },
    };
  },
  /** A query the page type declares, read by this prop: one result for the page, however many blocks show it (NEEDS-2). */
  pageQuery(name: string): PageQueryField {
    return { kind: "pageQuery", pageQuery: name, options: { required: true } };
  },
  /** An image or file from the asset library. */
  asset<const Options extends FieldOptions<string> & { accept?: string } = {}>(
    options?: Options,
  ): Field<"ref", AssetValue, Options, string> & RefShape & { accept?: string } {
    return { kind: "ref", ...single(ASSET_TYPE, assetSelect), accept: options?.accept, options: options ?? ({} as Options) };
  },
  /** A block tree. */
  blocks<const Options extends FieldOptions<Block[]> & { allow?: readonly string[] } = {}>(options?: Options): BlocksField<Options> {
    return { kind: "blocks", allow: options?.allow, options: options ?? ({} as Options) };
  },
  /** A design token from one group, stored by name. */
  token<const Options extends FieldOptions<TokenRef> = {}>(group: string, options?: Options): TokenField<Options> {
    return { kind: "token", group, options: options ?? ({} as Options) };
  },
};

export const isRef = (field: AnyField): field is AnyField & RefShape => field.kind === "ref" || field.kind === "refs";
export const fieldsOf = (field: AnyField): FieldMap | undefined =>
  field.kind === "object" ? (field as unknown as { fields: FieldMap }).fields : undefined;
export const itemOf = (field: AnyField): AnyField | undefined =>
  field.kind === "array" ? (field as unknown as { of: AnyField }).of : undefined;

/** Fills in declared defaults for missing values. Nested objects and arrays are filled recursively. */
export function applyDefaults(fields: FieldMap, value: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(fields)) {
    const filled = fillField(field, value[name]);
    if (filled !== undefined) out[name] = filled;
  }
  return out;
}

function fillField(field: AnyField, value: unknown): unknown {
  const current = value === undefined ? field.options.default : value;
  if (current === undefined || current === null) return current;
  const nested = fieldsOf(field);
  if (nested && typeof current === "object") return applyDefaults(nested, current as Record<string, unknown>);
  const item = itemOf(field);
  if (item && Array.isArray(current)) return current.map((entry) => fillField(item, entry));
  return current;
}

/** What two selects ask for together. A nested select wins over `true`, and nested ones are joined. */
function unionSelect(a: LooseSelect, b: LooseSelect): LooseSelect {
  const out: Record<string, unknown> = { ...a };
  for (const [name, value] of Object.entries(b)) {
    const had = out[name];
    const nested = (given: unknown): given is LooseSelect => typeof given === "object" && given !== null;
    out[name] = nested(had) && nested(value) ? unionSelect(had, value) : nested(had) ? had : value;
  }
  return out as LooseSelect;
}

function needAt(field: AnyField, path: readonly string[], select: LooseSelect): AnyField {
  const item = itemOf(field);
  if (item) return { ...field, of: needAt(item, path, select) } as AnyField;
  if (path.length === 0) {
    if (!isRef(field) || field.targets.length !== 1) return field;
    const merged = unionSelect(field.select, select);
    return { ...field, select: merged, selects: { [field.target]: merged }, options: { ...field.options, select: merged } } as AnyField;
  }
  const nested = fieldsOf(field);
  const [head, ...rest] = path;
  if (!nested || head === undefined || !nested[head]) return field;
  return { ...field, fields: { ...nested, [head]: needAt(nested[head], rest, select) } } as AnyField;
}

/**
 * A field with data needs added to the references inside it (SAFE-11): each a select, by the path from the field to
 * its reference ("" for the field itself, "reference" for an object's field; a list is passed through). The importer
 * wraps a field `import.config.ts` gives with the needs its catalogue has for that place.
 */
export function withNeeds<F extends AnyField>(field: F, needs: Readonly<Record<string, LooseSelect>>): F {
  let out: AnyField = field;
  for (const [path, select] of Object.entries(needs)) out = needAt(out, path === "" ? [] : path.split("."), select);
  return out as F;
}

/** The paths from a field to the references inside it, as `withNeeds` takes them. */
export function refPaths(field: AnyField, prefix = ""): string[] {
  const item = itemOf(field);
  if (item) return refPaths(item, prefix);
  if (isRef(field)) return [prefix];
  return Object.entries(fieldsOf(field) ?? {}).flatMap(([name, inner]) => refPaths(inner, prefix ? `${prefix}.${name}` : name));
}

/**
 * A marked element's field path, as `editable()` writes it: "title", or into a list and an object, "links.0.label"
 * (INLINE-2). A segment of digits is an index.
 */
export const parseFieldPath = (path: string): (string | number)[] => path.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part));

/** The field at a path through a set of fields: an index steps into a list, a name into an object. */
export function fieldAtPath(fields: Readonly<Record<string, AnyField>>, path: readonly (string | number)[]): AnyField | undefined {
  let field: AnyField | undefined = typeof path[0] === "string" ? fields[path[0]] : undefined;
  for (const step of path.slice(1)) {
    if (field?.kind === "array" && typeof step === "number") field = (field as unknown as { of: AnyField }).of;
    else if (field?.kind === "object" && typeof step === "string") field = (field as unknown as { fields: Record<string, AnyField> }).fields[step];
    else return undefined;
  }
  return field;
}
