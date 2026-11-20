import type { Block } from "../content/blocks";
import { FRAGMENT, walkBlocks } from "../content/blocks";
import { componentSiteId, typeSiteId, type CmsConfig } from "../schema/config";
import { fieldsOf, isRef, itemOf, type AnyField, type FieldMap, type RichTextDoc, type RichTextNode } from "../schema/fields";

export const LINK_SITE = "#link";
/** The site of an image inside rich text: a reference to an asset that no field declares. */
export const ASSET_SITE = "#asset";

export interface RefRow {
  site: string;
  path: string;
  position: number;
  target: string;
}

type Config = Pick<CmsConfig, "types" | "components">;

/** A reference found in content. `replace` swaps the stored value for a resolved one. */
export interface RefVisit {
  /** "external" is an id in another system: the host's source of that name (`site`) resolves it. */
  kind: "ref" | "refs" | "link" | "external";
  site: string;
  path: string;
  value: unknown;
  replace(next: unknown): void;
}

function visitField(
  config: Config,
  field: AnyField,
  holder: Record<string | number, unknown>,
  key: string | number,
  site: (path: string) => string,
  sitePath: string,
  path: string,
  visit: (found: RefVisit) => void,
): void {
  const value = holder[key];
  if (value === undefined || value === null) return;
  const replace = (next: unknown) => {
    holder[key] = next;
  };
  const nested = fieldsOf(field);
  const item = itemOf(field);
  if (isRef(field)) visit({ kind: field.kind === "refs" ? "refs" : "ref", site: site(sitePath), path, value, replace });
  else if (field.kind === "link") visit({ kind: "link", site: LINK_SITE, path, value, replace });
  else if (field.kind === "external") visit({ kind: "external", site: (field as unknown as { source: string }).source, path, value, replace });
  else if (nested && typeof value === "object") visitFields(config, nested, value as Record<string, unknown>, site, `${sitePath}.`, `${path}.`, visit);
  else if (item && Array.isArray(value)) {
    const list = value as unknown as Record<number, unknown>;
    value.forEach((_entry, index) => visitField(config, item, list, index, site, sitePath, `${path}.${index}`, visit));
  } else if (field.kind === "richText" && typeof value === "object" && Array.isArray((value as RichTextDoc).content)) {
    visitRich(config, value as RichTextDoc, path, visit);
  } else if (field.kind === "blocks" && Array.isArray(value)) {
    for (const block of walkBlocks(value as Block[])) {
      const def = config.components.get(block.type);
      if (def) visitFields(config, def.props, block.props, (p) => componentSiteId(def.name, p), "", `${path}/${block.id}/`, visit);
      if (block.type === FRAGMENT) visitOverrides(config, block, `${path}/${block.id}/overrides`, visit);
    }
  }
}

/**
 * The references in a fragment instance's parameter values. Each value belongs to a prop of a block inside the
 * fragment, and is found as that component's prop is anywhere: "blocks/<instance>/overrides/<inner block>/<prop>".
 */
function visitOverrides(config: Config, block: Block, path: string, visit: (found: RefVisit) => void): void {
  const overrides = block.props?.overrides;
  if (typeof overrides !== "object" || overrides === null || Array.isArray(overrides)) return;
  for (const [inner, given] of Object.entries(overrides as Record<string, { type?: unknown; props?: unknown }>)) {
    const def = typeof given?.type === "string" ? config.components.get(given.type) : undefined;
    if (!def || typeof given.props !== "object" || given.props === null) continue;
    visitFields(config, def.props, given.props as Record<string, unknown>, (p) => componentSiteId(def.name, p), "", `${path}/${inner}/`, visit);
  }
}

/**
 * The references inside a rich text document: links to pages, images, and the references in the props of embedded
 * blocks. Links and images have no name of their own, so each is known by its place in the document: "body#0", "body#1".
 * An embedded block's props are found as a block's are anywhere: "body/<block id>/<prop>".
 */
