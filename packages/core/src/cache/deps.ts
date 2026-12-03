import type { Db } from "../db/types";
import { expandProjection, refSites, siteProjections, type CmsConfig, type Projection } from "../schema/config";
import { ASSET_TYPE, assetSelect } from "../schema/fields";
import { ENTRIES, REFS } from "../schema/names";

// DEPS-1: what a page depends on is each entry as one projection reads it, a view, not the entry whole. A page carries a
// view's tag for every entry it read through a reference (`<id>~<view>`), and the entry's own tag (`<id>`) for what it
// reads whole: its own entry, a fragment it places, a region's. A publish sends the entry's own tag, the tags of its
// views whose fields changed, and, when the entry comes or goes, the views of what refers to it that read that reference.

/** The key the page statement writes into each entry it projects, naming the view; read and taken out after the read. */
export const VIEW_KEY = "$v";

/** A short, stable name for a string: FNV-1a, in base 36. */
export function shortHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/** What a view reads of its entry: its fields, the references it follows, and its blocks when it counts what they hold. */
const watchedOf = (projection: Pick<Projection, "fields" | "refs" | "counts">): string[] => [...projection.fields, ...projection.refs.map((ref) => ref.name), ...((projection.counts?.length ?? 0) > 0 ? ["blocks"] : [])];

/** A projection's view: the same for every projection that reads the same of the same type. */
export const viewKey = (projection: Pick<Projection, "type" | "fields" | "refs" | "counts">): string => shortHash(`${projection.type}|${watchedOf(projection).sort().join(",")}`);

/** A link reads a page's address only. */
export const linkView = (pageType: string): string => viewKey({ type: pageType, fields: ["path"], refs: [] });

export const viewTag = (id: string, key: string): string => `${id}~${key}`;

/** The tag of a page's globals of a type: a change to an entry of the type can change which one a global picks. */
export const globalTag = (type: string): string => `g:${type}`;

/** What every answer at an address carries (PURGE-3): the page there, a redirect from it, or "not found". */
export const addressTag = (path: string): string => `a:${path}`;

export interface View {
  key: string;
  watched: ReadonlySet<string>;
}

type Config = Pick<CmsConfig, "types" | "components" | "pages" | "maxDepth">;

const views = new WeakMap<object, Map<string, View[]>>();

/** Every view the page statement can read, by type: each reference site's projections, all the way down, and links. */
export function viewsOf(config: Config): Map<string, View[]> {
  let found = views.get(config);
  if (found) return found;
  found = new Map();
  const byType = found;
  const add = (type: string, key: string, watched: string[]) => {
    const list = byType.get(type) ?? [];
    if (!list.some((view) => view.key === key)) list.push({ key, watched: new Set(watched) });
    byType.set(type, list);
  };
  const walk = (projection: Projection) => {
    add(projection.type, viewKey(projection), watchedOf(projection));
    for (const ref of projection.refs) for (const variant of ref.variants) walk(variant);
    for (const rich of projection.rich) {
      walk(rich.asset);
      for (const site of rich.sites) for (const variant of site.variants) walk(variant);
    }
  };
  for (const site of refSites(config)) for (const projection of siteProjections(config, site)) walk(projection);
  walk(expandProjection(config, ASSET_TYPE, assetSelect, "An image in rich text", [], true));
  for (const page of config.pages.keys()) add(page, linkView(page), ["path"]);
  views.set(config, found);
  return found;
}

/**
 * Takes the view keys out of what a read returned, in place, and adds a tag for each entry read: its view's, or with
 * `whole` its own (globals, which aren't read through a view).
 */
export function collectViews(value: unknown, into: Set<string>, whole = false): void {
  if (Array.isArray(value)) {
    for (const item of value) collectViews(item, into, whole);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  const record = value as Record<string, unknown>;
  const key = record[VIEW_KEY];
  if (typeof key === "string") delete record[VIEW_KEY];
  if (typeof record.id === "string" && typeof record.type === "string" && !("$rich" in record)) {
    if (whole) into.add(record.id);
    else if (typeof key === "string") into.add(viewTag(record.id, key));
  }
  // A rich text document holds blocks and nodes with ids and types of their own; its entries are in its references.
  if ("$rich" in record) return collectViews(record.refs, into, whole);
  for (const nested of Object.values(record)) collectViews(nested, into, whole);
}

/** Takes the view keys out of what a read returned, in place, adding no tag. */
export const stripViews = (value: unknown): void => collectViews(value, new Set());

/** An entry as published, before and after a change: null where there was none, or is none now. */
export interface EntryChange {
  id: string;
  type: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The fields whose value differs, or every one when the entry came or went. */
export function changedFields(change: EntryChange): Set<string> | "all" {
  if (!change.before || !change.after) return "all";
  const names = new Set([...Object.keys(change.before), ...Object.keys(change.after)]);
  return new Set([...names].filter((name) => !same(change.before![name], change.after![name])));
}

/** The field a reference at a content path is in: "body" for "body#0", "blocks" for "blocks/b1/product". */
const fieldOfPath = (path: string) => path.split(/[.#/]/)[0]!;

/**
 * The tags a set of changes purges (DEPS-1): each entry's own tag and its type's for globals, its views that read a field that changed,
 * and for an entry that came or went, the views that read the reference of each entry referring to it, with that
 * entry's own tag. What a publish does here depends on the config and on what refers to the entry, never on the pages.
 */
export async function viewTags(config: Config, db: Pick<Db, "query">, changes: readonly EntryChange[]): Promise<string[]> {
  const tags = new Set<string>();
  const byType = viewsOf(config);
  const cameOrWent: string[] = [];
  for (const change of changes) {
    tags.add(change.id);
    tags.add(globalTag(change.type));
    // A page that comes, goes or moves changes what its addresses answer, the old and the new (PURGE-3).
    if (config.pages.has(change.type)) for (const data of [change.before, change.after]) if (typeof data?.path === "string") tags.add(addressTag(data.path));
    const changed = changedFields(change);
    if (changed === "all") cameOrWent.push(change.id);
    for (const view of byType.get(change.type) ?? []) {
      if (changed === "all" || [...view.watched].some((field) => changed.has(field))) tags.add(viewTag(change.id, view.key));
    }
  }
  if (cameOrWent.length > 0) {
    const { rows } = await db.query<{ source_id: string; path: string; type: string }>(
      `select distinct r.source_id, r.path, e.type from ${REFS} r join ${ENTRIES} e on e.id = r.source_id where r.target_id = any($1::text[]) and r.stage = 'published'`,
      [cameOrWent],
    );
    for (const row of rows) {
      tags.add(row.source_id);
      const field = fieldOfPath(row.path);
      for (const view of byType.get(row.type) ?? []) if (view.watched.has(field)) tags.add(viewTag(row.source_id, view.key));
    }
  }
  return [...tags];
}
