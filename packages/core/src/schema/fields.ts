export interface FieldOptions<Value> {
  required?: boolean;
  default?: Value;
  help?: string;
}

export interface Field<Kind extends string = string, Value = unknown, Options extends FieldOptions<unknown> = FieldOptions<Value>> {
  readonly kind: Kind;
  readonly options: Options;
  /** Type-level only. */
  readonly _value?: Value;
}

export type AnyField = Field<string, any, any>;
export type FieldMap = Record<string, AnyField>;

type Present<Options> = Options extends { required: true } ? true : Options extends { default: {} | null } ? true : false;

/** A field's value type, ignoring whether it may be absent. */
export type FieldValue<F> = F extends Field<string, infer Value, infer _Options> ? Value : never;

/** The value a field yields once defaults are applied. */
export type InferField<F> =
  F extends Field<string, infer Value, infer Options> ? (Present<Options> extends true ? Value : Value | undefined) : never;

type OptionalKeys<S extends FieldMap> = { [K in keyof S]: undefined extends InferField<S[K]> ? K : never }[keyof S];

export type InferFields<S extends FieldMap> = { [K in Exclude<keyof S, OptionalKeys<S>>]: InferField<S[K]> } & {
  [K in OptionalKeys<S>]?: InferField<S[K]>;
};

export interface RichTextMark {
  type: "bold" | "italic" | "code" | "link";
  href?: string;
}
export interface RichTextText {
  type: "text";
  text: string;
  marks?: RichTextMark[];
}
export interface RichTextBlock {
  type: "paragraph" | "heading";
  level?: 1 | 2 | 3 | 4;
  content: RichTextText[];
}
export interface RichTextDoc {
  type: "doc";
  content: RichTextBlock[];
}

export interface SelectField<Option extends string, Options extends FieldOptions<Option>> extends Field<"select", Option, Options> {
  readonly choices: readonly Option[];
}
export interface ArrayField<Item extends AnyField, Options extends FieldOptions<readonly FieldValue<Item>[]>>
  extends Field<"array", FieldValue<Item>[], Options> {
  readonly of: Item;
}
export interface ObjectField<Shape extends FieldMap, Options extends FieldOptions<InferFields<Shape>>>
  extends Field<"object", InferFields<Shape>, Options> {
  readonly fields: Shape;
}

function scalar<Kind extends string, Value>(kind: Kind) {
  return <const Options extends FieldOptions<Value> = {}>(options?: Options): Field<Kind, Value, Options> => ({
    kind,
    options: options ?? ({} as Options),
  });
}

export const f = {
  text: scalar<"text", string>("text"),
  richText: scalar<"richText", RichTextDoc>("richText"),
  number: scalar<"number", number>("number"),
  boolean: scalar<"boolean", boolean>("boolean"),
  json: scalar<"json", unknown>("json"),
  select<const Option extends string, const Options extends FieldOptions<Option> = {}>(
    choices: readonly Option[],
    options?: Options,
  ): SelectField<Option, Options> {
    return { kind: "select", choices, options: options ?? ({} as Options) };
  },
  array<Item extends AnyField, const Options extends FieldOptions<readonly FieldValue<Item>[]> = {}>(
    of: Item,
    options?: Options,
  ): ArrayField<Item, Options> {
    return { kind: "array", of, options: options ?? ({} as Options) };
  },
  object<Shape extends FieldMap, const Options extends FieldOptions<InferFields<Shape>> = {}>(
    fields: Shape,
    options?: Options,
  ): ObjectField<Shape, Options> {
    return { kind: "object", fields, options: options ?? ({} as Options) };
  },
};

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
  if (field.kind === "object" && typeof current === "object") {
    return applyDefaults((field as ObjectField<FieldMap, {}>).fields, current as Record<string, unknown>);
  }
  if (field.kind === "array" && Array.isArray(current)) {
    const of = (field as ArrayField<AnyField, {}>).of;
    return current.map((item) => fillField(of, item));
  }
  return current;
}
