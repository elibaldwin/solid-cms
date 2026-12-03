import type { IndexEntry } from "./analyze";
import type { BuilderEntry } from "./builder";

/**
 * IMP-7: entries of one model that stand for one thing. Those with the same key are one group; the load keeps the one
 * most published entries refer to (a tie: the one made later, then the lower id), points every reference to the others
 * at it, gives it their names in `alternate`, and loads none of the others.
 */
export interface Merge {
  key: (data: Record<string, unknown>) => string | undefined;
  /** The list field the kept entry takes the others' names into. */
  alternate?: string;
  /** The names an entry goes by. */
  names?: (data: Record<string, unknown>) => readonly unknown[];
}

/** IMP-8: entries of a model left out when `when` holds and no entry in the export, published or not, refers to them. */
export type DropUnreferenced = (data: Record<string, unknown>) => boolean;

export interface MergePlan {
  /** A left-out entry's id, to the one kept in its place. */
  into: Map<string, string>;
  /** Names each kept entry takes from the ones merged into it. */
  names: Map<string, string[]>;
  /** Entries left out because nothing refers to them. */
  dropped: Set<string>;
  merges: { model: string; kept: string; left: string[]; moved: number }[];
}

export async function planMerges(
  index: readonly IndexEntry[],
  entries: (model: string) => AsyncIterable<BuilderEntry>,
  options: { merge?: Readonly<Record<string, Merge>> | undefined; dropUnreferenced?: Readonly<Record<string, DropUnreferenced>> | undefined },
): Promise<MergePlan> {
  const plan: MergePlan = { into: new Map(), names: new Map(), dropped: new Set(), merges: [] };
  const used = new Map<string, number>();
  const referred = new Set<string>();
  for (const entry of index) {
    for (const target of entry.refs ?? []) {
      referred.add(target);
      if (entry.published) used.set(target, (used.get(target) ?? 0) + 1);
    }
  }
  for (const [model, merge] of Object.entries(options.merge ?? {})) {
    const groups = new Map<string, BuilderEntry[]>();
    for await (const entry of entries(model)) {
      const key = merge.key(entry.data ?? {});
      if (key !== undefined) (groups.get(key) ?? groups.set(key, []).get(key)!).push(entry);
    }
    for (const key of [...groups.keys()].sort()) {
      const group = groups.get(key)!;
      if (group.length < 2) continue;
      const ranked = [...group].sort((a, b) => (used.get(b.id) ?? 0) - (used.get(a.id) ?? 0) || (b.createdDate ?? 0) - (a.createdDate ?? 0) || a.id.localeCompare(b.id));
      const [kept, ...left] = ranked as [BuilderEntry, ...BuilderEntry[]];
      const own = new Set((merge.names?.(kept.data ?? {}) ?? []).filter((name): name is string => typeof name === "string").map((name) => name.trim().toLowerCase()));
      const taken: string[] = [];
      for (const each of left) {
        plan.into.set(each.id, kept.id);
        for (const name of merge.names?.(each.data ?? {}) ?? []) {
          if (typeof name !== "string" || name.trim() === "" || own.has(name.trim().toLowerCase())) continue;
          own.add(name.trim().toLowerCase());
          taken.push(name.trim());
        }
      }
      if (merge.alternate && taken.length > 0) plan.names.set(kept.id, taken);
      plan.merges.push({ model, kept: kept.id, left: left.map((each) => each.id), moved: left.reduce((sum, each) => sum + (used.get(each.id) ?? 0), 0) });
    }
  }
  for (const [model, when] of Object.entries(options.dropUnreferenced ?? {})) {
    const found: string[] = [];
    for await (const entry of entries(model)) if (!referred.has(entry.id) && !plan.into.has(entry.id) && when(entry.data ?? {})) found.push(entry.id);
    for (const id of found.sort()) plan.dropped.add(id);
  }
  return plan;
}
