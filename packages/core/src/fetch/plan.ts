import { expandProjection, refSites, siteProjections, type CmsConfig, type Projection, type RichProjection } from "../schema/config";
import { ASSET_TYPE, assetSelect, type LooseSelect } from "../schema/fields";
import { ENTRIES, REFS, columnsOf, literal, quote, snake, tableName, type Stage } from "../storage/names";
import { ASSET_SITE, LINK_SITE } from "../storage/refs";
import { queriesSql } from "./queries";

type Config = Pick<CmsConfig, "types" | "pages" | "components" | "maxDepth">;

export interface GlobalSelect {
  /** A singleton type, or with `where`, the one entry of a type that matches. */
  type: string;
  select: LooseSelect;
  /** Picks the entry by the value of some of its plain fields: `{ name: "main" }` for the main menu. */
  where?: Readonly<Record<string, string | number | boolean>>;
}

let aliasCounter = 0;
export const nextAlias = () => `t${aliasCounter++}`;
export const resetAliases = () => {
  aliasCounter = 0;
};

/** jsonb_build_object takes at most 100 arguments, so long objects are built in chunks and concatenated. */
function jsonObject(pairs: [key: string, sql: string][]): string {
  const chunks: string[] = [];
  for (let index = 0; index < pairs.length; index += 40) {
    const args = pairs.slice(index, index + 40).map(([key, sql]) => `${literal(key)}, ${sql}`);
    chunks.push(`jsonb_build_object(${args.join(", ")})`);
  }
  return chunks.join(" || ") || "'{}'::jsonb";
}

/** Picks one row of a type for an entry id: the published row, or for drafts the draft row with the published row as fallback. */
export function oneRow(typeName: string, alias: string, idSql: string, stage: Stage, body: string): string {
  const from = `from ${quote(tableName(typeName))} ${alias} where ${alias}.entry_id = ${idSql}`;
  return stage === "published"
    ? `(select ${body} ${from} and ${alias}.stage = 'published')`
    : `(select ${body} ${from} order by (${alias}.stage = 'draft') desc limit 1)`;
}

/**
 * The projected JSON for the entry with a given id. A reference with one target type reads that type's table directly.
 * With several, the entry's type is looked up first and decides which projection applies.
 */
function projectedEntry(variants: Projection[], idSql: string, stage: Stage): string {
  if (variants.length === 1) {
    const alias = nextAlias();
    return oneRow(variants[0]!.type, alias, idSql, stage, projectionObject(variants[0]!, alias, stage));
  }
  const entry = nextAlias();
  const cases = variants.map((variant) => {
    const alias = nextAlias();
    return `when ${literal(variant.type)} then ${oneRow(variant.type, alias, idSql, stage, projectionObject(variant, alias, stage))}`;
  });
  return `(select case ${entry}.type ${cases.join(" ")} end from ${ENTRIES} ${entry} where ${entry}.id = ${idSql})`;
}

/** The JSON object for one projected entry, read through `alias`. Only the projected columns are named. */
export function projectionObject(projection: Projection, alias: string, stage: Stage): string {
  const rich = new Map(projection.rich.map((entry) => [entry.field, entry]));
  const pairs: [string, string][] = [
    ["id", `${alias}.entry_id`],
    ["type", literal(projection.type)],
    ...projection.fields.map((field): [string, string] => [field, rich.has(field) ? richColumn(rich.get(field)!, alias, stage) : `${alias}.${quote(snake(field))}`]),
  ];
  for (const ref of projection.refs) {
    if (!ref.many) {
      pairs.push([ref.name, projectedEntry(ref.variants, `${alias}.${quote(snake(ref.name))}`, stage)]);
      continue;
    }
    const link = nextAlias();
    const target = projectedEntry(ref.variants, `${link}.target_id`, stage);
    pairs.push([
      ref.name,
      `(select coalesce(jsonb_agg(x.data order by x.position), '[]'::jsonb) from (select ${link}.position, ${target} as data from ${REFS} ${link} where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage and ${link}.path = ${literal(ref.name)}) x where x.data is not null)`,
    ]);
  }
  return jsonObject(pairs);
}

