import { FRAGMENT, FRAGMENT_SEP, FRAGMENT_TYPE } from "../schema/blocks";
import { componentSiteId, expandProjection, refSites, siteProjections, type CmsConfig, type Projection, type RichProjection } from "../schema/config";
import { ASSET_TYPE, assetSelect, type LooseSelect } from "../schema/fields";
import { ENTRIES, REFS, columnsOf, literal, quote, columnName, tableName, type Stage } from "../schema/names";
import { ASSET_SITE, LINK_SITE } from "../content/refs";
import { PAGE_BLOCK, querySites } from "../schema/queries";
import { queriesSql } from "./queries";
import { compileContext, type Compile } from "./where";

type Config = Pick<CmsConfig, "types" | "pages" | "components" | "maxDepth"> & Partial<Pick<CmsConfig, "regions" | "codePages">>;

export interface GlobalSelect {
  /** A singleton type, or with `where`, the one entry of a type that matches. */
  type: string;
  select: LooseSelect;
  /** Picks the entry by the value of some of its plain fields: `{ name: "main" }` for the main menu. */
  where?: Readonly<Record<string, string | number | boolean>>;
}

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
function projectedEntry(cx: Compile, variants: Projection[], idSql: string, stage: Stage): string {
  if (variants.length === 1) {
    const alias = cx.alias();
    return oneRow(variants[0]!.type, alias, idSql, stage, projectionObject(cx, variants[0]!, alias, stage));
  }
  const entry = cx.alias();
  const cases = variants.map((variant) => {
    const alias = cx.alias();
    return `when ${literal(variant.type)} then ${oneRow(variant.type, alias, idSql, stage, projectionObject(cx, variant, alias, stage))}`;
  });
  return `(select case ${entry}.type ${cases.join(" ")} end from ${ENTRIES} ${entry} where ${entry}.id = ${idSql})`;
}

/** The JSON object for one projected entry, read through `alias`. Only the projected columns are named. */
export function projectionObject(cx: Compile, projection: Projection, alias: string, stage: Stage): string {
  const rich = new Map(projection.rich.map((entry) => [entry.field, entry]));
  const pairs: [string, string][] = [
    ["id", `${alias}.entry_id`],
    ["type", literal(projection.type)],
    ...projection.fields.map((field): [string, string] => [field, rich.has(field) ? richColumn(cx, rich.get(field)!, alias, stage) : `${alias}.${quote(columnName(field))}`]),
  ];
  // How many references the entry has from blocks of some components (a guide's answer cards, say), to one type or any.
  for (const count of projection.counts ?? []) {
    const link = cx.alias();
    const sites = count.components.map((component) => `left(${link}.site, ${component.length + 2}) = ${literal(`@${component}.`)}`);
    const typed = count.type ? ` and exists (select 1 from ${ENTRIES} e where e.id = ${link}.target_id and e.type = ${literal(count.type)})` : "";
    pairs.push([count.name, `(select count(*)::int from ${REFS} ${link} where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage${sites.length > 0 ? ` and (${sites.join(" or ")})` : ""}${typed})`]);
  }
  for (const ref of projection.refs) {
    if (!ref.many) {
      pairs.push([ref.name, projectedEntry(cx, ref.variants, `${alias}.${quote(columnName(ref.name))}`, stage)]);
      continue;
    }
    const link = cx.alias();
    const target = projectedEntry(cx, ref.variants, `${link}.target_id`, stage);
    pairs.push([
      ref.name,
      `(select coalesce(jsonb_agg(x.data order by x.position), '[]'::jsonb) from (select ${link}.position, ${target} as data from ${REFS} ${link} where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage and ${link}.path = ${literal(ref.name)}) x where x.data is not null)`,
    ]);
  }
  return jsonObject(pairs);
}

/** Resolves an internal link to the target page's path, whatever its page type. */
function linkTarget(cx: Compile, pages: Iterable<string>, idSql: string, stage: Stage): string {
  const lookups = [...pages].map((name) => {
    const alias = cx.alias();
    return oneRow(name, alias, idSql, stage, jsonObject([["id", `${alias}.entry_id`], ["type", literal(name)], ["path", `${alias}.path`]]));
  });
  return lookups.length > 0 ? `coalesce(${lookups.join(", ")})` : "null";
}

/**
 * A rich text field of a projected entry, with the references inside it: `{ $rich: <the document>, field, refs }`.
 * The entry's rows of the reference index whose path is in this field are resolved beside the document, and
 * `unwrapRich` puts them in place once the row is back. The projections used here are plain, so this doesn't nest.
 */
