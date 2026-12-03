import { sql } from "drizzle-orm";
import { boolean, check, date, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, type PgColumnBuilderBase } from "drizzle-orm/pg-core";
import { ENTRIES, FOLDERS, PREFS, PROVENANCE, PURGE_TARGETS, PURGES, REDIRECTS, REFS, SCHEDULE, VERSIONS, type ColumnType, type TableModel } from "../schema/names";

/** Constraint and index names, as drizzle-kit derives them. Renames have to move these by hand. */
export const pkName = (table: string) => `${table}_entry_id_stage_pk`;
export const fkName = (table: string, column: string) => `${table}_${column}_${ENTRIES}_id_fk`;
export const indexName = (table: string, column: string) => `${table}_${column}_idx`;

/**
 * Builds the Drizzle tables for a set of content types. Used for schema diffing only; queries are written by hand.
 * `system` is the version of the built-in tables to include: 0 for none, 2 adds per-user preferences,
 * 3 adds redirects and an index on every page type's path, 4 adds scheduled publishing. 5 adds a full-text search
 * column to content tables, which the migration planner writes itself (see `searchStatements`). 6 marked a version
 * that an import wrote (`origin`). 7 drops that, since an import writes no versions, and adds import provenance. 8 adds
 * the time a scheduled change was claimed, so that one whose publish never finished is tried again. 9 adds a version's
 * kind: a discarded draft, or a draft a restore replaced, is kept as a version too (UNDO-2, UNDO-3). 10 lets a person
 * register a redirect (REDIR-1): to a page or to an address, with who or what made it. 11 adds trigram indexes on every
 * page type's title and path, so the editor's lists find words inside them without reading every page (FILTER-7). 12 keeps
 * the asset library's folders as things of their own, so an empty one stays (ASSET-10). 13 changes no table: applying it
 * clears the drafts that equal their published version (CHANGED-4). 14 keeps an entry's time from before its
 * draft, so a draft taken back to what is published leaves the time as it was (CHANGED-6). 15 indexes every page type's
 * address by its parts, the tree's order a page type's list opens in (TYPES-2, TABLE-9). 16 indexes every list of plain
 * values (tags, a multi-select) for hasAny and hasAll, as the filter writes it, so a list by tag doesn't read every row (READ-2).
 * 17 keeps the tags waiting to be purged at a CDN, and each purge target's rate and failures, so a restart loses none (PURGE-2).
 */
