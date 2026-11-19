import { f, type FieldMap } from "./fields";

export interface TypeDef<Name extends string = string, Fields extends FieldMap = FieldMap> {
  readonly name: Name;
  readonly fields: Fields;
  /** At most one entry of this type exists. */
  readonly singleton: boolean;
  /** The type's previous name. Makes the next migration a rename instead of a drop and a create. */
  readonly renamedFrom?: string;
  /** What the editor calls one entry of this type. Defaults to the name in words. */
  readonly label?: string;
}

export function type<const Name extends string, Fields extends FieldMap>(
  name: Name,
  fields: Fields,
  options: { singleton?: boolean; renamedFrom?: string; label?: string } = {},
): TypeDef<Name, Fields> {
  return { name, fields, singleton: options.singleton ?? false, renamedFrom: options.renamedFrom, ...(options.label ? { label: options.label } : {}) };
}

/**
 * The built-in type behind asset fields. An uploaded file has a `storageKey`; an asset can also be just a URL.
 * The focal point is the part of an image that crops keep in view, as fractions of its width and height.
 */
export const assetType = type("asset", {
  url: f.text({ required: true, label: "URL" }),
  mime: f.text({ label: "Type" }),
  filename: f.text({ label: "File name" }),
  alt: f.text({ label: "Alt text" }),
  width: f.number(),
  height: f.number(),
  size: f.number({ label: "Size in bytes" }),
  folder: f.text(),
  credit: f.text(),
  license: f.text(),
  focalX: f.number({ label: "Focal point, across" }),
  focalY: f.number({ label: "Focal point, down" }),
  storageKey: f.text({ label: "Storage key" }),
});
