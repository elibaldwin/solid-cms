// The place picker's lists (PLACES-1, PLACES-2, PLACES-6): the first list drawn as links, as the live picker's
// (geo-picker-v2-modal-content.tsx, read for its rules), and every place the question has as one compact block of data,
// which the panel's script searches as the reader types, drawing only the matches.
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

/** The kinds there is more than one of, as a reader says them: "state, county, or metro area" (live's placeholder). */
export function placeKinds(siblings: unknown): string {
  const many = byKind(listed(siblings))
    .filter(([, places]) => places.length > 1)
    .map(([kind, places]) => kindLabel(places, kind));
  if (many.length <= 2) return many.join(" or ");
  return `${many.slice(0, -1).join(", ")}, or ${many.at(-1)}`;
}

/** A place's slug as its address writes it, from the name a row shows. The picker's script derives it the same way. */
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

/** JSON for a script element: nothing in it can close the element or start markup. */
export const scriptJson = (value: unknown) => JSON.stringify(value).replace(/[<>&]/g, (char) => "\\" + "u" + char.charCodeAt(0).toString(16).padStart(4, "0"));

/**
 * How the picker's search reads and ranks places (PLACES-2), as the script the page carries: folded to lower case
 * without accents or punctuation; a query word found at a word's start, inside a word, or within a letter or two of one
 * (two for eight letters and more); names (weight 2) above the subtitle and other names (weight 1), a word's start
 * above its middle above a near miss, a name that starts with the query first, then the list's own order.
 */
export const PLACE_MATCH = String.raw`
function foldText(text) {
  return String(text || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function slugText(text) {
  return String(text || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function nearness(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  var before = [], row = [];
  for (var j = 0; j <= b.length; j++) row.push(j);
  for (var i = 1; i <= a.length; i++) {
    var next = [i];
    for (var k = 1; k <= b.length; k++) {
      var cost = a[i - 1] === b[k - 1] ? 0 : 1;
      var best = Math.min(row[k] + 1, next[k - 1] + 1, row[k - 1] + cost);
      if (i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1]) best = Math.min(best, before[k - 2] + 1);
      next.push(best);
    }
    before = row;
    row = next;
  }
  return row[b.length];
}
function wordMatch(word, words) {
  var found = -1;
  for (var i = 0; i < words.length; i++) {
    var each = words[i];
    if (each.indexOf(word) === 0) return 0;
    if (word.length > 1 && each.indexOf(word) > 0) found = 1;
    else if (found < 0 && word.length >= 4) {
      var most = word.length >= 8 ? 2 : 1;
      var near = Math.min(nearness(word, each, most), nearness(word, each.slice(0, word.length), most), nearness(word, each.slice(0, word.length + 1), most), nearness(word, each.slice(0, word.length - 1), most));
      if (near <= most) found = 2;
    }
  }
  return found;
}
function fieldMatch(words, field) {
  if (!field) return -1;
  var parts = field.split(" "), worst = 0;
  for (var i = 0; i < words.length; i++) {
    var kind = wordMatch(words[i], parts);
    if (kind < 0) return -1;
    worst = Math.max(worst, kind);
  }
  return worst;
}
function rankPlaces(places, query) {
  var folded = foldText(query);
  if (!folded) return [];
  var words = folded.split(" "), found = [];
  for (var i = 0; i < places.length; i++) {
    var place = places[i], score = 9, lead = false;
    for (var n = 0; n < place.names.length; n++) {
      var kind = fieldMatch(words, place.names[n]);
      if (kind >= 0 && kind < score) score = kind;
      if (kind >= 0 && place.names[n].indexOf(folded) === 0) lead = true;
    }
    if (score === 9) for (var o = 0; o < place.others.length; o++) {
      var other = fieldMatch(words, place.others[o]);
      if (other >= 0 && other + 3 < score) score = other + 3;
    }
    if (score < 9) found.push({ place: place, score: score, lead: lead, at: i });
  }
  found.sort(function (a, b) { return a.score - b.score || (a.lead === b.lead ? 0 : a.lead ? -1 : 1) || a.at - b.at; });
  return found.map(function (each) { return each.place; });
}
function decodePlaces(block) {
  var places = [];
  block.k.forEach(function (kind) {
    kind[2].forEach(function (entry) {
      var name = entry[0], display = entry[2] || "", short = entry[3] || "", label = short || display || name;
      var path = entry[1] ? (entry[1].charAt(0) === "/" ? entry[1] : block.p + "/" + entry[1]) : block.p + "/" + kind[0] + "/" + slugText(label);
      var others = [entry[4] || ""].concat(entry[5] || []);
      places.push({ label: label, sub: entry[4] || "", href: path, names: [name, display, short].filter(Boolean).map(foldText), others: others.filter(Boolean).map(foldText) });
    });
  });
  return places;
}
`;