function richColumn(cx: Compile, rich: RichProjection, alias: string, stage: Stage): string {
  const column = `${alias}.${quote(columnName(rich.field))}`;
  const r = cx.alias();
  const target = `${r}.target_id`;
  const cases = [
    `when ${literal(ASSET_SITE)} then ${projectedEntry(cx, [rich.asset], target, stage)}`,
    `when ${literal(LINK_SITE)} then ${linkTarget(cx, rich.pages, target, stage)}`,
    ...rich.sites.map((site) => `when ${literal(site.id)} then ${projectedEntry(cx, site.variants, target, stage)}`),
  ];
  // The field's own rows: the field itself (a link), and anything under it, whether in rich text ("f#0", "f/block/prop")
  // or in a list or an object ("f.0.to").
  const prefix = rich.field.length + 1;
  const under = [`${rich.field}#`, `${rich.field}/`, `${rich.field}.`].map(literal).join(", ");
  const refs = `(select coalesce(jsonb_agg(jsonb_build_object('path', ${r}.path, 'position', ${r}.position, 'data', case ${r}.site ${cases.join(" ")} end) order by ${r}.path, ${r}.position), '[]'::jsonb) from ${REFS} ${r} where ${r}.source_id = ${alias}.entry_id and ${r}.stage = ${alias}.stage and (${r}.path = ${literal(rich.field)} or left(${r}.path, ${prefix}) in (${under})))`;
  return `(case when ${column} is null then null else jsonb_build_object('$rich', ${column}, 'type', ${literal(rich.type)}, 'field', ${literal(rich.field)}, 'refs', ${refs}) end)`;
}

/** The SQL for one resolved reference of a row `r` (site, target_id): the projection its site asks for. */
function resolvedRef(cx: Compile, config: Config, stage: Stage): string {
  const cases = refSites(config).map((site) => `when ${literal(site.id)} then ${projectedEntry(cx, siteProjections(config, site), "r.target_id", stage)}`);
  cases.push(`when ${literal(LINK_SITE)} then ${linkTarget(cx, config.pages.keys(), "r.target_id", stage)}`);
  // An image in rich text points at an asset from no declared field.
  cases.push(`when ${literal(ASSET_SITE)} then ${projectedEntry(cx, [expandProjection(config, ASSET_TYPE, assetSelect, "An image in rich text", [], true)], "r.target_id", stage)}`);
  return `case r.site ${cases.join(" ")} end`;
}

/** A jsonpath that finds the blocks of some components anywhere in a tree. A block is told from other JSON with a "type" key (a link, a rich text node) by having an id and props. */
/** A string in jsonpath, its quotes and backslashes escaped: component names come from the config, and may hold either. */
const jsonpathString = (value: string) => `"${value.replace(/[\\"]/g, (char) => `\\${char}`)}"`;
const blocksOf = (components: readonly string[]) => literal(`strict $.** ? ((${components.map((name) => `@.type == ${jsonpathString(name)}`).join(" || ")}) && exists(@.id) && exists(@.props))`);

interface ContentSource {
  /** A select of the content's own references: (source_id, site, path, position, target_id), with '' as the source. */
  refs: string;
  /** Selects of (id, standalone) for fragments referenced from outside the content: by a global. */
  roots?: string[];
  url: string;
  page: (name: string) => string;
  pageJson: (name: string) => string;
}

/**
 * What a statement needs beyond the content's own row, which the caller defines as `page_row` (entry_id, stage,
 * fields, blocks; at most one row): the common table expressions that gather the fragments it uses at any depth,
 * every reference of the content and of those fragments, and the blocks whose query props are to run, and the
 * expressions that read the three results out.
 *
 * Fragments are found by walking the reference index from the content's own references, a level at a time. The
 * references of all of them are resolved in one place, so the statement holds one copy of each projection however
 * deep fragments nest. A query prop inside a fragment runs once for each place the fragment is used, with that
 * place's parameter values, under the id the block has in the expanded tree.
 */
