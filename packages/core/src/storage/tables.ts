import { boolean, date, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, type PgColumnBuilderBase } from "drizzle-orm/pg-core";
import type { CmsConfig } from "../schema/config";
import { ENTRIES, META, REFS, columnsOf, tableName, type ColumnType } from "./names";

/** Builds the Drizzle tables for a config. Used for schema diffing only; queries are written by hand. */
export function buildTables(config: Pick<CmsConfig, "types">) {
  const entries = pgTable(
    ENTRIES,
    {
      id: text("id").primaryKey(),
      type: text("type").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
      publishedAt: timestamp("published_at", { withTimezone: true }),
    },
    (table) => [index(`${ENTRIES}_type_idx`).on(table.type)],
  );
  const refs = pgTable(
    REFS,
    {
      sourceId: text("source_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
      stage: text("stage").notNull(),
      site: text("site").notNull(),
      path: text("path").notNull(),
      position: integer("position").notNull().default(0),
      targetId: text("target_id").notNull().references(() => entries.id, { onDelete: "restrict" }),
    },
    (table) => [primaryKey({ columns: [table.sourceId, table.stage, table.path, table.position] }), index(`${REFS}_target_idx`).on(table.targetId)],
  );
  const meta = pgTable(META, { key: text("key").primaryKey(), value: jsonb("value").notNull() });

  const column = (name: string, type: ColumnType): PgColumnBuilderBase => {
    if (type === "ref") return text(name).references(() => entries.id, { onDelete: "restrict" });
    if (type === "float8") return doublePrecision(name);
    if (type === "boolean") return boolean(name);
    if (type === "date") return date(name, { mode: "string" });
    if (type === "timestamptz") return timestamp(name, { withTimezone: true, mode: "string" });
    if (type === "jsonb") return jsonb(name);
    return text(name);
  };

  const tables: Record<string, unknown> = { entries, refs, meta };
  for (const def of config.types.values()) {
    const name = tableName(def.name);
    const columns: Record<string, PgColumnBuilderBase> = {
      entryId: text("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
      stage: text("stage").notNull(),
    };
    for (const col of columnsOf(def)) columns[`f_${col.field}`] = column(col.name, col.type);
    tables[name] = pgTable(name, columns, (table) => [
      primaryKey({ columns: [table.entryId!, table.stage!] }),
      ...columnsOf(def)
        .filter((col) => col.type === "ref")
        .map((col) => index(`${name}_${col.name}_idx`).on(table[`f_${col.field}`]!)),
    ]);
  }
  return tables;
}
