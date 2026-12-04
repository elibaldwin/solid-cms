// How the picker's search reads and ranks what it lists (PLACES-2): folded to lower case without accents or punctuation;
// a query word found at a word's start, inside a word, or within a letter or two of one (two for eight letters and
// more); names above the subtitle and other names, a word's start above its middle above a near miss, a name that
// starts with the query first, then the list's own order.
import type { PlaceBlock } from "./places";

/** One choice the search can find: what its row shows, where it goes, and the words it is found by. */
export interface Findable {
  label: string;
  sub: string;
  href: string;
  /** Its names, folded: a match here ranks first. */
  names: string[];
  /** Its subtitle and other names, folded. */
  others: string[];
}

/** Lower case, without accents, apostrophes or punctuation, words one space apart. */
export const foldText = (text: string | undefined) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** A name as an address writes it. */
export const slugText = (text: string | undefined) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** How many edits apart two words are (a swap of neighbours is one), or more than `most`. */
function nearness(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, at) => at);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let k = 1; k <= b.length; k++) {
      const cost = a[i - 1] === b[k - 1] ? 0 : 1;
      let best = Math.min(row[k]! + 1, next[k - 1]! + 1, row[k - 1]! + cost);
      if (i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1]) best = Math.min(best, before[k - 2]! + 1);
      next.push(best);
    }
    before = row;
    row = next;
  }
  return row[b.length]!;
}

/** How a query word is found among a field's words: 0 at a word's start, 1 inside one, 2 near one, -1 not at all. */
function wordMatch(word: string, words: readonly string[]): number {
  let found = -1;
  for (const each of words) {
    if (each.startsWith(word)) return 0;
    if (word.length > 1 && each.indexOf(word) > 0) found = 1;
    else if (found < 0 && word.length >= 4) {
      const most = word.length >= 8 ? 2 : 1;
      const near = Math.min(nearness(word, each, most), nearness(word, each.slice(0, word.length), most), nearness(word, each.slice(0, word.length + 1), most), nearness(word, each.slice(0, word.length - 1), most));
      if (near <= most) found = 2;
    }
  }
  return found;
}

/** The worst way any query word is found in a field, or -1 when one isn't. */
function fieldMatch(words: readonly string[], field: string): number {
  if (!field) return -1;
  const parts = field.split(" ");
  let worst = 0;
  for (const word of words) {
    const kind = wordMatch(word, parts);
    if (kind < 0) return -1;
    worst = Math.max(worst, kind);
  }
  return worst;
}

/** The choices that match a query, best first. An empty query matches none. */
export function rankPlaces<T extends Findable>(places: readonly T[], query: string): T[] {
  const folded = foldText(query);
  if (!folded) return [];
  const words = folded.split(" ");
  const found: { place: T; score: number; lead: boolean; at: number }[] = [];
  places.forEach((place, at) => {
    let score = 9;
    let lead = false;
    for (const name of place.names) {
      const kind = fieldMatch(words, name);
      if (kind >= 0 && kind < score) score = kind;
      if (kind >= 0 && name.startsWith(folded)) lead = true;
    }
    if (score === 9)
      for (const other of place.others) {
        const kind = fieldMatch(words, other);
        if (kind >= 0 && kind + 3 < score) score = kind + 3;
      }
    if (score < 9) found.push({ place, score, lead, at });
  });
  found.sort((a, b) => a.score - b.score || (a.lead === b.lead ? 0 : a.lead ? -1 : 1) || a.at - b.at);
  return found.map((each) => each.place);
}

/** Every place of a question, from its compact block (PLACES-6), as the search finds them. */
export function decodePlaces(block: PlaceBlock): Findable[] {
  const places: Findable[] = [];
  for (const [kindSlug, , entries] of block.k) {
    for (const entry of entries) {
      const [name, path, display, short, subtitle, alternates] = entry;
      const label = (short || display || name) as string;
      const href = path ? (path.startsWith("/") ? path : `${block.p}/${path}`) : `${block.p}/${kindSlug}/${slugText(label)}`;
      const others = [subtitle || "", ...(alternates || [])].filter(Boolean).map(foldText);
      places.push({ label, sub: subtitle || "", href, names: [name, display || "", short || ""].filter(Boolean).map(foldText), others });
    }
  }
  return places;
}
