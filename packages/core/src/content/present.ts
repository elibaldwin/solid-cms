import { fieldsOf, isFileField, isImageField, itemOf, type AnyField, type FieldMap } from "../schema/fields";
import { tokenCss } from "../style/styles";

/** Turns one stored value into what a component receives. Today that means token references become CSS `var()` values. */
export function presentValue(field: AnyField, value: unknown): unknown {
  if (value === undefined || value === null) return value;
  if (field.kind === "token") return typeof value === "object" ? tokenCss(value as { token: string }) : value;
  // A color is a token's custom property, or its own CSS color.
  if (field.kind === "color" && typeof value === "object") {
    const color = value as { token?: string; raw?: string };
    return color.token ? tokenCss({ token: color.token }) : color.raw;
  }
  if (isImageField(field) && typeof value === "object") return presentImage(value as Record<string, unknown>);
  if (isFileField(field) && typeof value === "object") return presentFile(value as Record<string, unknown>);
  const item = itemOf(field);
  if (item && Array.isArray(value) && presented(item)) return value.map((entry) => presentValue(item, entry));
  const nested = fieldsOf(field);
  if (nested && typeof value === "object" && presented(field)) return presentProps(nested, value as Record<string, unknown>);
  return value;
}

/**
 * An image as a component receives it, whichever kind it is: the library asset (once resolved) with this place's alt
 * text, or the address of one elsewhere, with its known size. Nothing at all when it is neither.
 */
function presentImage(value: Record<string, unknown>): Record<string, unknown> | undefined {
  const alt = typeof value.alt === "string" && value.alt !== "" ? value.alt : undefined;
  const asset = value.asset;
  if (typeof asset === "object" && asset !== null) return { ...(asset as Record<string, unknown>), ...(alt !== undefined ? { alt } : {}) };
  if (typeof value.url === "string" && value.url !== "") {
    return { url: value.url, remote: true, ...(alt !== undefined ? { alt } : {}), ...(typeof value.width === "number" ? { width: value.width } : {}), ...(typeof value.height === "number" ? { height: value.height } : {}) };
  }
  return undefined;
}

/** A file as a component receives it: the library asset, or an address elsewhere named by its last segment. */
function presentFile(value: Record<string, unknown>): Record<string, unknown> | undefined {
  const named = (url: string) => decodeURIComponent(new URL(url, "http://x").pathname.split("/").at(-1) ?? "") || undefined;
  if (typeof value.asset === "object" && value.asset !== null) {
    const asset = value.asset as Record<string, unknown>;
    const filename = asset.filename ?? (typeof asset.url === "string" ? named(asset.url) : undefined);
    return { ...asset, ...(filename ? { filename } : {}) };
  }
  if (typeof value.url === "string" && value.url !== "") {
    const filename = named(value.url);
    return { url: value.url, remote: true, ...(filename ? { filename } : {}) };
  }
  return undefined;
}

/** Whether a field's value, or one inside it, is presented otherwise than stored: a token, a color, an image or a file. */
const presented = (field: AnyField): boolean => {
  if (field.kind === "token" || field.kind === "color" || isImageField(field) || isFileField(field)) return true;
  const item = itemOf(field);
  return item ? presented(item) : Object.values(fieldsOf(field) ?? {}).some(presented);
};

/** The same for a whole set of props. Values with nothing to present in them are passed through untouched. */
export function presentProps(fields: FieldMap, values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...values };
  for (const [name, field] of Object.entries(fields)) if (name in out) out[name] = presentValue(field, out[name]);
  return out;
}
