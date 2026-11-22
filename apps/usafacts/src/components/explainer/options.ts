import type { PickGroup } from "../answer/TitlePicker";

/** How an explainer names what it is about, as the site stored it (agencyJson, pickerJson). */
interface Named {
  displayNameWithAcronym?: string;
  displayName?: string;
  filterValue?: string;
  type?: string;
  typeDisplayName?: string;
}

/** An explainer that answers the same question, from the page type's pickerOptions query. */
interface Option {
  path?: string;
  agencyJson?: Named | null;
  pickerJson?: Named | null;
}

const numeric = new Intl.Collator("en-US", { numeric: true });
const nameOf = (named: Named) => named.displayNameWithAcronym || named.displayName || named.filterValue || "";

/** Each page once, by what its stored names say, in the order a reader counts: 2nd before 10th. */
function items(options: unknown, of: (option: Option) => Named | null | undefined) {
  const seen = new Set<string>();
  const found: { name: string; path: string; named: Named }[] = [];
  for (const option of (options as { items?: Option[] } | undefined)?.items ?? []) {
    const named = of(option);
    if (!named || !option.path || seen.has(option.path) || !nameOf(named)) continue;
    seen.add(option.path);
    found.push({ name: nameOf(named), path: option.path, named });
  }
  return found.sort((a, b) => numeric.compare(a.name, b.name));
}

/** The agencies other explainers of this question are about, as one list (PICK-2). One page alone has no list. */
export function agencyGroups(options: unknown): PickGroup[] {
  const found = items(options, (option) => option.agencyJson);
  return found.length > 1 ? [{ items: found.map(({ name, path }) => ({ name, path })) }] : [];
}

/**
 * What other explainers of this question are about (PICK-2), grouped by their type when every one has a type, the
 * groups in order of their names. One page alone has no list.
 */
export function anyGroups(options: unknown): PickGroup[] {
  const found = items(options, (option) => option.pickerJson);
  if (found.length <= 1) return [];
  if (!found.every((item) => item.named.type)) return [{ items: found.map(({ name, path }) => ({ name, path })) }];
  const byType = new Map<string, PickGroup>();
  for (const item of found) {
    const kind = item.named.typeDisplayName || item.named.type!;
    const group = byType.get(item.named.type!) ?? { kind, items: [] };
    group.items.push({ name: item.name, path: item.path });
    byType.set(item.named.type!, group);
  }
  return [...byType.values()].sort((a, b) => numeric.compare(a.kind!, b.kind!));
}

/** "Choose a visa", "Choose an amendment": the picker's list, named for what it lists. */
export function chooseLabel(pickerType: string | undefined): string {
  const thing = (pickerType ?? "").trim().toLowerCase().replace(/s$/, "");
  if (!thing) return "Choose an option";
  return `Choose ${/^[aeiou]/.test(thing) ? "an" : "a"} ${thing}`;
}
