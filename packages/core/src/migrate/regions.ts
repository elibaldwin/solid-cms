import { FRAGMENT_TYPE } from "../schema/blocks";
import { regionFragmentId } from "../schema/config";
import { literal, quote, tableName } from "../schema/names";

// Statements and expressions for a migration that turns a layout region composed from blocks into one component with
// fields (REGION-5). An expression reads the region's blocks as they were, in the row it rewrites, as `"blocks"`.

/**
 * Sets a region's fragment, in every stage it has, to its one component block, with each prop the value of an SQL
 * expression over the blocks it had. A prop that comes out null is left out, so the component's default stands.
 */
export function regionComponentSql(region: { name: string; component: string }, props: Readonly<Record<string, string>>): string {
  const fields = Object.entries(props).map(([name, expression]) => `${literal(name)}, ${expression}`);
  return `UPDATE ${quote(tableName(FRAGMENT_TYPE))} SET "blocks" = jsonb_build_array(jsonb_build_object('id', ${literal(region.name)}, 'type', ${literal(region.component)}, 'props', jsonb_strip_nulls(jsonb_build_object(${fields.join(", ")})))) WHERE "entry_id" = ${literal(regionFragmentId(region.name))}`;
}

const path = (component: string) => `'$.** ? (@.type == ${JSON.stringify(component)})'`;
/** A prop of the first block of a component, at any depth of the region's blocks: null if there is none. */
export const blockProp = (component: string, prop: string) => `jsonb_path_query_first(coalesce("blocks", '[]'::jsonb), ${path(component).slice(0, -1)}.props.${prop}')`;
/** Whether the region's blocks hold a block of a component, at any depth, as a JSON boolean. */
export const hasBlock = (component: string) => `to_jsonb(jsonb_path_exists(coalesce("blocks", '[]'::jsonb), ${path(component)}))`;
/** The items of the menu entry whose id an expression gives, as published if it is, else as drafted: [] if there is none. */
export const menuItems = (id: string, type = "menu") =>
  `coalesce((select m."items" from ${quote(tableName(type))} m where m."entry_id" = (${id}) #>> '{}' order by (m."stage" = 'published') desc limit 1), '[]'::jsonb)`;

let alias = 0;
/** A list of links from menu items: each one's label and where it goes, without what is under it. */
export function linksOf(items: string): string {
  const [item, at] = [`i${++alias}`, `o${alias}`];
  return `(select coalesce(jsonb_agg(jsonb_build_object('label', ${item}->'label', 'to', ${item}->'to') order by ${at}), '[]'::jsonb) from jsonb_array_elements(${items}) with ordinality as l${alias}(${item}, ${at}))`;
}
/** Groups of links from menu items: each one's label as the heading, where it goes, and the items under it as its links. */
export function groupsOf(items: string): string {
  const [item, at] = [`i${++alias}`, `o${alias}`];
  return `(select coalesce(jsonb_agg(jsonb_build_object('heading', ${item}->'label', 'to', ${item}->'to', 'links', ${linksOf(`coalesce(${item}->'children', '[]'::jsonb)`)}) order by ${at}), '[]'::jsonb) from jsonb_array_elements(${items}) with ordinality as g${alias}(${item}, ${at}))`;
}
