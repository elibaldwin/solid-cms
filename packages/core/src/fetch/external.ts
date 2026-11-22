import type { CmsConfig } from "../schema/config";
import { fieldsOf, itemOf, type AnyField, type FieldMap } from "../schema/fields";

/** Another system the content refers into, such as a commerce platform. The host provides one per source name. */
export interface ExternalSource {
  /** What the source knows about each id, by id. Ids it doesn't know are left out. Called once per page for all of them. */
  resolve(ids: readonly string[]): Promise<Readonly<Record<string, unknown>>>;
  /** For a source whose answers change after a page used them (an answer that came late, a new price): it calls `changed` with their ids, and the host drops the pages that show them. */
  watch?(changed: (ids: readonly string[]) => void): void;
}

export type ExternalSources = Readonly<Record<string, ExternalSource>>;

interface Slot {
  source: string;
  id: string;
  set(value: unknown): void;
}

type Config = Pick<CmsConfig, "types" | "components">;

function fieldSlots(field: AnyField, holder: Record<string | number, unknown>, key: string | number, slots: Slot[]): void {
  const value = holder[key];
  if (value === undefined || value === null) return;
  if (field.kind === "external") {
    if (typeof value === "string" && value !== "") slots.push({ source: (field as unknown as { source: string }).source, id: value, set: (next) => void (holder[key] = next) });
    return;
  }
  const item = itemOf(field);
  if (item && Array.isArray(value)) value.forEach((_entry, index) => fieldSlots(item, value as unknown as Record<number, unknown>, index, slots));
  const nested = fieldsOf(field);
  if (nested && typeof value === "object" && !Array.isArray(value)) fieldsSlots(nested, value as Record<string, unknown>, slots);
}

const fieldsSlots = (fields: FieldMap, holder: Record<string, unknown>, slots: Slot[]) => {
  for (const [name, field] of Object.entries(fields)) fieldSlots(field, holder, name, slots);
};

/**
 * Finds every external id in read content: in blocks' props, in projected entries (anything with an id and the name
 * of a content type), in query results, at any depth. `fields` are those of the object at the top, when it has no type.
 */
export function externalSlots(config: Config, value: unknown, slots: Slot[], fields?: FieldMap): Slot[] {
  if (Array.isArray(value)) {
    for (const item of value) externalSlots(config, item, slots);
    return slots;
  }
  if (typeof value !== "object" || value === null) return slots;
  const record = value as Record<string, unknown>;
  if (fields) fieldsSlots(fields, record, slots);
  else if (typeof record.type === "string" && typeof record.id === "string") {
    const component = typeof record.props === "object" && record.props !== null ? config.components.get(record.type) : undefined;
    if (component) fieldsSlots(component.props, record.props as Record<string, unknown>, slots);
    else {
      const type = config.types.get(record.type);
      if (type) fieldsSlots(type.fields, record, slots);
    }
  }
  for (const nested of Object.values(record)) if (typeof nested === "object" && nested !== null) externalSlots(config, nested, slots);
  return slots;
}

/** Resolves slots with one call per source, and returns the ids each source was asked for, as cache tags. */
export async function resolveExternal(sources: ExternalSources, slots: readonly Slot[]): Promise<string[]> {
  const bySource = new Map<string, Slot[]>();
  for (const slot of slots) bySource.set(slot.source, [...(bySource.get(slot.source) ?? []), slot]);
  const tags: string[] = [];
  await Promise.all(
    [...bySource].map(async ([name, found]) => {
      const source = sources[name];
      if (!source) throw new Error(`Content refers to the external source "${name}", which the host hasn't provided.`);
      const ids = [...new Set(found.map((slot) => slot.id))].sort();
      const answers = await source.resolve(ids);
      for (const slot of found) slot.set(answers[slot.id] ?? null);
      for (const id of ids) tags.push(externalTag(name, id));
    }),
  );
  return tags;
}

/** The cache tag of an external id: a host that learns the id changed (a price, the stock) invalidates it. */
export const externalTag = (source: string, id: string) => `external:${source}:${id}`;
