import { componentsOf, groupBySet, setKey, type SetGroup } from "../audits/component-sets";
import { openReadOnly, publishedPages, readFragments, table } from "../stored";
import { sample } from "../../src/measuring/sample";

// SIDE-1: how the fixed sample in src/measuring/sample.ts was chosen, re-derived from the import. It prints the list it would
// choose, and how it differs from the committed one. The sample itself only changes by the owner's word.
//   bun scripts/fidelity/sample-pick.ts

const db = openReadOnly();
const fragments = await readFragments(db);
const percent = (part: number, whole: number) => `${((100 * part) / whole).toFixed(part / whole < 0.01 ? 2 : 0)}%`;
const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
/** A set described against a reference one: what it adds and what it lacks. */
const against = (components: readonly string[], reference: readonly string[]) => {
  const added = components.filter((name) => !reference.includes(name));
  const missing = reference.filter((name) => !components.includes(name));
  return [...added.map((name) => `+${name}`), ...missing.map((name) => `-${name}`)].join(", ") || "the same set";
};

/** A page of a group, spread out: a question and a place not picked yet where there is one, then a fixed shuffle. */
const usedSegments = new Set<string>();
const hash = (text: string) => [...text].reduce((sum, character) => (Math.imul(sum, 31) + character.charCodeAt(0)) >>> 0, 7);
function spread<T extends { path: string }>(members: readonly T[]): T {
  const fresh = (page: T) => page.path.split("/").slice(2).filter((segment) => !usedSegments.has(segment)).length;
  const chosen = [...members].sort((a, b) => fresh(b) - fresh(a) || hash(a.path) - hash(b.path))[0]!;
  for (const segment of chosen.path.split("/").slice(2)) usedSegments.add(segment);
  return chosen;
}

interface Pick {
  path: string;
  type: string;
  note: string;
}
const picks: Pick[] = [];

// A dozen answer pages: the commonest sets of components, each with the kind of place picked least so far.
{
  const { rows } = await db.query<{ id: string; kind: string | null }>(
    `select a.entry_id as id, g.type as kind from ${table("answer-page")} a left join ${table("geo-location")} g on g.entry_id = a.geo_location and g.stage = 'published' where a.stage = 'published'`,
  );
  const kindOf = new Map(rows.map((row) => [row.id, placeKind(row.kind)]));
  const pages: { type: string; path: string; components: Set<string>; kind: string }[] = [];
  for await (const page of publishedPages(db, "answer-page")) pages.push({ type: "answer-page", path: page.path, components: componentsOf(page.blocks, fragments), kind: kindOf.get(page.id) ?? "other" });
  const groups = groupBySet(pages);
  const byKey = Map.groupBy(pages, (page) => setKey(page.components));
  const kinds = ["country", "state", "county", "metro area"];
  const used = new Map(kinds.map((kind) => [kind, 0]));
  for (const [index, group] of groups.slice(0, 12).entries()) {
    const members = byKey.get(setKey(group.components))!;
    const kind = kinds.filter((each) => members.some((page) => page.kind === each)).sort((a, b) => used.get(a)! - used.get(b)! || kinds.indexOf(a) - kinds.indexOf(b))[0];
    const chosen = spread(members.filter((page) => kind === undefined || page.kind === kind));
    if (kind) used.set(kind, used.get(kind)! + 1);
    const shape = index === 0 ? "the commonest set" : `the ${ordinal(index + 1)} commonest set (${against(group.components, groups[0]!.components)})`;
    picks.push({ type: "answer-page", path: chosen.path, note: `${shape}, ${group.pages.toLocaleString("en-US")} pages (${percent(group.pages, pages.length)}); a ${chosen.kind}` });
  }
}

// Eight articles across the formats and the banners: one for each pairing below, the commonest set within it.
{
  const { rows } = await db.query<{ id: string; format: string | null; theme: string | null; hero: boolean }>(
    `select entry_id as id, content_format as format, page_banner->>'pageBannerTheme' as theme, coalesce((viz_banner->'heroViz'->>'show')::boolean, false) as hero from ${table("article-page")} where stage = 'published'`,
  );
  const fields = new Map(rows.map((row) => [row.id, row]));
  const pages: { type: string; path: string; components: Set<string>; id: string }[] = [];
  for await (const page of publishedPages(db, "article-page")) pages.push({ type: "article-page", id: page.id, path: page.path, components: componentsOf(page.blocks, fragments) });
  const buckets: { note: string; match: (row: { format: string | null; theme: string | null; hero: boolean }) => boolean }[] = [
    { note: "an article, in the Green banner", match: (row) => row.format === "article-page" && row.theme === "Green" },
    { note: "an article, in the Purple banner", match: (row) => row.format === "article-page" && row.theme === "Purple" },
    { note: "an article with no format set (the older ones), in the Lavender banner", match: (row) => row.format === null && row.theme === "Lavender" },
    { note: "an article with no banner theme", match: (row) => row.format === "article-page" && row.theme === null },
    { note: "a glossary entry, in the Blue banner", match: (row) => row.format === "glossary-page" && row.theme === "Blue" },
    { note: "brand content, in its own banner", match: (row) => row.format === "brand-content-page" && row.theme === "BRAND_CONTENT" },
    { note: "analyst notes, in the Indigo banner", match: (row) => row.format === "analyst-notes-page" && row.theme === "Indigo" },
    { note: "a viz lab page with a hero chart (the visual banner)", match: (row) => row.format === "viz-lab-page" && row.hero },
  ];
  for (const bucket of buckets) {
    const members = pages.filter((page) => bucket.match(fields.get(page.id)!));
    const top = groupBySet(members)[0];
    if (!top) {
      console.warn(`No published article is ${bucket.note}.`);
      continue;
    }
    picks.push({ type: "article-page", path: top.path, note: `${bucket.note}; its commonest set, ${top.pages} of ${members.length}` });
  }
}