export function buildTables(models: readonly TableModel[], system: number): Record<string, unknown> {
  if (system < 1) return {};
  const entries = pgTable(
    ENTRIES,
    {
      id: text("id").primaryKey(),
      type: text("type").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
      publishedAt: timestamp("published_at", { withTimezone: true }),
      ...(system >= 14 ? { draftBase: timestamp("draft_base", { withTimezone: true }) } : {}),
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
  const versions = pgTable(
    VERSIONS,
    {
      entryId: text("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
      version: integer("version").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
      migration: text("migration"),
      data: jsonb("data").notNull(),
      // "import" for a version an import wrote; empty for one published here.
      ...(system === 6 ? { origin: text("origin") } : {}),
      // Empty for a published version; "discarded" or "replaced" for a draft kept as one.
      ...(system >= 9 ? { kind: text("kind") } : {}),
    },
    (table) => [primaryKey({ columns: [table.entryId, table.version] })],
  );

  const column = (name: string, type: ColumnType): PgColumnBuilderBase => {
    if (type === "ref") return text(name).references(() => entries.id, { onDelete: "restrict" });
    if (type === "float8") return doublePrecision(name);
    if (type === "boolean") return boolean(name);
    if (type === "date") return date(name, { mode: "string" });
    if (type === "timestamptz") return timestamp(name, { withTimezone: true, mode: "string" });
    if (type === "jsonb") return jsonb(name);
    return text(name);
  };

  const tables: Record<string, unknown> = { entries, refs, versions };
  if (system >= 2) {
    // What each editor user chose for themselves: theme, saved viewports and the like. Users aren't entries.
    tables.prefs = pgTable(
      PREFS,
      { userId: text("user_id").notNull(), key: text("key").notNull(), value: jsonb("value").notNull() },
      (table) => [primaryKey({ columns: [table.userId, table.key] })],
    );
  }
  if (system >= 3) {
    // Where a page used to be published. It points at the page, not at a path, so it follows the page wherever it goes next.
    if (system < 10) {
      tables.redirects = pgTable(REDIRECTS, {
        path: text("path").primaryKey(),
        targetId: text("target_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
      });
    } else {
      // To a page (target_id) or to an address (to_url), never both. made_by is "person", "import" or "move".
      tables.redirects = pgTable(
        REDIRECTS,
        {
          path: text("path").primaryKey(),
          targetId: text("target_id").references(() => entries.id, { onDelete: "cascade" }),
          toUrl: text("to_url"),
          madeBy: text("made_by").notNull().default("person"),
          createdBy: text("created_by"),
          createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        },
        (table) => [index(`${REDIRECTS}_target_idx`).on(table.targetId), check(`${REDIRECTS}_one_target`, sql`(${table.targetId} is null) <> (${table.toUrl} is null)`)],
      );
    }
  }
  if (system >= 4) {
    // Publish and unpublish at a set time, run by the host's scheduler. A failed one stays, with why, until removed.
    tables.schedule = pgTable(
      SCHEDULE,
      {
        id: text("id").primaryKey(),
        entryId: text("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
        action: text("action").notNull(),
        at: timestamp("at", { withTimezone: true }).notNull(),
        createdBy: text("created_by"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        error: text("error"),
        ...(system >= 8 ? { claimedAt: timestamp("claimed_at", { withTimezone: true }) } : {}),
      },
      (table) => [index(`${SCHEDULE}_at_idx`).on(table.at)],
    );
  }
  if (system >= 7) {
    // One row per imported entry: its source, that source's revision, a hash of what the import made of it, and the
    // entry's own revision just after the import wrote it. A revision that moved on since means it was edited here.
    tables.provenance = pgTable(
      PROVENANCE,
      {
        entryId: text("entry_id").primaryKey().references(() => entries.id, { onDelete: "cascade" }),
        source: text("source").notNull(),
        sourceId: text("source_id").notNull(),
        sourceRevision: text("source_revision"),
        hash: text("hash").notNull(),
        revision: text("revision").notNull(),
        importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
      },
      (table) => [index(`${PROVENANCE}_source_idx`).on(table.source)],
    );
  }
  if (system >= 12) {
    // A folder is a path. An asset is filed under one by its own folder field, which these rows don't replace.
    tables.folders = pgTable(FOLDERS, { path: text("path").primaryKey(), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow() });
  }
  if (system >= 17) {
    // A tag waiting to go to a target, or "*" for everything. A sender claims rows while it calls, and deletes them after.
    tables.purges = pgTable(
      PURGES,
      {
        target: text("target").notNull(),
        tag: text("tag").notNull(),
        queuedAt: timestamp("queued_at", { withTimezone: true }).notNull(),
        claim: text("claim"),
        claimedAt: timestamp("claimed_at", { withTimezone: true }),
      },
      (table) => [primaryKey({ columns: [table.target, table.tag] }), index(`${PURGES}_queued_idx`).on(table.target, table.queuedAt)],
    );
    tables.purgeTargets = pgTable(PURGE_TARGETS, {
      target: text("target").primaryKey(),
      tokens: doublePrecision("tokens").notNull(),
      refilledAt: timestamp("refilled_at", { withTimezone: true }).notNull(),
      failures: integer("failures").notNull().default(0),
      nextAt: timestamp("next_at", { withTimezone: true }),
      failingSince: timestamp("failing_since", { withTimezone: true }),
      reported: boolean("reported").notNull().default(false),
    });
  }
  for (const model of models) {
    // A page type is read by path on every request.
    const isPage = system >= 3 && model.columns.some((col) => col.field === "path") && model.columns.some((col) => col.field === "blocks");
    const columns: Record<string, PgColumnBuilderBase> = {
      entryId: text("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
      stage: text("stage").notNull(),
    };
    for (const col of model.columns) columns[`f_${col.field}`] = column(col.name, col.type);
    tables[model.table] = pgTable(model.table, columns, (table) => [
      primaryKey({ name: pkName(model.table), columns: [table.entryId!, table.stage!] }),
      ...model.columns.filter((col) => col.type === "ref").map((col) => index(indexName(model.table, col.name)).on(table[`f_${col.field}`]!)),
      ...(isPage ? [index(indexName(model.table, "path")).on(table.f_path!)] : []),
      ...(isPage && system >= 11
        ? model.columns.filter((col) => (col.field === "title" || col.field === "path") && col.type === "text").map((col) => index(indexName(model.table, `${col.name}_trgm`)).using("gin", table[`f_${col.field}`]!.op("gin_trgm_ops")))
        : []),
      // A page type's list is in the tree's order, by its address's parts (TYPES-2, TABLE-9).
      ...(isPage && system >= 15 ? [index(indexName(model.table, "path_tree")).on(sql`string_to_array(${table.f_path!}, '/')`)] : []),
      ...(system >= 16 ? model.columns.filter((col) => col.list).map((col) => index(indexName(model.table, `${col.name}_list`)).using("gin", sql`coalesce(${table[`f_${col.field}`]!}, '[]'::jsonb)`)) : []),
    ]);
  }
  return tables;
}
