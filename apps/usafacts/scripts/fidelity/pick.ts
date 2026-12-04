import { FRAGMENT, walkBlocks, type Block } from "@cms/core";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import config from "../../cms.config";
import { sample } from "../../src/measuring/sample";
import { openReadOnly, publicPageTypes, publishedPages, readFragments, table } from "../stored";

/** LIST-1: the live listings the sample holds: a plain one, a long one, and one with a filter in its address. */
export const LISTINGS = ["/crime/index", "/economy/index", "/government-spending/index?filter=elections"] as const;
/** SEARCH-5: the live search page with no words, a search with results, and one with none. */
export const SEARCHES = [
  ["/search", "the live search page with no words (SEARCH-5)"],
  ["/search?query=unemployment%20rate", "a live search with results (SEARCH-5)"],
  ["/search?query=qzxvbnm", "a live search with no results (SEARCH-5)"],
] as const;
/** TOP-3: a live tag listing, the one page type the sample lacked, asked of usafacts.org once (the owner, 2026-12-02). */
export const TAG_LISTINGS = ["/tags/amendments/index"] as const;

// FID-6: how the fidelity sample in src/measuring/fidelity-sample.ts is chosen, from the import. Every drawn component is on at
// least three of its pages where the content has that many, and each look-changing choice of a component (a select
// prop that names a variant, a size, a color or a background) on at least one. It starts from the side-by-side's
// sample (SIDE-1) and adds the page that meets the most needs still open, until none is; then it tops up to TARGET
// with answer pages of questions it doesn't have yet, since answer pages are nearly every page there is.
//   bun scripts/fidelity/pick.ts           prints what it would choose
//   bun scripts/fidelity/pick.ts --write   writes src/measuring/fidelity-sample.ts
//   bun scripts/fidelity/pick.ts --counts  writes only .data/fidelity-pages.json, the pages each component is on

const TARGET = 120;
/** Select props whose value changes how a component looks. Others (a link's kind, a chart's type, a flag) don't. */
export const LOOK_PROPS = new Set(["pageBannerTheme", "style", "backgroundColor", "size", "arrowColor", "arrowSize", "color", "iconPosition", "variant", "background", "buttonAlignment", "width", "layout", "buttonType", "triggerStyle", "stickyButtonVariant", "position", "backgroundBannerConfig"]);
/** Components that draw nothing of their own. */
const NOT_DRAWN = new Set([FRAGMENT]);

interface Candidate {
  type: string;
  path: string;
  needs: Set<string>;
}

const hash = (text: string) => [...text].reduce((sum, character) => (Math.imul(sum, 31) + character.charCodeAt(0)) >>> 0, 7);

/** The components a page draws and the look choices it makes, fragments followed. */
function needsOf(blocks: readonly Block[], fragments: ReadonlyMap<string, Block[]>, page: Record<string, unknown> | undefined, type: string): Set<string> {
  const found = new Set<string>();
  const seen = new Set<string>();
  const visit = (tree: readonly Block[]) => {
    for (const block of walkBlocks(tree)) {
      if (block.type === FRAGMENT) {
        const id = block.props.fragment;
        if (typeof id === "string" && !seen.has(id)) {
          seen.add(id);
          visit(fragments.get(id) ?? []);
        }
        continue;
      }
      if (NOT_DRAWN.has(block.type)) continue;
      found.add(`c:${block.type}`);
      const def = config.components.get(block.type);
      for (const [name, field] of Object.entries(def?.props ?? {})) {
        if (!LOOK_PROPS.has(name) || (field as { kind?: string }).kind !== "select") continue;
        const value = block.props[name] ?? (field as { default?: unknown }).default;
        if (typeof value === "string" && value) found.add(`v:${block.type}.${name}=${value}`);
      }
    }
  };
  visit(blocks);
  if (page) for (const name of LOOK_PROPS) if (typeof page[name] === "string" && page[name]) found.add(`v:${type}.${name}=${String(page[name])}`);
  return found;
}

