import type { JSX } from "@solidjs/web";
import TitlePicker, { type PickGroup } from "./TitlePicker";

export interface Place {
  path?: string;
  geoLocation?: { name?: string; displayName?: string; type?: string; typeDisplayName?: string };
}
type Query = { items?: Place[] } | undefined;

const ORDER = ["Countries", "Country", "State", "Metropolitan Statistical Area", "County"];
// The live picker names each group by its kind of place, in the singular, as the place's own type says it.
const KIND: Readonly<Record<string, string>> = { Countries: "Countries", Country: "Country", State: "State", "Metropolitan Statistical Area": "Metro area", County: "County" };
const nameOf = (place: Place) => place.geoLocation?.displayName || place.geoLocation?.name || place.path || "";
const listed = (query: unknown) => ((query as Query)?.items ?? []).filter((place): place is Place & { path: string } => Boolean(place.path));

/** The other places a question is answered for, by kind of place, and the top ones first (PICK-1). */
export function placeGroups(siblings: unknown, top: unknown): PickGroup[] {
  const byKind = new Map<string, { name: string; path: string }[]>();
  for (const place of listed(siblings)) {
    const type = place.geoLocation?.type ?? "Other";
    const places = byKind.get(type) ?? [];
    places.push({ name: nameOf(place), path: place.path });
    byKind.set(type, places);
  }
  const rank = (type: string) => (ORDER.includes(type) ? ORDER.indexOf(type) : ORDER.length);
  const groups = [...byKind]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([type, places]) => ({ kind: listed(siblings).find((place) => place.geoLocation?.type === type)?.geoLocation?.typeDisplayName || KIND[type] || type, items: places.sort((a, b) => a.name.localeCompare(b.name)) }));
  const topPlaces = listed(top).map((place) => ({ name: nameOf(place), path: place.path }));
  return topPlaces.length > 0 ? [{ kind: "Top locations", items: topPlaces }, ...groups] : groups;
}

/**
 * The kinds of place there is more than one of, as a reader would say them: "state or county". The live site's card
 * asks the reader to pick another of these.
 */
export function placeKinds(siblings: unknown): string {
  const kinds = new Map<string, number>();
  for (const place of listed(siblings)) {
    const kind = (place.geoLocation?.typeDisplayName || place.geoLocation?.type || "").toLowerCase();
    if (kind) kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  const rank = (kind: string) => {
    const at = ORDER.findIndex((type) => type.toLowerCase() === kind || KIND[type]?.toLowerCase() === kind);
    return at < 0 ? ORDER.length : at;
  };
  const many = [...kinds].filter(([, count]) => count > 1).map(([kind]) => kind).sort((a, b) => rank(a) - rank(b));
  if (many.length <= 2) return many.join(" or ");
  return `${many.slice(0, -1).join(", ")}, or ${many.at(-1)}`;
}

/**
 * A title with its place as a picker: the place opens a list of the other places this question is answered for, and
 * each goes to its page. The live site's search in the list is left out.
 */
export default function LocationPicker(props: { titleHtml?: string; title?: string; siblings?: unknown; top?: unknown }): JSX.Element {
  return <TitlePicker titleHtml={props.titleHtml} title={props.title} groups={placeGroups(props.siblings, props.top)} label="Choose a location" />;
}