function contentPlan(cx: Compile, config: Config, stage: Stage, source: ContentSource): { ctes: string[]; refs: string; queries: string; fragments: string } {
  const sites = config.types.has(FRAGMENT_TYPE) ? refSites(config).filter((site) => site.field.targets.includes(FRAGMENT_TYPE)).map((site) => literal(site.id)).join(", ") : "";
  const queried = [...new Set(querySites(config).map((site) => site.component))];
  const ctes = [`page_refs as (${source.refs})`];
  let fragments = "'{}'::jsonb";
  if (sites) {
    const table = quote(tableName(FRAGMENT_TYPE));
    const published = stage === "published";
    const stageOf = (id: string) => (published ? "'published'" : `(select t.stage from ${table} t where t.entry_id = ${id} order by (t.stage = 'draft') desc limit 1)`);
    const roots = [`select r.target_id, r.site <> ${literal(componentSiteId(FRAGMENT, "fragment"))} from page_refs r where r.site in (${sites})`, ...(source.roots ?? [])];
    ctes.push(
      `roots(id, standalone) as (${roots.join(" union all ")})`,
      `fids(id, depth) as (select id, 1 from roots union select r.target_id, f.depth + 1 from fids f join ${REFS} r on r.source_id = f.id and r.site in (${sites}) and r.stage = ${stageOf("f.id")} where f.depth < ${config.maxDepth})`,
      `fr as (select t.entry_id as id, t.stage, t.name, coalesce(t.blocks, '[]'::jsonb) as blocks, coalesce(t.params, '[]'::jsonb) as params from (select distinct id from fids) d cross join lateral (select * from ${table} t where t.entry_id = d.id ${published ? "and t.stage = 'published'" : "order by (t.stage = 'draft') desc"} limit 1) t)`,
    );
    fragments = `(select coalesce(jsonb_object_agg(fr.id, jsonb_build_object('id', fr.id, 'type', ${literal(FRAGMENT_TYPE)}, 'name', fr.name, 'stage', fr.stage, 'blocks', fr.blocks, 'params', fr.params, 'standalone', exists (select 1 from roots where roots.id = fr.id and roots.standalone), 'refs', coalesce((select rr.refs from rr where rr.source_id = fr.id), '[]'::jsonb))), '{}'::jsonb) from fr)`;
  }
  const rows = sites ? `(select * from page_refs union all select r.source_id, r.site, r.path, r.position, r.target_id from ${REFS} r join fr on r.source_id = fr.id and r.stage = fr.stage)` : "page_refs";
  ctes.push(`rr as (select r.source_id, jsonb_agg(jsonb_build_object('path', r.path, 'position', r.position, 'data', ${resolvedRef(cx, config, stage)}) order by r.path, r.position) as refs from ${rows} r group by r.source_id)`);

  let queries = "'[]'::jsonb";
  if (queried.length > 0) {
    // A page type's own queries run for one block that stands for the page (NEEDS-2).
    const paged = [...(config.pages?.values() ?? []), ...(config.codePages?.values() ?? [])].filter((def) => Object.keys(def.queries ?? {}).length > 0).map((def) => literal(def.name));
    const pageBlock = paged.length > 0 ? ` union all select jsonb_build_object('id', ${literal(PAGE_BLOCK)}, 'type', ${literal("$page:")} || p.type, 'props', '{}'::jsonb) from page_row p where p.type in (${paged.join(", ")})` : "";
    const components = queried.filter((name) => !name.startsWith("$page:"));
    const own = [...(components.length > 0 ? [`select b.value from page_row p cross join lateral jsonb_path_query(p.blocks, ${blocksOf(components)}) as b(value)`] : []), ...(pageBlock ? [pageBlock.replace(/^ union all /, "")] : [])].join(" union all ");
    if (!sites) ctes.push(`qb(value) as (${own})`);
    else {
      const instances = blocksOf([FRAGMENT]);
      const sep = literal(FRAGMENT_SEP);
      const instance = "b.value->'props'->>'fragment', b.value->'props'->'overrides'";
      // The values an instance gives a block's props: those the fragment still offers as parameters, and that aren't empty.
      const given = `coalesce((select jsonb_object_agg(o.key, o.value) from jsonb_each(i.overrides->(b.value->>'id')->'props') o where o.value not in ('null'::jsonb, '""'::jsonb) and i.overrides->(b.value->>'id')->>'type' = b.value->>'type' and exists (select 1 from jsonb_array_elements(fr.params) pa where pa.value->>'block' = b.value->>'id' and pa.value->>'prop' = o.key)), '{}'::jsonb)`;
      ctes.push(
        // Every place a fragment is used, by the id its blocks are prefixed with: on the page, inside another fragment, or by itself.
        `inst(key, fragment, overrides, depth) as (select (b.value->>'id') || ${sep}, ${instance}, 1 from page_row p cross join lateral jsonb_path_query(p.blocks, ${instances}) as b(value) union all select d.id || ${sep}, d.id, null::jsonb, 1 from (select distinct id from roots where standalone) d union all select i.key || (b.value->>'id') || ${sep}, ${instance}, i.depth + 1 from inst i join fr on fr.id = i.fragment cross join lateral jsonb_path_query(fr.blocks, ${instances}) as b(value) where i.depth < ${config.maxDepth})`,
        `qb(value) as (${own} union all select jsonb_build_object('id', i.key || (b.value->>'id'), 'type', b.value->'type', 'props', (b.value->'props') || ${given}) from inst i join fr on fr.id = i.fragment cross join lateral jsonb_path_query(fr.blocks, ${blocksOf(components.length > 0 ? components : ["$none"])}) as b(value))`,
      );
    }
    queries = queriesSql(cx, config, stage, { rows: (component) => `(select q.value from qb q where q.value->>'type' = ${literal(component)}) as b`, url: source.url, page: source.page, pageJson: source.pageJson });
  }
  return { ctes, refs: "coalesce((select rr.refs from rr where rr.source_id = ''), '[]'::jsonb)", queries, fragments };
}