if (import.meta.main) {
  const db = openReadOnly();
  const fragments = await readFragments(db);
  const candidates: Candidate[] = [];
  const pagesWith = new Map<string, number>();
  // TOP-3: the shell parts drawn on only some pages of their type: the "Keep exploring" live's route adds where the
  // blocks hold none, and a basic page's video banner.
  const partPages = new Map<string, number>([["shell:keep-exploring", 0]]);
  for (const type of publicPageTypes()) {
    // A page's own look fields (an article's banner theme) are read beside its blocks.
    const own = new Map<string, Record<string, unknown>>();
    if (type === "article-page") {
      const { rows } = await db.query<{ id: string; theme: string | null }>(`select entry_id as id, page_banner->>'pageBannerTheme' as theme from ${table(type)} where stage = 'published'`);
      for (const row of rows) own.set(row.id, { pageBannerTheme: row.theme });
    }
    for await (const page of publishedPages(db, type)) {
      const needs = needsOf(page.blocks, fragments, own.get(page.id), type);
      for (const need of needs) pagesWith.set(need, (pagesWith.get(need) ?? 0) + 1);
      if ((type === "answer-page" || type === "explanser-page") && !needs.has("c:RelatedPages")) partPages.set("shell:keep-exploring", partPages.get("shell:keep-exploring")! + 1);
      candidates.push({ type, path: page.path, needs });
    }
  }
  const { rows: videoPages } = await db.query<{ count: string }>(`select count(*) as count from ${table("basic-page")} where stage = 'published' and (content_format = 'video-detail-page' or coalesce(trim(video_url), '') <> '')`);
  partPages.set("shell:video-banner", Number(videoPages[0]?.count ?? 0));
  await db.close?.();
  const counts = () => JSON.stringify({ ...Object.fromEntries([...pagesWith].filter(([need]) => need.startsWith("c:")).map(([need, pages]) => [need.slice(2), pages])), ...Object.fromEntries(partPages) });
  if (process.argv.includes("--counts")) {
    writeFileSync(resolve(import.meta.dir, "../../.data/fidelity-pages.json"), counts());
    console.log("Wrote .data/fidelity-pages.json.");
    process.exit(0);
  }
  const want = new Map([...pagesWith].map(([need, pages]) => [need, need.startsWith("c:") ? Math.min(3, pages) : 1]));
  const chosen: { type?: string; path: string; note: string }[] = [];
  const met = new Map<string, number>();
  const take = (candidate: Candidate, note: string) => {
    chosen.push({ type: candidate.type, path: candidate.path, note });
    for (const need of candidate.needs) met.set(need, (met.get(need) ?? 0) + 1);
  };
  const byPath = new Map(candidates.map((candidate) => [candidate.path, candidate]));
  for (const page of sample) {
    const candidate = byPath.get(page.path);
    if (candidate) take(candidate, "the side-by-side's sample");
  }
  const open = (candidate: Candidate) => [...candidate.needs].filter((need) => (met.get(need) ?? 0) < want.get(need)!);
  const taken = new Set(chosen.map((page) => page.path));
  for (;;) {
    let best: Candidate | undefined;
    let bestOpen: string[] = [];
    for (const candidate of candidates) {
      if (taken.has(candidate.path)) continue;
      const needs = open(candidate);
      // The rarest need first, so a page is chosen for what only few pages have; then the most needs; then a fixed shuffle.
      const rarity = (list: string[]) => Math.min(...list.map((need) => pagesWith.get(need)!));
      if (needs.length === 0) continue;
      if (!best || needs.length > bestOpen.length || (needs.length === bestOpen.length && (rarity(needs) < rarity(bestOpen) || (rarity(needs) === rarity(bestOpen) && hash(candidate.path) < hash(best.path))))) {
        best = candidate;
        bestOpen = needs;
      }
    }
    if (!best) break;
    const names = bestOpen.map((need) => need.slice(2)).sort();
    take(best, `for ${names.slice(0, 4).join(", ")}${names.length > 4 ? ` and ${names.length - 4} more` : ""}`);
    taken.add(best.path);
  }
  const covered = chosen.length;
  // Topped up with answer pages of questions not in it yet, one each, in a fixed shuffle.
  const questions = new Set(chosen.filter((page) => page.type === "answer-page").map((page) => page.path.split("/")[2]));
  const answers = candidates.filter((candidate) => candidate.type === "answer-page" && !taken.has(candidate.path)).sort((a, b) => hash(a.path) - hash(b.path));
  for (const candidate of answers) {
    if (chosen.length >= TARGET) break;
    const question = candidate.path.split("/")[2];
    if (questions.has(question)) continue;
    questions.add(question);
    take(candidate, "an answer page of another question");
    taken.add(candidate.path);
  }
  // LIST-1: three live topic listings, one with a filter, recorded once each (the owner, 2026-11-25).
  for (const path of LISTINGS) chosen.push({ path, note: "a live topic listing (LIST-1)" });
  for (const path of TAG_LISTINGS) chosen.push({ type: "tag-index-page", path, note: "a live tag listing, the one page type the sample lacked (TOP-3)" });
  for (const [path, note] of SEARCHES) chosen.push({ path, note });
  const short = [...want].filter(([need, count]) => (met.get(need) ?? 0) < count);
  console.log(`${chosen.length} pages: ${sample.length} from the side-by-side, ${covered - sample.length} for the needs, ${chosen.length - covered} topping up. ${want.size} needs (${[...want.keys()].filter((need) => need.startsWith("c:")).length} components, ${[...want.keys()].filter((need) => need.startsWith("v:")).length} look choices); unmet: ${short.length}.`);
  const byType = Map.groupBy(chosen, (page) => page.type ?? "built into the site");
  for (const [type, pages] of byType) console.log(`  ${type}: ${pages.length}`);
  if (process.argv.includes("--write")) {
    const lines = chosen.map((page) => `  { ${page.type ? `type: ${JSON.stringify(page.type)}, ` : ""}path: ${JSON.stringify(page.path)}, note: ${JSON.stringify(page.note)} },`);
    const source = `import type { SamplePage } from "./sample";

// FID-6: the fidelity sample, chosen on ${new Date().toISOString().slice(0, 10)} by scripts/fidelity/pick.ts, whose queries say how. The
// side-by-side's sample (SIDE-1) comes first.
export const fidelitySample: readonly SamplePage[] = [
${lines.join("\n")}
];
`;
    writeFileSync(resolve(import.meta.dir, "../../src/measuring/fidelity-sample.ts"), source);
    writeFileSync(resolve(import.meta.dir, "../../.data/fidelity-pages.json"), counts());
    console.log("Wrote src/measuring/fidelity-sample.ts and .data/fidelity-pages.json.");
  }
}
