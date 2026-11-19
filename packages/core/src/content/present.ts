import { fieldsOf, itemOf, type AnyField, type FieldMap } from "../schema/fields";
import { tokenCss } from "../style/styles";

/** Turns one stored value into what a component receives. Today that means token references become CSS `var()` values. */
export function presentValue(field: AnyField, value: unknown): unknown {
  if (value === undefined || value === null) return value;
  if (field.kind === "token") return typeof value === "object" ? tokenCss(value as { token: string }) : value;
  const item = itemOf(field);
  if (item && Array.isArray(value) && hasTokens(item)) return value.map((entry) => presentValue(item, entry));
  const nested = fieldsOf(field);
  if (nested && typeof value === "object" && hasTokens(field)) return presentProps(nested, value as Record<string, unknown>);
  return value;
}

const hasTokens = (field: AnyField): boolean => {
  if (field.kind === "token") return true;
  const item = itemOf(field);
  return item ? hasTokens(item) : Object.values(fieldsOf(field) ?? {}).some(hasTokens);
};

/** The same for a whole set of props. Values with no tokens in them are passed through untouched. */
export function presentProps(fields: FieldMap, values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...values };
  for (const [name, field] of Object.entries(fields)) if (name in out) out[name] = presentValue(field, out[name]);
  return out;
}
