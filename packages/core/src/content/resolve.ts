import type { CmsConfig } from "../schema/config";
import { visitRefs } from "../storage/refs";

/** Resolved reference data by content path, e.g. "blocks/b3/product". Each path holds a list, in order. */
export type ResolvedRefs = Record<string, unknown[]>;

export interface ResolvedRow {
  path: string;
  position: number;
  data: unknown;
}

export function groupResolved(rows: readonly ResolvedRow[]): ResolvedRefs {
  const grouped: ResolvedRefs = {};
  for (const row of rows) {
    const list = (grouped[row.path] ??= []);
    if (row.data !== null) list.push(row.data);
  }
  return grouped;
}

/** What a component receives in place of a stored reference, list of references or link. */
export function resolvedValue(kind: "ref" | "refs" | "link", stored: unknown, found: readonly unknown[] = []): unknown {
  if (kind === "refs") return [...found];
  if (kind === "ref") return found[0] ?? null;
  const link = stored as { type?: string; url?: string };
  if (link.type === "internal") return { ...link, href: (found[0] as { path?: string } | undefined)?.path ?? null };
  return { ...link, href: link.url ?? null };
}

/** Replaces every stored reference in `data` with its resolved value, in place. */
export function applyResolved(config: Pick<CmsConfig, "types" | "components">, typeName: string, data: Record<string, unknown>, resolved: ResolvedRefs): void {
  visitRefs(config, typeName, data, ({ kind, path, value, replace }) => replace(resolvedValue(kind, value, resolved[path])));
}
