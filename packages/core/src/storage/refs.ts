import type { Block } from "../content/blocks";
import { walkBlocks } from "../content/blocks";
import { componentSiteId, typeSiteId, type CmsConfig } from "../schema/config";
import { fieldsOf, isRef, itemOf, type AnyField, type FieldMap } from "../schema/fields";

export const LINK_SITE = "#link";

export interface RefRow {
  site: string;
  path: string;
  position: number;
  target: string;
}

type Config = Pick<CmsConfig, "types" | "components">;

/** A reference found in content. `replace` swaps the stored value for a resolved one. */
export interface RefVisit {
  kind: "ref" | "refs" | "link";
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
  else if (nested && typeof value === "object") visitFields(config, nested, value as Record<string, unknown>, site, `${sitePath}.`, `${path}.`, visit);
  else if (item && Array.isArray(value)) {
    const list = value as unknown as Record<number, unknown>;
    value.forEach((_entry, index) => visitField(config, item, list, index, site, sitePath, `${path}.${index}`, visit));
  } else if (field.kind === "blocks" && Array.isArray(value)) {
    for (const block of walkBlocks(value as Block[])) {
      const def = config.components.get(block.type);
      if (def) visitFields(config, def.props, block.props, (p) => componentSiteId(def.name, p), "", `${path}/${block.id}/`, visit);
    }
  }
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

/** Calls `visit` for every reference in an entry's data: fields, nested objects and arrays, and block props. */
export function visitRefs(config: Config, typeName: string, data: Record<string, unknown>, visit: (found: RefVisit) => void): void {
  const def = config.types.get(typeName);
  if (def) visitFields(config, def.fields, data, (path) => typeSiteId(typeName, path), "", "", visit);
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
