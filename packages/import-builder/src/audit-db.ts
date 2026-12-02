import type { CmsConfig, Db, FieldMap } from "@cms/core";
import { fieldsOf, itemOf } from "@cms/core";
import { columnName, quote, tableName } from "@cms/core/server";
import type { AuditFacts } from "./audit";

const jsonKey = (name: string) => `"${name.replace(/["\\]/g, "\\$&")}"`;

/** The JSON paths of a field map's choice fields, nested ones too, by "path" (dotted names) and jsonpath. */
function choicePaths(fields: FieldMap, at: string, prefix = ""): [string, string][] {
  return Object.entries(fields).flatMap(([name, field]): [string, string][] => {
    const path = `${at}.${jsonKey(name)}`;
    const own: [string, string][] = (field.kind === "select" || field.kind === "multiSelect") && !(field as { from?: unknown }).from ? [[`${prefix}${name}`, field.kind === "multiSelect" ? `${path}[*]` : path]] : [];
    const inner = fieldsOf(field) ?? (itemOf(field) ? fieldsOf(itemOf(field)!) : undefined);
    return [...own, ...(inner ? choicePaths(inner, path, `${prefix}${name}.`) : [])];
  });
}

const values = (rows: readonly (readonly [string, string])[]) => `(values ${rows.map(([a, b]) => `(${[a, b].map((each) => `'${each.replace(/'/g, "''")}'`).join(", ")})`).join(", ")})`;

/**
 * AUDIT-1: what the content holds, for the audit: blocks per component, in every type's blocks fields, and each value
 * stored in a choice field, in entries' fields and in blocks' props. Both stages are counted.
 */
export async function readAuditFacts(db: Db, config: Pick<CmsConfig, "types" | "components">): Promise<AuditFacts> {
  const blocks: Record<string, number> = {};
  const stored: Record<string, Record<string, number>> = {};
  const add = (key: string, value: string, count: number) => {
    const at = (stored[key] ??= {});
    at[value] = (at[value] ?? 0) + count;
  };
  const props = [...config.components].flatMap(([name, def]) => choicePaths(def.props as FieldMap, "lax $.props").map(([path, json]) => [name, path, json] as const));
  for (const [type, def] of config.types) {
    const table = quote(tableName(type));
    const own = Object.entries(def.fields).flatMap(([name, field]) => choicePaths({ [name]: field }, `lax $`).map(([path, json]): [string, string] => [path, json.replace(`lax $.${jsonKey(name)}`, `lax $.${jsonKey(columnName(name))}`)]));
    if (own.length > 0) {
      const rows = await db.query<{ k: string; v: string; n: number }>(`select s.k, v #>> '{}' as v, count(*)::int as n from ${table} e cross join ${values(own)} s(k, p) cross join lateral jsonb_path_query(to_jsonb(e), s.p::jsonpath) v where jsonb_typeof(v) = 'string' group by 1, 2`);
      for (const row of rows.rows) add(`${type}.${row.k}`, row.v, row.n);
    }
    for (const [name, field] of Object.entries(def.fields)) {
      if (field.kind !== "blocks") continue;
      const column = quote(columnName(name));
      const counted = await db.query<{ c: string; n: number }>(`select b->>'type' as c, count(*)::int as n from ${table} e cross join lateral jsonb_path_query(coalesce(e.${column}, '[]'::jsonb), 'lax $.**') b where jsonb_typeof(b) = 'object' and b ? 'type' and b ? 'id' group by 1`);
      for (const row of counted.rows) blocks[row.c] = (blocks[row.c] ?? 0) + row.n;
      if (props.length === 0) continue;
      const rows = await db.query<{ c: string; k: string; v: string; n: number }>(
        `select s.c, s.k, v #>> '{}' as v, count(*)::int as n from ${table} e cross join lateral jsonb_path_query(coalesce(e.${column}, '[]'::jsonb), 'lax $.**') b join (values ${props.map(([c, k, p]) => `(${[c, k, p].map((each) => `'${each.replace(/'/g, "''")}'`).join(", ")})`).join(", ")}) s(c, k, p) on s.c = b->>'type' cross join lateral jsonb_path_query(b, s.p::jsonpath) v where jsonb_typeof(b) = 'object' and b ? 'id' and jsonb_typeof(v) = 'string' group by 1, 2, 3`,
      );
      for (const row of rows.rows) add(`${row.c}.${row.k}`, row.v, row.n);
    }
  }
  return { blocks, values: stored };
}
