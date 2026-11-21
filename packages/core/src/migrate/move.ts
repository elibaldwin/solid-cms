import { ENTRIES, PROVENANCE, REDIRECTS, REFS, SCHEDULE, VERSIONS, columnName, literal, quote, tableName } from "../schema/names";

/** One entry to move: SQL that yields its id now (a subquery, say; nothing to move when it yields null), its type, and its new id. */
export interface EntryMove {
  from: string;
  type: string;
  to: string;
}

/**
 * The statements that move entries to new ids inside a migration (LAYOUT-2), keeping their rows in both stages,
 * versions, references both ways, schedule, provenance and redirects. `pointers` are the reference fields that
 * may hold an old id, as [type, field]; they are pointed at the new one. An entry already at a new id is replaced.
 * The old ids are read once, before anything moves, so `from` may read a column a later statement drops.
 */
export function moveEntriesSql(moves: readonly EntryMove[], pointers: readonly (readonly [string, string])[] = []): string[] {
  if (moves.length === 0) return [];
  const map = "cms_entry_moves";
  const each = (table: string, column: string) => `update ${quote(table)} t set ${quote(column)} = m.to_id from ${map} m where t.${quote(column)} = m.from_id`;
  return [
    `create temporary table ${map} (from_id text not null, to_id text not null, type text not null) on commit drop`,
    `insert into ${map} select from_id, to_id, type from (${moves.map((move) => `select (${move.from})::text as from_id, ${literal(move.to)}::text as to_id, ${literal(move.type)}::text as type`).join(" union all ")}) m where from_id is not null and from_id <> to_id`,
    `delete from ${ENTRIES} where id in (select to_id from ${map})`,
    `insert into ${ENTRIES} (id, type, created_at, updated_at, published_at) select m.to_id, e.type, e.created_at, e.updated_at, e.published_at from ${ENTRIES} e join ${map} m on e.id = m.from_id`,
    ...[...new Set(moves.map((move) => move.type))].map((type) => each(tableName(type), "entry_id")),
    each(VERSIONS, "entry_id"),
    each(REFS, "source_id"),
    each(REFS, "target_id"),
    each(SCHEDULE, "entry_id"),
    each(PROVENANCE, "entry_id"),
    each(REDIRECTS, "target_id"),
    ...pointers.map(([type, field]) => each(tableName(type), columnName(field))),
    `delete from ${ENTRIES} where id in (select from_id from ${map})`,
  ];
}