/**
 * Compiles the statement that resolves content that isn't saved yet, for the editor: its references passed as JSON
 * ($1, without reading `cms_refs`), the query props of its block tree ($2), given the URL's parameters ($3) and the
 * page's fields ($4), and the fragments it uses. All of those are read as published (OWN-1): the content being edited
 * is the one draft a preview shows.
 */
export function planRefResolve(config: Config): string {
  const cx = compileContext();
  const plan = contentPlan(cx, config, "published", {
    refs: "select ''::text as source_id, g.site, g.path, g.position, g.target_id from jsonb_to_recordset($1::jsonb) as g(site text, path text, position int, target_id text)",
    url: "(select url from given)",
    page: (name) => `(select p.fields->>${literal(name)} from page_row p)`,
    pageJson: (name) => `(select p.fields->${literal(name)} from page_row p)`,
  });
  // Every parameter is named here, so each has a type whether or not a query reads it. The page's type comes in its fields.
  const given = plan.queries === "'[]'::jsonb" ? [] : ["given as (select $2::jsonb as blocks, $3::jsonb as url, $4::jsonb as page)", "page_row as (select null::text as entry_id, 'draft'::text as stage, given.page->>'$type' as type, given.page as fields, given.blocks from given)"];
  return `with recursive ${[...given, ...plan.ctes].join(", ")} select ${plan.refs} as refs, ${plan.queries} as queries, ${plan.fragments} as fragments`;
}

function globalFrom(global: GlobalSelect, name: string, config: Config, alias: string, stage: Stage): string {
  const fields = config.types.get(global.type)?.fields ?? {};
  const picked = Object.entries(global.where ?? {}).map(([field, value]) => {
    if (!fields[field]) throw new Error(`Global "${name}" picks by "${field}", which "${global.type}" doesn't have.`);
    return `${alias}.${quote(columnName(field))} = ${typeof value === "string" ? literal(value) : typeof value === "number" ? String(Number(value)) : value ? "true" : "false"}`;
  });
  const from = `from ${quote(tableName(global.type))} ${alias}`;
  return stage === "published"
    ? `${from} where ${[`${alias}.stage = 'published'`, ...picked].join(" and ")} limit 1`
    : `${from} ${picked.length > 0 ? `where ${picked.join(" and ")} ` : ""}order by (${alias}.stage = 'draft') desc limit 1`;
}

/**
 * Compiles the one statement that reads a page by path ($1) together with everything it references, the fragments
 * it uses, and the results of its blocks' query props, which may read the URL's parameters ($2, a JSON object).
 * It returns a single row: `page` (null when no page matches), `globals`, `queries` and `fragments`.
 * Projections are finite trees and fragments nest to a fixed limit, so the statement's size is fixed by the config.
 */
