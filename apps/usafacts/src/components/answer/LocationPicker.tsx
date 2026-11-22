import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";

export interface Place {
  path?: string;
  geoLocation?: { name?: string; displayName?: string; type?: string; typeDisplayName?: string };
}
type Query = { items?: Place[] } | undefined;

const ORDER = ["Countries", "Country", "State", "Metropolitan Statistical Area", "County"];
const KIND: Readonly<Record<string, string>> = { Countries: "Countries", Country: "Country", State: "States", "Metropolitan Statistical Area": "Metro areas", County: "Counties" };
const nameOf = (place: Place) => place.geoLocation?.displayName || place.geoLocation?.name || place.path || "";

/** The other places a question is answered for, by kind of place, and the top ones first (PICK-1). */
export function placeGroups(siblings: unknown, top: unknown): { kind: string; places: { name: string; path: string }[] }[] {
  const listed = (query: unknown) => ((query as Query)?.items ?? []).filter((place): place is Place & { path: string } => Boolean(place.path));
  const byKind = new Map<string, { name: string; path: string }[]>();
  for (const place of listed(siblings)) {
    const type = place.geoLocation?.type ?? "Other";
    byKind.set(type, [...(byKind.get(type) ?? []), { name: nameOf(place), path: place.path }]);
  }
  const rank = (type: string) => (ORDER.includes(type) ? ORDER.indexOf(type) : ORDER.length);
  const groups = [...byKind]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([type, places]) => ({ kind: KIND[type] ?? type, places: places.sort((a, b) => a.name.localeCompare(b.name)) }));
  const topPlaces = listed(top).map((place) => ({ name: nameOf(place), path: place.path }));
  return topPlaces.length > 0 ? [{ kind: "Top locations", places: topPlaces }, ...groups] : groups;
}

/**
 * A title with its place as a picker: the place opens a list of the other places this question is answered for, and
 * each goes to its page. No script: a disclosure element. The live site's search in the list is left out.
 */
export default function LocationPicker(props: { titleHtml?: string; title?: string; siblings?: unknown; top?: unknown }): JSX.Element {
  const parts = () => {
    const match = /^(.*?)<span id=['"]page-selector['"]>(.*?)<\/span>(.*)$/s.exec(props.titleHtml ?? "");
    return match ? { before: unescape(match[1]!), place: unescape(match[2]!), after: unescape(match[3]!) } : undefined;
  };
  const groups = () => placeGroups(props.siblings, props.top);
  return (
    <Show when={parts() && groups().length > 0} fallback={props.title}>
      {parts()!.before}
      <details class="uf-picker">
        <summary>
          {parts()!.place}
          <span class="uf-picker-caret" aria-hidden="true" />
        </summary>
        <nav class="uf-picker-panel" aria-label="Choose a location">
          <For each={groups()}>
            {(group) => (
              <section>
                <h2 class="uf-picker-kind">{group.kind}</h2>
                <ul>
                  <For each={group.places}>
                    {(place) => (
                      <li>
                        <a href={place.path}>{place.name}</a>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            )}
          </For>
        </nav>
      </details>
      {parts()!.after}
    </Show>
  );
}

/** The few entities a stored title uses, as text. */
function unescape(html: string): string {
  return html.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">");
}
