import { f, type FieldMap } from "./fields";

export interface TypeDef<Name extends string = string, Fields extends FieldMap = FieldMap> {
  readonly name: Name;
  readonly fields: Fields;
  /** At most one entry of this type exists. */
  readonly singleton: boolean;
  /** The type's previous name. Makes the next migration a rename instead of a drop and a create. */
  readonly renamedFrom?: string;
}

export function type<const Name extends string, Fields extends FieldMap>(
  name: Name,
  fields: Fields,
  options: { singleton?: boolean; renamedFrom?: string } = {},
): TypeDef<Name, Fields> {
  return { name, fields, singleton: options.singleton ?? false, renamedFrom: options.renamedFrom };
}

/** The built-in type behind asset fields. */
export const assetType = type("asset", {
  url: f.text({ required: true }),
  mime: f.text(),
  width: f.number(),
  height: f.number(),
  alt: f.text(),
});
