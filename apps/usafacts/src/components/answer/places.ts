// The place picker's lists (PLACES-1, PLACES-2, PLACES-6): the first list drawn as links, as the live picker's
// (geo-picker-v2-modal-content.tsx, read for its rules), and every place the question has as one compact block of data,
// which the picker's island searches as the reader types (match.ts), drawing only the matches.
import { snapshot } from "solid-js";
import type { PickGroup, PickItem } from "./TitlePicker";

export interface Place {
  path?: string;
  geoLocation?: {
    name?: string;
    displayName?: string;
    displayNameAbbreviated?: string;
    displaySubtitle?: string;
    alternateNames?: string[];
    type?: string;
    typeDisplayName?: string;
  };
}
type Query = { items?: Place[] } | undefined;

/** The kinds of place in the live picker's order; others follow by name. */
export const PLACE_KINDS = ["Country", "Census Region", "State", "Congressional District", "County", "Metropolitan Statistical Area", "City", "School District"];

// A page with no place behind it (its place unpublished) has no name to show or search: the picker leaves it out.
const listed = (query: unknown) => ((query as Query)?.items ?? []).filter((place): place is Place & { path: string } => Boolean(place.path && place.geoLocation?.name));
const kindOf = (place: Place) => place.geoLocation?.type || "Other";
const rankOf = (kind: string) => (PLACE_KINDS.includes(kind) ? PLACE_KINDS.indexOf(kind) : PLACE_KINDS.length);
const byKindOrder = (a: string, b: string) => rankOf(a) - rankOf(b) || a.localeCompare(b);
/** The name a row shows: the shortest the place has, as live's. */
export const labelOf = (place: Place) => place.geoLocation?.displayNameAbbreviated || place.geoLocation?.displayName || place.geoLocation?.name || place.path || "";
/** A kind as the live picker words it: its own display name, in lower case. */
const kindLabel = (places: Place[], kind: string) => (places.find((place) => place.geoLocation?.typeDisplayName)?.geoLocation?.typeDisplayName || (kind === "Metropolitan Statistical Area" ? "metro area" : kind)).toLowerCase();
const itemOf = (place: Place & { path: string }): PickItem => ({ name: labelOf(place), path: place.path, ...(place.geoLocation?.displaySubtitle ? { sub: place.geoLocation.displaySubtitle } : {}) });

function byKind(places: (Place & { path: string })[]): [string, (Place & { path: string })[]][] {
  const kinds = new Map<string, (Place & { path: string })[]>();
  for (const place of places) kinds.set(kindOf(place), [...(kinds.get(kindOf(place)) ?? []), place]);
  return [...kinds].sort(([a], [b]) => byKindOrder(a, b));
}

/**
 * The first list (PLACES-1): a section for each kind of place, holding the question's top places of that kind where the
 * site names any (live's ten counties and ten metropolitan areas, the `top` query's values), and otherwise all of them,
 * by name, with the kind's total. The states' section, and one with a single place, start open.
 */
export function placeSections(siblings: unknown, top: unknown): PickGroup[] {
  const topPaths = new Set(listed(top).map((place) => place.path));
  return byKind(listed(siblings)).map(([kind, places]) => {
    const tops = places.filter((place) => topPaths.has(place.path));
    const items = (tops.length > 0 ? tops : places).map(itemOf).sort((a, b) => a.name.localeCompare(b.name));
    return { kind: kindLabel(places, kind), items, total: places.length, open: kind === "State" || items.length === 1 };
  });
}

/**
 * Everything a location picker draws from the question's places, derived once (WIDE-1). The places are other entries,
 * which the page editor can't change, so they are read as a plain copy: nothing subscribes to each of them.
 */
export function placePicker(siblings: unknown, top: unknown): { groups: PickGroup[]; kinds: string; places: PlaceBlock | undefined } {
  const plainSiblings = snapshot(siblings);
  return { groups: placeSections(plainSiblings, snapshot(top)), kinds: placeKinds(plainSiblings), places: placeBlock(plainSiblings) };
}

/** The kinds there is more than one of, as a reader says them: "state, county, or metro area" (live's placeholder). */
export function placeKinds(siblings: unknown): string {
  const many = byKind(listed(siblings))
    .filter(([, places]) => places.length > 1)
    .map(([kind, places]) => kindLabel(places, kind));
  if (many.length <= 2) return many.join(" or ");
  return `${many.slice(0, -1).join(", ")}, or ${many.at(-1)}`;
}

/** A place's slug as its address writes it, from the name a row shows. The picker's search derives it the same way (match.ts). */
export const slugOf = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** One place in the block: its name, then what can't be derived from it, 0 where it can, the trailing ones left off. */
export type PlaceEntry = [name: string, path?: string | 0, displayName?: string | 0, abbreviated?: string | 0, subtitle?: string | 0, alternateNames?: string[] | 0];
/** Every place a question has (PLACES-6): its path, and each kind's slug and name with its places. */
export interface PlaceBlock {
  p: string;
  k: [kindSlug: string, kind: string, places: PlaceEntry[]][];
}

/**
 * The question's places as one compact block. A place's address is the question's path, its kind's slug and the slug of
 * the name its row shows; one whose page is elsewhere carries the rest of its path, or the whole of it.
 */
export function placeBlock(siblings: unknown): PlaceBlock | undefined {
  const places = listed(siblings);
  if (places.length === 0) return undefined;
  const split = places.map((place) => place.path.split("/"));
  let common = split[0]!.slice(0, -1);
  for (const parts of split) while (common.some((part, at) => parts[at] !== part)) common = common.slice(0, -1);
  const p = common.join("/");
  return {
    p,
    k: byKind(places).map(([kind, list]) => {
      const tails = list.map((place) => place.path.slice(p.length + 1).split("/"));
      const counts = new Map<string, number>();
      for (const tail of tails) if (tail.length === 2) counts.set(tail[0]!, (counts.get(tail[0]!) ?? 0) + 1);
      const kindSlug = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      const entries = list
        .map((place) => {
          const geo = place.geoLocation ?? {};
          const name = geo.name || labelOf(place);
          const display = geo.displayName && geo.displayName !== name ? geo.displayName : 0;
          const abbreviated = geo.displayNameAbbreviated && geo.displayNameAbbreviated !== (geo.displayName || name) ? geo.displayNameAbbreviated : 0;
          const derived = `${p}/${kindSlug}/${slugOf(labelOf(place))}`;
          const path = place.path === derived ? 0 : place.path.startsWith(`${p}/`) ? place.path.slice(p.length + 1) : place.path;
          const entry: PlaceEntry = [name, path, display, abbreviated, geo.displaySubtitle || 0, geo.alternateNames?.length ? geo.alternateNames : 0];
          while (entry.length > 1 && entry.at(-1) === 0) entry.pop();
          return { label: labelOf(place), entry };
        })
        .sort((a, b) => a.label.localeCompare(b.label))
        .map((each) => each.entry);
      return [kindSlug, kindLabel(list, kind), entries];
    }),
  };
}