/** Resolves an internal link to the target page's path, whatever its page type. */
function linkTarget(pages: Iterable<string>, idSql: string, stage: Stage): string {
  const lookups = [...pages].map((name) => {
    const alias = nextAlias();
    return oneRow(name, alias, idSql, stage, jsonObject([["id", `${alias}.entry_id`], ["type", literal(name)], ["path", `${alias}.path`]]));
  });
  return lookups.length > 0 ? `coalesce(${lookups.join(", ")})` : "null";
}

/**
 * A rich text field of a projected entry, with the references inside it: `{ $rich: <the document>, field, refs }`.
 * The entry's rows of the reference index whose path is in this field are resolved beside the document, and
 * `unwrapRich` puts them in place once the row is back. The projections used here are plain, so this doesn't nest.
 */
function richColumn(rich: RichProjection, alias: string, stage: Stage): string {
  const column = `${alias}.${quote(snake(rich.field))}`;
  const r = nextAlias();
  const target = `${r}.target_id`;
  const cases = [
    `when ${literal(ASSET_SITE)} then ${projectedEntry([rich.asset], target, stage)}`,
    `when ${literal(LINK_SITE)} then ${linkTarget(rich.pages, target, stage)}`,
    ...rich.sites.map((site) => `when ${literal(site.id)} then ${projectedEntry(site.variants, target, stage)}`),
  ];
  // The field's own rows: the field itself (a link), and anything under it, whether in rich text ("f#0", "f/block/prop")
  // or in a list or an object ("f.0.to").
  const prefix = rich.field.length + 1;
  const under = [`${rich.field}#`, `${rich.field}/`, `${rich.field}.`].map(literal).join(", ");
  const refs = `(select coalesce(jsonb_agg(jsonb_build_object('path', ${r}.path, 'position', ${r}.position, 'data', case ${r}.site ${cases.join(" ")} end) order by ${r}.path, ${r}.position), '[]'::jsonb) from ${REFS} ${r} where ${r}.source_id = ${alias}.entry_id and ${r}.stage = ${alias}.stage and (${r}.path = ${literal(rich.field)} or left(${r}.path, ${prefix}) in (${under})))`;
  return `(case when ${column} is null then null else jsonb_build_object('$rich', ${column}, 'type', ${literal(rich.type)}, 'field', ${literal(rich.field)}, 'refs', ${refs}) end)`;
}

/** The JSON array of resolved references for the rows of `r` (site, path, position, target_id). */
function resolvedRefs(config: Config, stage: Stage, from: string): string {
  const cases = refSites(config).map((site) => `when ${literal(site.id)} then ${projectedEntry(siteProjections(config, site), "r.target_id", stage)}`);
  cases.push(`when ${literal(LINK_SITE)} then ${linkTarget(config.pages.keys(), "r.target_id", stage)}`);
  // An image in rich text points at an asset from no declared field.
  cases.push(`when ${literal(ASSET_SITE)} then ${projectedEntry([expandProjection(config, ASSET_TYPE, assetSelect, "An image in rich text", [], true)], "r.target_id", stage)}`);
  return `(select coalesce(jsonb_agg(jsonb_build_object('path', r.path, 'position', r.position, 'data', case r.site ${cases.join(" ")} end) order by r.path, r.position), '[]'::jsonb) ${from})`;
}

/**
 * Compiles the statement that resolves content that isn't saved yet, for the editor: a list of references passed
 * as JSON ($1, without reading `cms_refs`), and the query props of a block tree ($2), given the URL's parameters ($3)
 * and the page's fields ($4).
 */