export function planPageFetch(config: Config, stage: Stage, globals: Record<string, GlobalSelect> = {}): string {
  const cx = compileContext();
  // Each page type's row is read by path in a small branch of its own: its columns differ, so its fields are gathered
  // into one JSON value there. Everything expensive (references, queries) is then written once, over whichever row
  // was found. Written per branch, the statement would grow with the number of page types times everything else.
  // A page type that isn't public is read only as a draft, by the editor and its preview (BASE-2).
  // A code page (ROUTE-1) is given as $3, its name and values, and comes before any entry at its address (ROUTE-2).
  const coded = (config.codePages?.size ?? 0) > 0;
  const code = `(select null::text as entry_id, g.c->>'type' as type, ${literal(stage)}::text as stage, $1::text as path, g.c->'fields' as fields, '[]'::jsonb as blocks from (select $3::jsonb as c, $2::jsonb as u) g where g.c is not null)`;
  const entries = [...config.pages.values()].filter((def) => stage !== "published" || def.public !== false).map((def) => {
    const fields = columnsOf(def).filter((column) => column.field !== "blocks" && column.field !== "path");
    const columns = `x.entry_id, ${literal(def.name)}::text as type, x.stage, x.path, ${jsonObject(fields.map((column) => [column.field, `x.${quote(column.name)}`]))} as fields, coalesce(x.blocks, '[]'::jsonb) as blocks`;
    const from = `from ${quote(tableName(def.name))} x where x.path = $1${coded ? " and $3::jsonb is null" : ""}`;
    return stage === "published" ? `(select ${columns} ${from} and x.stage = 'published' limit 1)` : `(select ${columns} ${from} order by (x.stage = 'draft') desc limit 1)`;
  });
  const none = "select null::text as entry_id, null::text as type, null::text as stage, null::text as path, null::jsonb as fields, null::jsonb as blocks where false";

  // OWN-1: a draft read shows the draft of the page being read, and nothing else's. Everything around and inside it
  // (globals, references, lists, fragments) is read as published, and what was never published isn't there.
  const others: Stage = "published";
  const globalColumns = Object.entries(globals).map(([name, global]): [string, string] => {
    const projection = expandProjection(config, global.type, global.select, `Global "${name}"`);
    const alias = cx.alias();
    return [name, `(select ${projectionObject(cx, projection, alias, others)} ${globalFrom(global, name, config, alias, others)})`];
  });
  // A global's own references to fragments (a site's header and footer) are read with the page's.
  const fragmentSites = (type: string) => refSites(config).filter((site) => site.id.startsWith(`${type}.`) && site.field.targets.includes(FRAGMENT_TYPE)).map((site) => literal(site.id));
  const roots = Object.entries(globals)
    .filter(([, global]) => config.types.has(FRAGMENT_TYPE) && fragmentSites(global.type).length > 0)
    .map(([name, global]) => `select r.target_id, true from ${REFS} r where r.site in (${fragmentSites(global.type).join(", ")}) and (r.source_id, r.stage) in (select g.entry_id, g.stage ${globalFrom(global, name, config, "g", others)})`);
  // The layout's regions are fragments every page reads with it (LAYOUT-3).
  for (const region of config.regions?.values() ?? []) roots.push(`select ${literal(region.fragment)}::text, true`);

  const plan = contentPlan(cx, config, others, {
    refs: `select ''::text as source_id, r.site, r.path, r.position, r.target_id from ${REFS} r join page_row p on r.source_id = p.entry_id and r.stage = p.stage`,
    roots,
    url: "$2::jsonb",
    page: (name) => `(select ${name === "id" ? "p.entry_id" : `p.fields->>${literal(name)}`} from page_row p)`,
    pageJson: (name) => `(select p.fields->${literal(name)} from page_row p)`,
  });
  const row = jsonObject([
    ["id", "p.entry_id"],
    ["type", "p.type"],
    ["stage", "p.stage"],
    ["path", "p.path"],
    ["fields", "p.fields"],
    ["blocks", "p.blocks"],
    ["refs", plan.refs],
    ["createdAt", `(select e.created_at from ${ENTRIES} e where e.id = p.entry_id)`],
    ["updatedAt", `(select e.updated_at from ${ENTRIES} e where e.id = p.entry_id)`],
    ["publishedAt", `(select e.published_at from ${ENTRIES} e where e.id = p.entry_id)`],
  ]);
  const branches = [...(coded ? [code] : []), ...entries];
  const ctes = [`page_row as (select * from (${branches.length > 0 ? branches.join(" union all ") : none}) x limit 1)`, ...plan.ctes];
  return `with recursive ${ctes.join(", ")} select (select ${row} from page_row p) as page, ${jsonObject(globalColumns)} as globals, ${plan.queries} as queries, ${plan.fragments} as fragments`;
}