export function visitRich(config: Config, doc: RichTextDoc, path: string, visit: (found: RefVisit) => void): void {
  let index = 0;
  const walk = (node: RichTextNode) => {
    if (node.type === "image") {
      const attrs = (node.attrs ??= {});
      const at = `${path}#${index++}`;
      if (attrs.asset !== undefined && attrs.asset !== null) {
        visit({ kind: "ref", site: ASSET_SITE, path: at, value: attrs.asset, replace: (next) => void (attrs.asset = next) });
      }
    } else if (node.type === "embed") {
      const block = node.attrs?.block as Block | undefined;
      const def = block ? config.components.get(block.type) : undefined;
      if (block && def) visitFields(config, def.props, (block.props ??= {}), (p) => componentSiteId(def.name, p), "", `${path}/${block.id}/`, visit);
    }
    for (const mark of node.marks ?? []) {
      if (mark.type !== "link" || typeof mark.attrs?.ref !== "string") continue;
      const attrs = mark.attrs;
      visit({
        kind: "link",
        site: LINK_SITE,
        path: `${path}#${index++}`,
        value: { type: "internal", ref: attrs.ref },
        replace(next) {
          const href = (next as { href?: string | null } | undefined)?.href;
          if (href) attrs.href = href;
          else delete attrs.href;
        },
      });
    }
    for (const child of node.content ?? []) walk(child);
  };
  for (const node of doc.content) walk(node);
}

function visitFields(
  config: Config,
  fields: FieldMap,
  data: Record<string, unknown>,
  site: (path: string) => string,
  sitePrefix: string,
  pathPrefix: string,
  visit: (found: RefVisit) => void,
): void {
  for (const [name, field] of Object.entries(fields)) {
    visitField(config, field, data, name, site, sitePrefix + name, pathPrefix + name, visit);
  }
}

/** Calls `visit` for every reference inside one field's value, and returns the value, which a visit may have replaced. */
export function visitValue(config: Config, typeName: string, fieldName: string, value: unknown, visit: (found: RefVisit) => void): unknown {
  const field = config.types.get(typeName)?.fields[fieldName];
  if (!field) return value;
  const holder: Record<string, unknown> = { [fieldName]: value };
  visitField(config, field, holder, fieldName, (path) => typeSiteId(typeName, path), fieldName, fieldName, visit);
  return holder[fieldName];
}

/** Calls `visit` for every reference in an entry's data: fields, nested objects and arrays, and block props. */
export function visitRefs(config: Config, typeName: string, data: Record<string, unknown>, visit: (found: RefVisit) => void): void {
  const def = config.types.get(typeName);
  if (def) visitFields(config, def.fields, data, (path) => typeSiteId(typeName, path), "", "", visit);
}

/** The external ids in an entry's data, with the source each belongs to and the content path it is at. */
export function extractExternal(config: Config, typeName: string, data: Record<string, unknown>): { path: string; source: string; id: string }[] {
  const found: { path: string; source: string; id: string }[] = [];
  visitRefs(config, typeName, data, ({ kind, site, path, value }) => {
    if (kind === "external" && typeof value === "string" && value !== "") found.push({ path, source: site, id: value });
  });
  return found;
}

/** The rows of the reference index for one entry. */
export function extractRefs(config: Config, typeName: string, data: Record<string, unknown>): RefRow[] {
  const rows: RefRow[] = [];
  visitRefs(config, typeName, data, ({ kind, site, path, value }) => {
    if (kind === "ref" && typeof value === "string") rows.push({ site, path, position: 0, target: value });
    if (kind === "refs" && Array.isArray(value)) {
      value.forEach((target, position) => {
        if (typeof target === "string") rows.push({ site, path, position, target });
      });
    }
    if (kind === "link" && typeof value === "object" && (value as { type?: string }).type === "internal") {
      rows.push({ site, path, position: 0, target: (value as { ref: string }).ref });
    }
  });
  return rows;
}