// Four explainers: the commonest set with each kind of title picker, then the commonest set left.
{
  const pages: { type: string; path: string; components: Set<string> }[] = [];
  for await (const page of publishedPages(db, "explanser-page")) pages.push({ type: "explanser-page", path: page.path, components: componentsOf(page.blocks, fragments) });
  const groups = groupBySet(pages);
  const byKey = Map.groupBy(pages, (page) => setKey(page.components));
  const chosen: SetGroup[] = [];
  for (const picker of ["GeoPickerTitle", "AgencyPickerTitle", "AnyPickerTitle"]) {
    const group = groups.find((each) => each.components.includes(picker) && !chosen.includes(each));
    if (group) chosen.push(group);
  }
  for (const group of groups) if (chosen.length < 4 && !chosen.includes(group)) chosen.push(group);
  for (const group of chosen) {
    const picker = ["GeoPickerTitle", "AgencyPickerTitle", "AnyPickerTitle"].find((name) => group.components.includes(name));
    const rank = groups.indexOf(group) + 1;
    picks.push({ type: "explanser-page", path: spread(byKey.get(setKey(group.components))!).path, note: `${picker ? `with ${picker}; ` : ""}the ${rank === 1 ? "commonest" : `${ordinal(rank)} commonest`} set, ${group.pages} of ${pages.length}` });
  }
}

// The home page, and the first three topic pages in the header's menu.
picks.push({ type: "basic-page", path: "/", note: "the home page" });
{
  const { rows } = await db.query<{ items: { url?: string; title?: string }[] | null }>(`select primary_menu_items_desktop as items from ${table("header")} where stage = 'published'`);
  const menu = (rows[0]?.items ?? []).map((item) => ({ title: item.title ?? "", path: (item.url ?? "").replace(/\/+$/, "") || "/" }));
  const { rows: hubs } = await db.query<{ path: string }>(`select path from ${table("basic-page")} where stage = 'published' and content_format = 'hub-page'`);
  const isHub = new Set(hubs.map((row) => row.path));
  for (const item of menu.filter((each) => isHub.has(each.path)).slice(0, 3)) picks.push({ type: "basic-page", path: item.path, note: `a topic page, "${item.title}" in the header's menu` });
}

// A guide, the one using the most components, and the report.
{
  const pages: { path: string; components: Set<string> }[] = [];
  for await (const page of publishedPages(db, "guide-page")) pages.push({ path: page.path, components: componentsOf(page.blocks, fragments) });
  const guide = pages.sort((a, b) => b.components.size - a.components.size || (a.path < b.path ? -1 : 1))[0];
  if (guide) picks.push({ type: "guide-page", path: guide.path, note: `a guide, the one with the most components (${guide.components.size})` });
  for await (const page of publishedPages(db, "snapshot-guide-page")) picks.push({ type: "snapshot-guide-page", path: page.path, note: "the report" });
}
await db.close();

function placeKind(type: string | null): string {
  switch (type) {
    case "Country":
    case "Countries":
      return "country";
    case "State":
      return "state";
    case "County":
      return "county";
    case "Metropolitan Statistical Area":
      return "metro area";
    default:
      return type?.toLowerCase() ?? "place of no kind";
  }
}

console.log(`export const sample: readonly SamplePage[] = [\n${picks.map((pick) => `  { type: ${JSON.stringify(pick.type)}, path: ${JSON.stringify(pick.path)}, note: ${JSON.stringify(pick.note)} },`).join("\n")}\n];`);
const committed = new Set(sample.map((page) => page.path));
const derived = new Set(picks.map((pick) => pick.path));
const gone = [...committed].filter((path) => !derived.has(path));
const fresh = [...derived].filter((path) => !committed.has(path));
console.error(gone.length + fresh.length === 0 ? "The committed sample is what these queries choose." : `The committed sample differs. Not chosen now: ${gone.join(", ") || "none"}. Newly chosen: ${fresh.join(", ") || "none"}.`);
