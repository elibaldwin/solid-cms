import type { Block } from "../content/blocks";

export interface FieldOptions<Stored> {
  required?: boolean;
  default?: Stored;
  help?: string;
  /** The field's previous name. Makes the next migration a rename instead of a drop and an add. */
  renamedFrom?: string;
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

// Rich text is stored in ProseMirror's JSON shape, so a ProseMirror or TipTap editor can read and write it as is.
export interface RichTextMark {
  type: "bold" | "italic" | "code" | "link";
  attrs?: { href?: string };
}
export interface RichTextText {
  type: "text";
  text: string;
  marks?: RichTextMark[];
}
export interface RichTextBlock {
  type: "paragraph" | "heading";
  attrs?: { level?: number };
  content?: RichTextText[];
}
export interface RichTextDoc {
  type: "doc";
  content: RichTextBlock[];
}

export type LinkValue = { type: "external"; url: string } | { type: "internal"; ref: string };
/** A link as components receive it. `href` is null when an internal target has no readable page. */
export type ResolvedLink = LinkValue & { href: string | null };
export interface TokenRef {
  token: string;
}

export interface SelectField<Option extends string, Options extends FieldOptions<Option>> extends Field<"select", Option, Options> {
  readonly choices: readonly Option[];
}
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
  [field: string]: true | LooseSelect;
}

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
  /** Name of the target content type. */
  readonly target: string;
  readonly select: LooseSelect;
  readonly min?: number;
  readonly max?: number;
  /** Type-level only. */
  readonly _target?: Target;
  readonly _select?: S;
  readonly _many?: Many;
}

function scalar<Kind extends string, Value>(kind: Kind) {
  return <const Options extends FieldOptions<Value> = {}>(options?: Options): Field<Kind, Value, Options> => ({
    kind,
    options: options ?? ({} as Options),
  });
}

const targetName = (target: RefTarget | string) => (typeof target === "string" ? target : target.name);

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
type RefOptions<Target, S, Stored> = FieldOptions<Stored> & { select: S & SelectFor<Target, S> };

export const ASSET_TYPE = "asset";
const assetSelect = { url: true, width: true, height: true, alt: true } as const;
/** What an asset field yields. */
export interface AssetValue {
  id: string;
  type: "asset";
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

export const f = {
  text: scalar<"text", string>("text"),
  richText: scalar<"richText", RichTextDoc>("richText"),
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
  select<const Option extends string, const Options extends FieldOptions<Option> = {}>(
    choices: readonly Option[],
    options?: Options,
  ): SelectField<Option, Options> {
    return { kind: "select", choices, options: options ?? ({} as Options) };
  },
  array<Item extends AnyField, const Options extends FieldOptions<readonly FieldStored<Item>[]> = {}>(
    of: Item,
    options?: Options,
  ): ArrayField<Item, Options> {
    return { kind: "array", of, options: options ?? ({} as Options) };
  },
  object<Shape extends FieldMap, const Options extends FieldOptions<InferStoredFields<Shape>> = {}>(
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
    return { kind: "ref", target: targetName(target), select: options.select as LooseSelect, options };
  },
  /** An ordered list of references. */
  refs<Target extends RefTarget | string, const S, const Options extends RefOptions<Target, S, readonly string[]> & { min?: number; max?: number }>(
    target: Target,
    options: Options & { select: S },
  ): RefField<Target, S, true, Options> {
    return { kind: "refs", target: targetName(target), select: options.select as LooseSelect, min: options.min, max: options.max, options };
  },
  /** An image or file from the asset library. */
  asset<const Options extends FieldOptions<string> & { accept?: string } = {}>(
    options?: Options,
  ): Field<"ref", AssetValue, Options, string> & { target: string; select: LooseSelect; accept?: string } {
    return { kind: "ref", target: ASSET_TYPE, select: assetSelect, accept: options?.accept, options: options ?? ({} as Options) };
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

export const isRef = (field: AnyField): field is AnyField & { target: string; select: LooseSelect; min?: number; max?: number } =>
  field.kind === "ref" || field.kind === "refs";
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
