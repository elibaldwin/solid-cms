import type { ComponentDef, SlotMap } from "./component";
import type { FieldMap } from "./fields";

export interface PageTypeDef<Name extends string = string, Fields extends FieldMap = FieldMap> {
  readonly name: Name;
  /** Route pattern, e.g. "/*path" or "/blog/:slug". */
  readonly route: string;
  readonly fields: Fields;
  /** Names of the components allowed at the top level of the block tree. */
  readonly allow: readonly string[];
}

export function page<const Name extends string, Fields extends FieldMap>(
  name: Name,
  def: { route: string; fields?: Fields; allow: readonly (ComponentDef | string)[] },
): PageTypeDef<Name, Fields> {
  return {
    name,
    route: def.route,
    fields: def.fields ?? ({} as Fields),
    allow: def.allow.map((entry) => (typeof entry === "string" ? entry : entry.name)),
  };
}

export interface CmsConfigInput<Impl> {
  components: readonly ComponentDef<string, FieldMap, SlotMap, Impl>[];
  pages: readonly PageTypeDef[];
}

export interface CmsConfig<Impl = unknown> {
  readonly components: ReadonlyMap<string, ComponentDef<string, FieldMap, SlotMap, Impl>>;
  readonly pages: ReadonlyMap<string, PageTypeDef>;
}

export class ConfigError extends Error {}

export function defineConfig<Impl>(input: CmsConfigInput<Impl>): CmsConfig<Impl> {
  const components = new Map<string, ComponentDef<string, FieldMap, SlotMap, Impl>>();
  for (const def of input.components) {
    if (components.has(def.name)) throw new ConfigError(`Component "${def.name}" is registered twice.`);
    components.set(def.name, def);
  }
  const known = (name: string, where: string) => {
    if (!components.has(name)) throw new ConfigError(`${where} allows unknown component "${name}".`);
  };
  for (const def of components.values()) {
    for (const [slot, slotDef] of Object.entries(def.slots)) {
      for (const name of slotDef.allow ?? []) known(name, `Slot "${def.name}.${slot}"`);
    }
  }
  const pages = new Map<string, PageTypeDef>();
  for (const def of input.pages) {
    if (pages.has(def.name)) throw new ConfigError(`Page type "${def.name}" is declared twice.`);
    for (const name of def.allow) known(name, `Page type "${def.name}"`);
    pages.set(def.name, def);
  }
  return { components, pages };
}
