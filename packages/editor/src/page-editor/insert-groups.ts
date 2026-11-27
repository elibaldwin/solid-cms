import type { CmsConfig } from "@cms/core";

export interface InsertGroupView {
  name: string;
  /** Where it starts: the config's word, before a person folds or opens it. */
  folded: boolean;
  items: string[];
}

const DEFAULT_GROUP = "Components";

/**
 * The Insert panel's groups for the components that may be added (INSERT-1): the config's groups first, in its order,
 * each with the components it lists in that order and then those that declare it; then the other declared groups, in
 * the order they first appear. A group with nothing to add here is left out.
 */
export function insertGroups(config: CmsConfig, names: readonly string[]): InsertGroupView[] {
  const configured = config.editor.insert ?? [];
  const placed = new Map<string, { group: string; at: number }>();
  for (const group of configured) (group.components ?? []).forEach((name, at) => placed.set(name, { group: group.name, at }));
  const groupOf = (name: string) => placed.get(name)?.group ?? config.components.get(name)?.group ?? DEFAULT_GROUP;
  const order = configured.map((group) => group.name);
  for (const name of names) if (!order.includes(groupOf(name))) order.push(groupOf(name));
  const rank = (name: string) => placed.get(name)?.at ?? Number.POSITIVE_INFINITY;
  return order
    .map((group) => ({
      name: group,
      folded: configured.find((each) => each.name === group)?.folded ?? false,
      items: names
        .filter((name) => groupOf(name) === group)
        .map((name, index) => ({ name, index }))
        .sort((a, b) => rank(a.name) - rank(b.name) || a.index - b.index)
        .map((each) => each.name),
    }))
    .filter((group) => group.items.length > 0);
}
