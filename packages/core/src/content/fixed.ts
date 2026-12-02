import type { AnyField, FieldMap } from "../schema/fields";
import type { Issue } from "./validate";

/** How a field is fixed (LOCK-1, LOCK-2): given once when the entry is made, or made by the system. */
export type Fixed = "once" | "system";

export const fixedOf = (field: AnyField): Fixed | undefined => (field.options?.system ? "system" : field.options?.once ? "once" : undefined);

/** The top-level fields of a type that a person can't change once the entry is made. */
export const fixedFields = (fields: FieldMap): [string, Fixed][] =>
  Object.entries(fields).flatMap(([name, field]) => {
    const fixed = fixedOf(field);
    return fixed ? [[name, fixed] as [string, Fixed]] : [];
  });

const empty = (value: unknown) => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);

/** Two stored values that are the same, an unset one however it is written. */
export const sameValue = (a: unknown, b: unknown) => (empty(a) && empty(b)) || JSON.stringify(a) === JSON.stringify(b);

/**
 * What a person's write may not do to fixed fields: give a system field when making an entry (`stored` undefined), or
 * change either kind after. The import and the site's own code don't go through this.
 */
export function fixedIssues(fields: FieldMap, data: Record<string, unknown>, stored: Record<string, unknown> | undefined): Issue[] {
  const issues: Issue[] = [];
  for (const [name, fixed] of fixedFields(fields)) {
    if (stored === undefined) {
      if (fixed === "system" && !sameValue(data[name], fields[name]!.options?.default)) issues.push({ path: name, message: "is filled in by the site" });
    } else if (!sameValue(data[name], stored[name])) issues.push({ path: name, message: "can't be changed after the entry is made" });
  }
  return issues;
}

/** `data` with each fixed field's value taken from `from`, or left out where `from` has none. */
export function withFixed(fields: FieldMap, data: Record<string, unknown>, from: Record<string, unknown> | undefined): Record<string, unknown> {
  const next = { ...data };
  for (const [name] of fixedFields(fields)) {
    if (from && from[name] !== undefined) next[name] = from[name];
    else delete next[name];
  }
  return next;
}