/**
 * The panel's script, once a page (the finished page keeps the first copy): it offers the search field, searches the
 * question's block or, in a short list, its own rows, and draws a row for each match, up to 50, with the count beyond.
 * Clearing the field brings the first list back. The arrow keys move between the field and the rows.
 */
export const PICKER_SCRIPT = `(function () {${PLACE_MATCH}
var LIMIT = 50;
function rowsOf(panel) {
  var out = [];
  panel.querySelectorAll("a[href]").forEach(function (link) {
    if (link.closest("[hidden]")) return;
    var name = link.querySelector(".uf-picker-label");
    var label = name ? name.textContent : link.textContent;
    var sub = link.querySelector(".uf-picker-sub");
    out.push({ label: label.trim(), sub: sub ? sub.textContent : "", href: link.getAttribute("href"), names: [foldText(label)], others: sub ? [foldText(sub.textContent)] : [] });
  });
  return out;
}
function placesOf(sheet) {
  if (sheet.cmsPlaces) return sheet.cmsPlaces;
  var id = sheet.getAttribute("data-places"), data = id && document.getElementById(id);
  sheet.cmsPlaces = data ? decodePlaces(JSON.parse(data.textContent)) : rowsOf(sheet.querySelector(".uf-picker-panel"));
  return sheet.cmsPlaces;
}
function links(sheet) {
  var shown = sheet.querySelector(".uf-picker-results:not([hidden])") || sheet.querySelector(".uf-picker-panel");
  return Array.prototype.filter.call(shown.querySelectorAll("a[href]"), function (link) { return link.offsetParent !== null; });
}
function search(sheet, input) {
  var panel = sheet.querySelector(".uf-picker-panel"), results = sheet.querySelector(".uf-picker-results");
  var list = results.querySelector("ul"), more = results.querySelector(".uf-picker-overflow"), none = results.querySelector(".uf-picker-none");
  if (!foldText(input.value)) {
    results.hidden = true;
    panel.hidden = false;
    return;
  }
  var found = rankPlaces(placesOf(sheet), input.value), row = sheet.querySelector(".uf-picker-model li");
  list.replaceChildren();
  found.slice(0, LIMIT).forEach(function (place) {
    var item = row.cloneNode(true), link = item.querySelector("a"), sub = item.querySelector(".uf-picker-sub");
    link.setAttribute("href", place.href);
    item.querySelector(".uf-picker-label").textContent = place.label;
    if (place.sub) sub.textContent = place.sub; else sub.remove();
    list.append(item);
  });
  more.hidden = found.length <= LIMIT;
  more.textContent = found.length > LIMIT ? found.length - LIMIT + more.getAttribute("data-rest") : "";
  none.hidden = found.length > 0;
  results.hidden = false;
  panel.hidden = true;
}
function offer() {
  document.querySelectorAll(".uf-picker-sheet [data-script-only]").forEach(function (each) { each.hidden = false; });
}
document.addEventListener("input", function (event) {
  var input = event.target.closest && event.target.closest(".uf-picker-search input");
  if (input) search(input.closest(".uf-picker-sheet"), input);
});
document.addEventListener("keydown", function (event) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  var sheet = event.target.closest && event.target.closest(".uf-picker-sheet");
  if (!sheet) return;
  var input = sheet.querySelector(".uf-picker-search input"), all = links(sheet), at = all.indexOf(event.target);
  var next = event.target === input ? (event.key === "ArrowDown" ? all[0] : null) : event.key === "ArrowDown" ? all[at + 1] : at > 0 ? all[at - 1] : input;
  if (at < 0 && event.target !== input) return;
  event.preventDefault();
  if (next) next.focus();
});
offer();
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", offer);
})();`;