export function planRefResolve(config: Config, stage: Stage): string {
  aliasCounter = 0;
  const rows = "from jsonb_to_recordset($1::jsonb) as r(site text, path text, position int, target_id text)";
  const queries = queriesSql(config, stage, { blocks: "given.blocks", url: "given.url", page: (name) => `(given.page->>${literal(name)})` });
  if (queries === "'[]'::jsonb") return `select ${resolvedRefs(config, stage, rows)} as refs, ${queries} as queries`;
  // Every parameter is named here, so each has a type whether or not a query reads it.
  return `select ${resolvedRefs(config, stage, rows)} as refs, ${queries} as queries from (select $2::jsonb as blocks, $3::jsonb as url, $4::jsonb as page) given`;
}

/**
 * Compiles the one statement that reads a page by path ($1) together with everything it references and the results
 * of its blocks' query props, which may read the URL's parameters ($2, a JSON object).
 * It returns a single row: `page` (null when no page matches) and `globals`.
 * Projections are finite trees, so the statement needs no recursion and its depth is fixed by the config.
 */
export function planPageFetch(config: Config, stage: Stage, globals: Record<string, GlobalSelect> = {}): string {
  aliasCounter = 0;
  // Each page type's row is read by path in a small branch of its own: its columns differ, so its fields are gathered
  // into one JSON value there. Everything expensive (references, queries) is then written once, over whichever row
  // was found. Written per branch, the statement would grow with the number of page types times everything else.
  const branches = [...config.pages.values()].map((def) => {
    const fields = columnsOf(def).filter((column) => column.field !== "blocks" && column.field !== "path");
    const columns = `x.entry_id, ${literal(def.name)}::text as type, x.stage, x.path, ${jsonObject(fields.map((column) => [column.field, `x.${quote(column.name)}`]))} as fields, coalesce(x.blocks, '[]'::jsonb) as blocks`;
    const from = `from ${quote(tableName(def.name))} x where x.path = $1`;
    return stage === "published" ? `(select ${columns} ${from} and x.stage = 'published' limit 1)` : `(select ${columns} ${from} order by (x.stage = 'draft') desc limit 1)`;
  });
  const row = jsonObject([
    ["id", "p.entry_id"],
    ["type", "p.type"],
    ["stage", "p.stage"],
    ["path", "p.path"],
    ["fields", "p.fields"],
    ["blocks", "p.blocks"],
    ["refs", resolvedRefs(config, stage, `from ${REFS} r where r.source_id = p.entry_id and r.stage = p.stage`)],
    ["queries", queriesSql(config, stage, { blocks: "p.blocks", url: "$2::jsonb", page: (name) => (name === "id" ? "p.entry_id" : `(p.fields->>${literal(name)})`) })],
  ]);

  const globalColumns = Object.entries(globals).map(([name, global]): [string, string] => {
    const projection = expandProjection(config, global.type, global.select, `Global "${name}"`);
    const alias = nextAlias();
    const body = projectionObject(projection, alias, stage);
    const from = `from ${quote(tableName(global.type))} ${alias}`;
    const fields = config.types.get(global.type)?.fields ?? {};
    const picked = Object.entries(global.where ?? {}).map(([field, value]) => {
      if (!fields[field]) throw new Error(`Global "${name}" picks by "${field}", which "${global.type}" doesn't have.`);
      return `${alias}.${quote(snake(field))} = ${typeof value === "string" ? literal(value) : typeof value === "number" ? String(Number(value)) : value ? "true" : "false"}`;
    });
    return [
      name,
      stage === "published"
        ? `(select ${body} ${from} where ${[`${alias}.stage = 'published'`, ...picked].join(" and ")} limit 1)`
        : `(select ${body} ${from} ${picked.length > 0 ? `where ${picked.join(" and ")} ` : ""}order by (${alias}.stage = 'draft') desc limit 1)`,
    ];
  });

  const page = branches.length > 0 ? `(select ${row} from (${branches.join(" union all ")}) p limit 1)` : "null";
  return `select ${page} as page, ${jsonObject(globalColumns)} as globals`;
}
