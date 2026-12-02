import type { CmsConfig } from "../schema/config";
import type { CodePageDef } from "../schema/code-pages";
import type { RichTextDoc } from "../schema/fields";
import { visitRefs, visitRich, visitValue } from "./refs";

/** Resolved reference data by content path, e.g. "blocks/b3/product". Each path holds a list, in order. */
export type ResolvedRefs = Record<string, unknown[]>;

export interface ResolvedRow {
  path: string;
  position: number;
  data: unknown;
}

/**
 * Removes null-valued keys, recursively. SQL has no "absent", so an unset field comes back as null;
 * the inferred types say such a field is optional, and this makes the data agree with them.
 */
export function stripNulls<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripNulls) as T;
  if (typeof value !== "object" || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) if (item !== null) out[key] = stripNulls(item);
  return out as T;
}

export function groupResolved(rows: readonly ResolvedRow[]): ResolvedRefs {
  const grouped: ResolvedRefs = {};
  for (const row of rows) {
    const list = (grouped[row.path] ??= []);
    if (row.data !== null) list.push(stripNulls(row.data));
  }
  return grouped;
}

/** What a component receives in place of a stored reference, list of references or link. */
export function resolvedValue(kind: "ref" | "refs" | "link" | "external", stored: unknown, found: readonly unknown[] = [], codePages?: ReadonlyMap<string, CodePageDef>): unknown {
  // An external id is resolved by its source, after the database's references: until then it stays the id.
  if (kind === "external") return found.length > 0 ? found[0] : stored;
  if (kind === "refs") return [...found];
  if (kind === "ref") return found[0];
  const link = stored as { type?: string; url?: string; page?: string };
  if (link.type === "code") return { ...link, href: codePages?.get(link.page ?? "")?.address ?? null };
  if (link.type === "internal") return { ...link, href: (found[0] as { path?: string } | undefined)?.path ?? null };
  return { ...link, href: link.url ?? null };
}

/** Replaces every stored reference in `data` with its resolved value, in place. */
export function applyResolved(config: Pick<CmsConfig, "types" | "components"> & Partial<Pick<CmsConfig, "codePages">>, typeName: string, data: Record<string, unknown>, resolved: ResolvedRefs): void {
  visitRefs(config, typeName, data, ({ kind, path, value, replace }) => replace(resolvedValue(kind, value, resolved[path], config.codePages)));
}

type Config = Pick<CmsConfig, "types" | "components"> & Partial<Pick<CmsConfig, "codePages">>;

/** A copy of a rich text document with its links, images and embedded blocks' references resolved. The preview uses it. */
export function resolveRichText(config: Config, doc: RichTextDoc, path: string, resolved: ResolvedRefs): RichTextDoc {
  const copy = JSON.parse(JSON.stringify(doc)) as RichTextDoc;
  if (!Array.isArray(copy.content)) return copy;
  visitRich(config, copy, path, ({ kind, path: at, value, replace }) => replace(resolvedValue(kind, value, resolved[at], config.codePages)));
  return copy;
}

interface RichWrapper {
  $rich: unknown;
  type: string;
  field: string;
  refs: ResolvedRow[];
}
const isWrapper = (value: object): value is RichWrapper => "$rich" in value && Array.isArray((value as RichWrapper).refs);

/**
 * Replaces every `{ $rich, type, field, refs }` the planner returned for a field of a projected entry that has
 * references inside it (rich text, a link, a list of links) with the value itself, those references resolved.
 * Works in place and returns the value.
 */
export function unwrapRich<T>(config: Config, value: T): T {
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index++) value[index] = unwrapRich(config, value[index]);
    return value;
  }
  if (typeof value !== "object" || value === null) return value;
  if (isWrapper(value)) {
    const grouped = groupResolved(value.refs);
    return visitValue(config, value.type, value.field, value.$rich, ({ kind, path, value: stored, replace }) => replace(resolvedValue(kind, stored, grouped[path], config.codePages))) as T;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) record[key] = unwrapRich(config, record[key]);
  return value;
}
