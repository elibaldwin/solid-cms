import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { Sideways } from "./sideways";
import type { Collected } from "./collect";
import { LEFT_OUT, STATES, stateShotOf, type StateResult } from "./opened";
import { motionText } from "./motion";
import { CHART_COMPONENTS, readChartShots, shotFor, type Box } from "./charts";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { RecordingMeta } from "./record";
import { slug, WIDTHS } from "./record";
import { addTally, emptyTally, percent, sameColor, type Gap, type Kind, type PageScore, type Rule, type Tally } from "./score";
import { tokensFor, type TokenIndex } from "./tokens";
import { causeOf, NOT_LOOKED } from "./causes";

// FID-5: the report. A table of every component and shell part with its four scores at each width, the pages that use
// it and a rank; a sheet for each, with the same instance from both sites and each mismatch as "live → here", with
// the token the live value equals.

export interface PageResult {
  path: string;
  type?: string;
  width: number;
  score: PageScore;
  /** FID-9: the states opened on each side; FID-15: the live page's controls that open something. */
  states?: { live: StateResult[]; here: StateResult[] };
  /** ANIM-5: each stepping component's motion, a step forward and one back, on each side. */
  steps?: { live: import("./motion").StepRead[]; here: import("./motion").StepRead[] };
  controls?: NonNullable<Collected["controls"]>;
  headerScroll?: { live: Collected["headerScroll"]; here: Collected["headerScroll"] };
  /** Components here measured by an inner box they name (data-fid-box), listed so none redefines a block unseen. */
  innerBoxes?: string[];
  /** MATCH-9, at 390: each side's reading of how far the page is wider than the screen. */
  sideways?: { live?: Sideways; here?: Sideways };
  /** MATCH-5: the page's tallies by component and look. */
  variants?: Record<string, Tally>;
}

/** MATCH-5: each component the sample draws in more than one look, a row per look, against FID-10. */
export function variantLines(results: readonly PageResult[]): { summary: string; lines: string[] } {
  const byVariant = new Map<string, Map<number, Tally>>();
  for (const result of results) for (const [key, tally] of Object.entries(result.variants ?? {})) {
    const byWidth = byVariant.get(key) ?? byVariant.set(key, new Map()).get(key)!;
    addTally(byWidth.get(result.width) ?? byWidth.set(result.width, emptyTally()).get(result.width)!, tally);
  }
  const components = new Map<string, string[]>();
  for (const key of byVariant.keys()) {
    const [component] = key.split(" · ");
    components.set(component!, [...(components.get(component!) ?? []), key]);
  }
  const several = [...components].filter(([, keys]) => keys.length > 1).sort((a, b) => a[0].localeCompare(b[0]));
  const rows = several.flatMap(([, keys]) => keys.sort().map((key) => ({ key, ...rowScores(byVariant.get(key)!) })));
  const failing = rows.filter((row) => row.measured > 0 && (!row.meets[1280] || !row.meets[390]));
  const summary = `Variants (MATCH-5): ${several.length} components in more than one look, ${rows.length} looks, ${failing.length} short of FID-10 at a width.`;
  const score = (row: (typeof rows)[number], width: number) => { const w = row.widths[width]; return w ? SCORES.map((name) => (w[name] === null ? "–" : String(w[name]))).join(" / ") : "–"; };
  const lines = [
    "## Variants (MATCH-5)",
    "",
    "Each component the sample draws in more than one look (its variant and look props), scored by look as the table scores components.",
    "",
    ...(rows.length ? ["| Component · look | 1280 | | 390 | |", "|---|---|---|---|---|", ...rows.map((row) => `| ${row.key} | ${score(row, 1280)} | ${row.meets[1280] ? "✓" : ""} | ${score(row, 390)} | ${row.meets[390] ? "✓" : ""} |`)] : ["None."]),
    "",
  ];
  return { summary, lines };
}

/** MATCH-9: drawings that show past their block's or part's box here, where live's are cut at it or stay inside it. */
export function spillLines(results: readonly PageResult[]): { summary: string; lines: string[] } {
  const found = results.flatMap((result) => (result.score.spills ?? []).map((spill) => ({ ...spill, path: result.path, width: result.width })));
  const pages = new Set(found.map((spill) => spill.path));
  const summary = `Drawings past their block (MATCH-9): ${found.length} on ${pages.size} pages.`;
  const lines = [
    "## Drawings past their block (MATCH-9)",
    "",
    "A picture or drawing here that shows past its block's or part's box, where live's is cut at it or stays inside it (a wave below a short banner): what shows, not its whole box.",
    "",
    ...(found.length ? ["| Page | Width | Component | Drawing | Past by |", "|---|--:|---|---|--:|", ...found.map((spill) => `| ${spill.path} | ${spill.width} | ${spill.component} | ${spill.kind} | ${spill.by} px |`)] : ["None."]),
    "",
  ];
  return { summary, lines };
}

/** Beside MATCH-9: blocks that sit higher or lower in their parent than live's, where the shift starts. Reported, not scored. */
export function offsetLines(results: readonly PageResult[]): { summary: string; lines: string[] } {
  const found = results.flatMap((result) => (result.score.offsets ?? []).map((offset) => ({ ...offset, path: result.path, width: result.width })));
  const pages = new Set(found.map((offset) => offset.path));
  const rootAt = (root: NonNullable<(typeof found)[number]["root"]>) => [root.onlyHere.length ? `only here: ${root.onlyHere.join(", ")}` : "", root.onlyLive.length ? `only live: ${root.onlyLive.join(", ")}` : ""].filter(Boolean).join("; ");
  // An entry's own cause, else the one written for the height where the block before it starts to differ.
  const causeFor = (offset: (typeof found)[number]) =>
    causeOf({ component: offset.component, kind: "offset", at: `in ${offset.parent} after ${offset.after ?? "–"}`, path: offset.path }) ??
    (offset.root ? causeOf({ component: offset.root.component, kind: "height", at: rootAt(offset.root), path: offset.path }) : undefined);
  const rootText = (offset: (typeof found)[number]) => (offset.root ? `${offset.root.component} ${offset.root.dh > 0 ? "+" : ""}${offset.root.dh} px${rootAt(offset.root) ? ` (${rootAt(offset.root)})` : ""}` : "–");
  const uncaused = found.filter((offset) => !causeFor(offset));
  const unlooked = found.filter((offset) => causeFor(offset) === NOT_LOOKED);
  const summary = `Blocks placed differently in their parent: ${found.length} on ${pages.size} pages, ${uncaused.length} with no cause written, ${unlooked.length} not looked into.`;
  const shown = [...found].sort((a, b) => Math.abs(b.top) + Math.abs(b.left) - (Math.abs(a.top) + Math.abs(a.left))).slice(0, 300);
  const lines = [
    "## Blocks placed differently in their parent (reported, not scored)",
    "",
    "A step under 8 px between two blocks is close enough and isn't listed (v8.38). A block both sides have, against the nearest block above it that both have (\"page\": the blocks at the top level, against the first of them): how much lower (top) and further right (left) it starts here than live's. Only where the difference starts is listed, not each sibling a taller block pushes down by the same amount. Where the block before it differs in height, Height from names the innermost block both sides have whose height differs, and what only one side draws in it. Each shows the cause written for it, or for that height (causes.ts, FID-20). The largest 300.",
    "",
    ...(shown.length ? ["| Page | Width | Component | In | After | Height from | Top | Left | Cause |", "|---|--:|---|---|---|---|--:|--:|---|", ...shown.map((offset) => `| ${offset.path} | ${offset.width} | ${offset.component} | ${offset.parent} | ${offset.after ?? "–"} | ${rootText(offset)} | ${offset.top} px | ${offset.left} px | ${causeFor(offset) ?? "**none**"} |`)] : ["None."]),
    "",
    `Blocks placed differently with no cause written: ${uncaused.length}. Not looked into: ${unlooked.length}.`,
    "",
  ];
  return { summary, lines };
}

/** FID-18: what the scores don't see inside a block, by component, the commonest first. Listed, not scored. */
export function innerLines(results: readonly PageResult[]): { summary: string; lines: string[] } {
  const found = results.flatMap((result) => (result.score.inner ?? []).map((inner) => ({ ...inner, path: result.path, width: result.width })));
  const pages = new Set(found.map((inner) => inner.path));
  const byComponent = Map.groupBy(found, (inner) => inner.component);
  const components = [...byComponent].sort((a, b) => b[1].length - a[1].length);
  const count = (list: typeof found, kind: string) => list.filter((inner) => inner.kind === kind).length;
  const looks = found.filter((inner) => inner.kind !== "gap").length;
  const distinct = (list: typeof found) => new Set(list.map((inner) => `${inner.component}|${inner.kind}|${inner.live}|${inner.here}`)).size;
  const summary = `Inside blocks (FID-18, scored under FID-19): ${looks} looks and ${found.length - looks} gaps differ (${distinct(found.filter((inner) => inner.kind !== "gap"))} and ${distinct(found.filter((inner) => inner.kind === "gap"))} distinct), in ${byComponent.size} components on ${pages.size} pages; ${[...Map.groupBy(found, (inner) => `${inner.component}|${inner.kind}|${inner.live}|${inner.here}`).values()].filter((list) => !list.some((inner) => causeOf(inner))).length} distinct with no cause written.`;
  const pageList = (list: typeof found) => {
    const paths = [...new Set(list.map((inner) => inner.path))];
    return `${paths.slice(0, 4).join(", ")}${paths.length > 4 ? `, ${paths.length - 4} more` : ""}`;
  };
  // The same difference on many pages is one line: by component, kind, and the two sides' values. Each line shows the
  // cause written for it (causes.ts), and those with none are listed after: M48 ends with that list empty.
  const repeated = [...Map.groupBy(found, (inner) => `${inner.component}|${inner.kind}|${inner.live}|${inner.here}`)].sort((a, b) => b[1].length - a[1].length);
  const causeFor = (list: typeof found) => list.map((inner) => causeOf(inner)).find(Boolean);
  const uncaused = repeated.filter(([, list]) => !causeFor(list));
  const lines = [
    "## Inside blocks: looks and gaps (FID-18, scored under FID-19)",
    "",
    "Elements inside a block that draw a ground, a border or a clipping corner, paired by their words and order and then by their place, compared on each, the ground as seen over what is behind it (color: the ground and the borders' colors; layout: the borders' widths and the corner); and the distance down between a block's paired parts, and from its edges to its first and last, where the two sides differ by 4 px or more (layout). A gap with a part between that one side lacks isn't compared. At 1280 and 390.",
    "",
    ...(components.length
      ? ["| Component | Differences | Grounds | Borders | Corners | Gaps | Pages |", "|---|--:|--:|--:|--:|--:|---|", ...components.map(([component, list]) => `| ${component} | ${list.length} | ${count(list, "ground")} | ${count(list, "border")} | ${count(list, "radius")} | ${count(list, "gap")} | ${new Set(list.map((inner) => inner.path)).size}: ${pageList(list)} |`)]
      : ["None."]),
    "",
    ...(repeated.length
      ? ["Every difference, the commonest first, with its cause where one is written (causes.ts):", "", "| Component | What | Live | Here | Times | Where, first | Pages | Cause |", "|---|---|---|---|--:|---|---|---|", ...repeated.map(([, list]) => `| ${list[0]!.component} | ${list[0]!.kind} | ${list[0]!.live} | ${list[0]!.here} | ${list.length} | ${list[0]!.at.replaceAll("|", "/")} | ${pageList(list)} | ${(causeFor(list) ?? "**none**").replaceAll("|", "/")} |`)]
      : []),
    "",
    `Differences with no cause written: ${uncaused.length}.`,
    ...(uncaused.length ? ["", ...uncaused.map(([, list]) => `- ${list[0]!.component}: ${list[0]!.kind} ${list[0]!.live} → ${list[0]!.here} at ${list[0]!.at.replaceAll("|", "/")} (${pageList(list)})`)] : []),
    "",
  ];
  return { summary, lines };
}

/** MATCH-9: the pages this site draws wider than a 390 px screen, with live's reading beside each. */
export function sidewaysLines(results: readonly PageResult[]): { summary: string; lines: string[] } {
  const read = results.filter((result) => result.width === 390 && result.sideways?.here);
  const wide = read.filter((result) => result.sideways!.here!.over > 0);
  const liveWide = read.filter((result) => (result.sideways!.live?.over ?? 0) > 0);
  const summary = `Pages that scroll sideways at 390 (MATCH-9): ${wide.length} of ${read.length} here, ${liveWide.length} on the live site.`;
  const lines = [
    "## Pages that scroll sideways (MATCH-9)",
    "",
    "At 390, a page whose document is wider than the screen, by how much, and the outermost element past the edge with no parent clipping it; live's reading beside it.",
    "",
    ...(wide.length
      ? ["| Page | Over here | Past the edge | Over live |", "|---|--:|---|--:|", ...wide.map((result) => `| ${result.path} | ${result.sideways!.here!.over} px | ${result.sideways!.here!.culprit ?? "–"} | ${result.sideways!.live?.over ?? "–"}${result.sideways!.live?.over ? " px" : ""} |`)]
      : ["None."]),
    "",
  ];
  return { summary, lines };
}

/** FID-10: what "matches" means at the end of a component's milestone. */
export const STANDARD: Record<number, { type: number; color: number; layout: number; presence: number; interaction: number }> = {
  1280: { type: 98, color: 98, layout: 90, presence: 95, interaction: 95 },
  390: { type: 98, color: 98, layout: 85, presence: 95, interaction: 95 },
};
const SCORES = ["type", "color", "layout", "presence", "interaction"] as const;

/** The pages record.log says were asked for again, with why. */
function retakes(): string[] {
  const file = join(import.meta.dir, "../../.data/fidelity/record.log");
  if (!existsSync(file)) return ["- none"];
  const lines = readFileSync(file, "utf8").split("\n").filter((line) => /^\d{4}-.* again \(recorded/.test(line));
  return lines.length ? lines.map((line) => `- ${line}`) : ["- none"];
}

/** FID-9's section: each state, where it was opened, and how it went on each side. */
/** FID-11: the differences the owner's decisions keep, each exactly what it covers; and the blocks measured by an inner box. */
/** FID-11: the related lists' pictures kept apart, by component and width. */
function keptPictures(results: readonly PageResult[]): string {
  const counts = new Map<string, number>();
  for (const result of results) for (const [component, tally] of Object.entries(result.score.components)) if (tally.keptPresence) counts.set(`${component} at ${result.width}`, (counts.get(`${component} at ${result.width}`) ?? 0) + tally.keptPresence);
  return [...counts].map(([where, count]) => `${where}: ${count}`).join(", ");
}

const keptWhat = (rule: Rule) =>
  rule.keptColor
    ? `live ${rule.keptColor.live} against ${rule.keptColor.here} here, in text inside stored rich text.`
    : rule.keptGround
      ? `live's ground ${rule.keptGround.live.bg} with ${rule.keptGround.live.radius} corners against ${rule.keptGround.here.bg} with ${rule.keptGround.here.radius} here, on ${rule.keptGround.components.join(", ")}.`
      : "live's frame where this site holds the chart's box, kept apart from presence.";

function keptSection(results: readonly PageResult[], rules: readonly Rule[]): string[] {
  const kept = rules.filter((rule) => rule.keptColor || rule.keptGround || rule.keptHeld);
  const counts = new Map<string, Map<string, number>>();
  for (const result of results)
    for (const mismatch of result.score.mismatches) {
      if (!mismatch.kept) continue;
      const byComponent = counts.get(mismatch.kept) ?? counts.set(mismatch.kept, new Map()).get(mismatch.kept)!;
      byComponent.set(`${mismatch.component} at ${result.width}`, (byComponent.get(`${mismatch.component} at ${result.width}`) ?? 0) + 1);
    }
  const inner = new Map<string, Set<string>>();
  for (const result of results) for (const name of result.innerBoxes ?? []) (inner.get(name) ?? inner.set(name, new Set()).get(name)!).add(result.path);
  return [
    "## Kept by the owner's decision (FID-11)",
    "",
    "A difference an owner's decision keeps is still listed and scored. The table shows color or presence with it, and in brackets without it; FID-10 is judged without it. Each covers exactly what it names, and nothing else.",
    "",
    `- The related lists' cards: REL-1 chooses the related pages here, so a card here for a page live doesn't list draws the mark where live's card for another page has its picture. In the related-lists parts only, those pictures are kept apart from presence; a missing picture on a card both list stays counted. Pictures kept: ${keptPictures(results) || "none"}.`,
    ...kept.map((rule) => `- ${rule.name}: ${keptWhat(rule)} ${rule.reason} Kept: ${[...(counts.get(rule.name) ?? new Map()).entries()].map(([where, count]) => `${where}: ${count}`).join(", ") || "none"}.`),
    "",
    "## Blocks measured by an inner box",
    "",
    "A component whose live block carries its attributes on an inner element names its own (data-fid-box); its box, ground and flow are that element's.",
    "",
    ...(inner.size ? [...inner].map(([name, paths]) => `- ${name}: ${paths.size} pages`) : ["None."]),
    "",
  ];
}

/**
 * ANIM-4: each state's motion as each side declares it, as it opens and as Escape closes it: not scored. A state with no
 * motion on either side is left out.
 */
function motionSection(results: readonly PageResult[]): string[] {
  const lines = ["## Motion (ANIM-4)", "", "Each opened state's motion, read as it opens and as Escape closes it: the surface's and the backdrop's moves and fades, where they come from or go to, how long they take and their easing. Reported, not scored.", "", "| State | Page | Width | Opening, live | Opening, here | Closing, live | Closing, here | Same |", "|---|---|--:|---|---|---|---|---|"];
  let same = 0;
  let differ = 0;
  for (const state of STATES) {
    for (const result of results) {
      const live = result.states?.live.find((each) => each.name === state.name)?.motion;
      const here = result.states?.here.find((each) => each.name === state.name)?.motion;
      if (!live && !here) continue;
      if (!live?.open.length && !here?.open.length && !live?.close?.length && !here?.close?.length) continue;
      const alike = JSON.stringify(live?.open) === JSON.stringify(here?.open) && JSON.stringify(live?.close ?? []) === JSON.stringify(here?.close ?? []);
      if (alike) same++;
      else differ++;
      lines.push(`| ${state.name} | ${result.path} | ${result.width} | ${motionText(live?.open, false)} | ${motionText(here?.open, false)} | ${motionText(live?.close, true)} | ${motionText(here?.close, true)} | ${alike ? "✓" : ""} |`);
    }
  }
  lines.push("", `${same} the same on both sides, ${differ} different.`, "");
  return lines;
}

/** ANIM-5: each stepping component's motion as each side declares it, a step forward and one back: not scored. */
function stepsSection(results: readonly PageResult[]): string[] {
  const lines = ["## Steps (ANIM-5)", "", "Each component that steps, read as one step forward and one back: what moves (the band, a fact, its link), the property, where it starts, how long it takes, its easing and its delay. Reported, not scored.", "", "| Component | Page | Width | Step | Live | Here | Same |", "|---|---|--:|---|---|---|---|"];
  let same = 0;
  let differ = 0;
  for (const result of results) {
    for (const live of result.steps?.live ?? []) {
      const here = result.steps?.here.find((each) => each.name === live.name && each.step === live.step);
      const alike = JSON.stringify(live.moves) === JSON.stringify(here?.moves ?? []);
      if (alike) same++;
      else differ++;
      lines.push(`| ${live.name} | ${result.path} | ${result.width} | ${live.step} | ${live.moves.join("; ") || "none"} | ${here ? here.moves.join("; ") || "none" : "not measured"} | ${alike ? "✓" : ""} |`);
    }
  }
  lines.push("", `${same} the same on both sides, ${differ} different.`, "");
  return lines;
}

function statesSection(results: readonly PageResult[]): string[] {
  const lines = ["## Opened states (FID-9)", "", "Each state is opened as the live site opens it, on the pages named in `scripts/fidelity/opened.ts`, and scored as its part `state:<name>` in the table above. Its surface is compared against the screen (left, top, width and height, within 8 px or 2%) and so is what lies behind it.", "", "| State | Page | Width | Live | Here | Refused |", "|---|---|--:|---|---|--:|"];
  const show = (state: StateResult | undefined) => (!state ? "not measured" : state.opened ? `opens: ${state.screen!.map(Math.round).join(", ")}${state.behind && state.behind.color !== "none" ? `; behind ${state.behind.color}${state.behind.filter !== "none" ? ` ${state.behind.filter}` : ""}` : ""}` : state.why ?? "doesn't open");
  for (const state of STATES) {
    for (const result of results) {
      if (!result.states) continue;
      for (const name of [state.name, ...(state.nested ? [`${state.name}/${state.nested.name}`] : [])]) {
        const live = result.states.live.find((each) => each.name === name);
        const here = result.states.here.find((each) => each.name === name);
        if (!live && !here) continue;
        lines.push(`| ${name} | ${result.path} | ${result.width} | ${show(live)} | ${show(here)} | ${live?.refused ?? 0} |`);
      }
    }
  }
  const unrecorded = new Set(STATES.filter((state) => state.unrecorded).map((state) => state.name));
  const retake = results.filter((result) => result.states?.live.some((state) => state.refused > 0 && !unrecorded.has(state.name)));
  lines.push(
    "",
    retake.length ? `Opening a state asked for something a recording lacks on ${new Set(retake.map((result) => result.path)).size} pages: ${[...new Set(retake.map((result) => result.path))].join(", ")}. Retake each with \`--refresh-live <path>\`; the recorder opens the states (FID-9).` : "No state asked for anything its recording lacks.",
    `The recorder doesn't open ${[...unrecorded].join(", ")}: what they fetch (a video's player, a list a service fills) isn't measured, so their Refused count stays.`,
    "",
  );
  // Appendix B's header on scroll: reported, not scored. Hidden is a top above the screen; back is a top at 0.
  const scrolled = results.filter((result) => result.headerScroll?.live && result.headerScroll.here);
  const agrees = (side: "live" | "here", result: PageResult) => {
    const at = result.headerScroll![side]!;
    return at.down < 0 && at.up >= -1;
  };
  lines.push(
    "Header on scroll (reported, not scored): after scrolling down 600 px the header has slid away, and after scrolling back up 300 it is back:",
    `live on ${scrolled.filter((result) => agrees("live", result)).length} of ${scrolled.length} page widths, here on ${scrolled.filter((result) => agrees("here", result)).length}.`,
    "",
  );
  lines.push("Left out, each with its reason:", "", ...LEFT_OUT.map((entry) => `- ${entry.name}: ${entry.reason}`), "");
  return lines;
}

/** FID-15: the live controls that open or switch something, that no state covers. */
function controlsSection(results: readonly PageResult[]): string[] {
  const uncovered = new Map<string, Set<string>>();
  for (const result of results) for (const control of result.controls ?? []) if (!control.covered) (uncovered.get(`${control.part} | ${control.tag} | ${control.text}`) ?? uncovered.set(`${control.part} | ${control.tag} | ${control.text}`, new Set()).get(`${control.part} | ${control.tag} | ${control.text}`)!).add(result.path);
  const lines = ["## Controls with no state (FID-15)", "", "Controls on the recorded live pages that say they open or switch something (aria-expanded, aria-haspopup, a tab, a summary) and that no state, and no entry left out, covers.", ""];
  if (!uncovered.size) return [...lines, "None.", ""];
  lines.push("| Where | Control | Text | Pages |", "|---|---|---|--:|");
  for (const [key, pages] of [...uncovered].sort((a, b) => b[1].size - a[1].size)) {
    const [part, tag, text] = key.split(" | ");
    lines.push(`| ${part} | ${tag} | ${(text ?? "").replaceAll("|", "\\|") || "(no text)"} | ${pages.size} |`);
  }
  return [...lines, ""];
}

/** Why a component has nothing to compare, where that is known. */
export const NOT_COMPARED: Readonly<Record<string, string>> = {
  DataUpdateStatus: "measured as the date rail (shell:date-rail): the live page draws the first update status outside its content, with no id, and its block hides.",
  ABTestWrapper: "draws nothing of its own; the blocks of its control are measured as themselves.",
  BrandRefreshWrapper: "draws nothing of its own; its blocks are measured as themselves.",
  SymbolSkeleton: "draws its blocks, which are measured as themselves; the grey box the live site shows while a symbol loads isn't drawn (COVER-2).",
  PCMEntry: "a test's branch the recordings can't show: the live site draws it where PostHog's PCM-Entry-Chart flag answers false, and the recordings hold PostHog back, so no live page shows it. Its look is checked against the source's tokens.",
  "Missing symbol": "draws nothing: the symbol it named isn't in the export.",
  Carousel: "the live carousel's frame has no id on the page (its slides are measured as their own blocks).",
};

/** A row's scores at each width: a score with nothing compared is null, and a tick covers the scores that were. */
export function rowScores(byWidth: ReadonlyMap<number, Tally>) {
  const widths: Row["widths"] = {};
  const meets: Row["meets"] = {};
  let gap = 0;
  let measured = 0;
  for (const width of WIDTHS) {
    const tally = byWidth.get(width) ?? emptyTally();
    const of = (pair: [number, number]) => (pair[1] === 0 ? null : percent(pair));
    const scores = { type: of(tally.type), color: of(tally.color), layout: of(tally.layout), presence: of(tally.presence), interaction: of(tally.interaction ?? [0, 0]) };
    // FID-11: color without the differences an owner's decision keeps; the standard is judged on it.
    const kept = tally.kept ?? 0;
    const colorWithout = kept > 0 ? of([tally.color[0] + kept, tally.color[1]]) : null;
    const keptPresence = (tally.keptPresence ?? 0) + (tally.keptHeld ?? 0);
    const presenceWithout = keptPresence > 0 ? of([tally.presence[0] + keptPresence, tally.presence[1]]) : null;
    const judged = { ...scores, color: colorWithout ?? scores.color, presence: presenceWithout ?? scores.presence };
    widths[width] = { ...scores, ...(colorWithout !== null ? { colorWithout } : {}), ...(presenceWithout !== null ? { presenceWithout } : {}), extra: tally.extra, runs: tally.presence[1], counts: { type: tally.type, color: tally.color, layout: tally.layout, presence: tally.presence, interaction: tally.interaction ?? [0, 0], kept } };
    const compared = SCORES.filter((score) => judged[score] !== null);
    measured += compared.length;
    meets[width] = compared.length > 0 && compared.every((score) => judged[score]! >= STANDARD[width]![score]);
    for (const score of compared) gap += Math.max(0, STANDARD[width]![score] - judged[score]!);
  }
  return { widths, meets, gap: Math.round(gap * 10) / 10, measured };
}

export interface Row {
  component: string;
  pages: number | null;
  instances: number;
  /** A score is null where nothing was compared (0 of 0): it is shown as a dash, and neither passes nor fails. */
  widths: Record<number, { type: number | null; color: number | null; layout: number | null; presence: number | null; interaction: number | null; colorWithout?: number | null; presenceWithout?: number | null; extra: number; runs: number; counts: Record<(typeof SCORES)[number], [number, number]> & { kept?: number } }>;
  gap: number;
  /** Null where no score of the row was compared. */
  rank: number | null;
  meets: Record<number, boolean>;
}

const median = (values: number[]) => {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  return sorted.length === 0 ? null : sorted[Math.floor(sorted.length / 2)]!;
};
const escape = (text: string) => text.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]!);
const fileName = (component: string) => component.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "component";

/** How many published pages use a component (COVER-1's count), and for a shell part the pages of the types it was seen on. */
function pagesOf(component: string, partTypes: Map<string, Set<string>>): number | null {
  const counts = existsSync(new URL("../../.data/fidelity-pages.json", import.meta.url)) ? (JSON.parse(readFileSync(new URL("../../.data/fidelity-pages.json", import.meta.url), "utf8")) as Record<string, number>) : {};
  if (!component.startsWith("shell:")) return counts[component] ?? null;
  // A part drawn on only some pages of its type is counted by pick.ts (TOP-3).
  if (counts[component] !== undefined) return counts[component];
  const coverage = existsSync(new URL("../../.data/coverage.json", import.meta.url)) ? (JSON.parse(readFileSync(new URL("../../.data/coverage.json", import.meta.url), "utf8")) as { types: Record<string, { pages: number }> }) : { types: {} };
  return [...(partTypes.get(component) ?? [])].reduce((sum, type) => sum + (coverage.types[type]?.pages ?? 0), 0);
}

export async function writeReport(options: { outDir: string; pagesDir: string; results: PageResult[]; recordings: Record<string, RecordingMeta>; asked: string[]; tokens: TokenIndex; rules: readonly Rule[]; sample: string[]; save?: string; whole: boolean; excluded?: string[] }) {
  const { outDir, pagesDir, results, tokens } = options;
  const tallies = new Map<string, Map<number, Tally>>();
  const mismatches = new Map<string, Map<number, Map<string, { kind: Kind; live: string; here: string; count: number; text?: string; size?: number }>>>();
  const gaps = new Map<string, Map<number, Gap[]>>();
  const partTypes = new Map<string, Set<string>>();
  for (const { width, score, type } of results) {
    for (const [component, tally] of Object.entries(score.components)) {
      const byWidth = tallies.get(component) ?? tallies.set(component, new Map()).get(component)!;
      addTally(byWidth.get(width) ?? byWidth.set(width, emptyTally()).get(width)!, tally);
      if (component.startsWith("shell:")) (partTypes.get(component) ?? partTypes.set(component, new Set()).get(component)!).add(type ?? "built into the site");
    }
    for (const miss of score.mismatches) {
      const byWidth = mismatches.get(miss.component) ?? mismatches.set(miss.component, new Map()).get(miss.component)!;
      const kinds = byWidth.get(width) ?? byWidth.set(width, new Map()).get(width)!;
      const key = `${miss.kind}|${miss.live}|${miss.here}`;
      const entry = kinds.get(key) ?? kinds.set(key, { kind: miss.kind, live: miss.live, here: miss.here, count: 0, text: miss.text, size: miss.size }).get(key)!;
      entry.count++;
    }
    for (const [component, list] of Object.entries(score.gaps)) {
      const byWidth = gaps.get(component) ?? gaps.set(component, new Map()).get(component)!;
      (byWidth.get(width) ?? byWidth.set(width, []).get(width)!).push(...list);
    }
  }
  const rows: Row[] = [...tallies].map(([component, byWidth]) => {
    const pages = pagesOf(component, partTypes);
    const { widths, meets, gap, measured } = rowScores(byWidth);
    return { component, pages, instances: Math.max(...WIDTHS.map((width) => byWidth.get(width)?.instances ?? 0)), widths, gap, rank: measured === 0 ? null : Math.round(gap * (pages ?? 1)), meets };
  });
  // A component with a reason it isn't compared keeps its row whether or not any block of it was an owner (one inside a
  // shell part isn't: the date rail holds the update status), so its pages and its reason show.
  for (const component of Object.keys(NOT_COMPARED)) {
    if (tallies.has(component)) continue;
    const pages = pagesOf(component, partTypes);
    if (!pages) continue;
    const { widths, meets, gap } = rowScores(new Map());
    rows.push({ component, pages, instances: 0, widths, gap, rank: null, meets });
  }
  rows.sort((a, b) => (b.rank ?? -1) - (a.rank ?? -1) || a.component.localeCompare(b.component));
  const compared = rows.filter((row) => row.rank !== null);
  const notCompared = rows.filter((row) => row.rank === null);

  // The headline: every paired run, all components together.
  const all = Object.fromEntries(WIDTHS.map((width) => [width, emptyTally()]));
  for (const byWidth of tallies.values()) for (const width of WIDTHS) if (byWidth.get(width)) addTally(all[width]!, byWidth.get(width)!);

  const cell = (row: Row, width: number) =>
    SCORES.map((score) => {
      const value = row.widths[width]![score];
      if (value === null) return "–";
      const without = score === "color" ? row.widths[width]!.colorWithout : score === "presence" ? row.widths[width]!.presenceWithout : undefined;
      return without === undefined ? String(value) : `${value} (${without})`;
    }).join(" / ");
  // FID-7 and FID-12: the first full run is the baseline, kept; a run saved by name (a milestone's) is the last standard.
  const savedDir = join(outDir, "saved");
  await mkdir(savedDir, { recursive: true });
  const saved = (name: string) => (existsSync(join(savedDir, `${name}.json`)) ? (JSON.parse(readFileSync(join(savedDir, `${name}.json`), "utf8")) as { rows: Row[]; name: string; at: string }) : undefined);
  const baseline = saved("baseline");
  const latest = readdirSync(savedDir)
    .filter((file) => file.endsWith(".json") && file !== "baseline.json" && file !== `${options.save}.json`)
    .map((file) => saved(file.replace(/\.json$/, ""))!)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  const moved: string[] = [];
  const fell: string[] = [];
  /** Every score that fell since the last saved run, by half a point or more, with what it was. */
  const fallen: string[] = [];
  for (const row of rows) {
    const before = baseline?.rows.find((each) => each.component === row.component);
    const last = latest?.rows.find((each) => each.component === row.component);
    for (const width of WIDTHS) {
      const changes = SCORES.filter((score) => before && Math.abs((row.widths[width]![score] ?? 0) - (before.widths[width]![score] ?? 0)) >= 0.5).map((score) => `${score} ${before!.widths[width]![score] ?? "–"} → ${row.widths[width]![score] ?? "–"}`);
      if (changes.length) moved.push(`- ${row.component} at ${width}: ${changes.join(", ")}`);
      // As FID-10 judges them: without what an owner's decision keeps.
      const judged = (widths: Row["widths"][number] | undefined, score: (typeof SCORES)[number]) => (score === "color" ? (widths?.colorWithout ?? widths?.color) : score === "presence" ? (widths?.presenceWithout ?? widths?.presence) : widths?.[score]) ?? null;
      const drops = SCORES.filter((score) => { const before = judged(last?.widths[width], score); const now = judged(row.widths[width], score); return before !== null && now !== null && before - now >= 0.5; }).map((score) => `${score} ${judged(last!.widths[width], score)} → ${judged(row.widths[width], score)}`);
      if (drops.length) fallen.push(`- ${row.component} at ${width}: ${drops.join(", ")}`);
      if (last?.meets[width] && !row.meets[width]) fell.push(`- ${row.component} at ${width} met the standard in ${latest!.name} and doesn't now`);
    }
  }
  const lines = [
    "# Fidelity",
    "",
    `Written ${new Date().toISOString()} by \`bun run fidelity\` (FID-5), from ${new Set(results.map((result) => result.path)).size} of the sample's ${options.sample.length} pages. Scores are type / color / layout / presence / interaction, each 0 to 100 (interaction, FID-14, at 1280 only: there is no pointer at 390); a dash is a score with nothing to compare (0 of 0), which neither passes nor fails. ✓ meets FID-10 at that width on the scores that were compared. Rank is the gap to the standard times the pages that use it.`,
    "",
    `Meeting FID-10 at 1280: ${compared.filter((row) => row.meets[1280]).length} of the ${compared.length} components and parts measured; at 390: ${compared.filter((row) => row.meets[390]).length}. ${notCompared.length} more had nothing to compare (below).`,
    "",
    `${sidewaysLines(results).summary} ${spillLines(results).summary} ${offsetLines(results).summary} ${innerLines(results).summary} ${variantLines(results).summary}`,
    "",
    "Layout is scored across and by order: an item within 8 px of where the live one sits across, from its block's or part's corner, and in the same place beside the item before it (left, right or below). How far down an item sits isn't scored (FID-4: spacing is reported, not scored), so a row that sits 68 px higher, with everything across in place, reads 100 for layout; the gaps above and below each block are on its sheet.",
    "",
    `All components together: ${WIDTHS.map((width) => `${width}: ${SCORES.map((score) => (all[width]![score][1] === 0 ? "–" : percent(all[width]![score]))).join(" / ")} over ${all[width]!.type[1]} paired runs`).join("; ")}.`,
    "",
    "| Component | Pages | Instances | 1280 | | 390 | | Rank |",
    "|---|--:|--:|---|---|---|---|--:|",
    ...compared.map((row) => `| [${row.component}](sheets/${fileName(row.component)}.html) | ${row.pages?.toLocaleString("en-US") ?? "?"} | ${row.instances} | ${cell(row, 1280)} | ${row.meets[1280] ? "✓" : ""} | ${cell(row, 390)} | ${row.meets[390] ? "✓" : ""} | ${row.rank!.toLocaleString("en-US")} |`),
    "",
    ...sidewaysLines(results).lines,
    ...spillLines(results).lines,
    ...offsetLines(results).lines,
    ...innerLines(results).lines,
    ...variantLines(results).lines,
    "## Nothing compared",
    "",
    "Components drawn here with nothing on the live page to compare them with, and why.",
    "",
    ...notCompared.map((row) => `- ${row.component}: ${NOT_COMPARED[row.component] ?? "no element of it on the live pages of the sample, and nothing of it paired across the page."}`),
    "",
    ...keptSection(results, options.rules),
    ...statesSection(results),
    ...motionSection(results),
    ...stepsSection(results),
    ...controlsSection(results),
    "## The commonest mismatches, every component together (MATCH-1)",
    "",
    "| Width | Kind | Live → here | Runs |",
    "|---|---|---|--:|",
    ...WIDTHS.flatMap((width) => {
      const counts = new Map<string, number>();
      for (const byWidth of mismatches.values()) for (const entry of byWidth.get(width)?.values() ?? []) if (["size", "weight", "color", "line-height", "letter-spacing", "family", "case"].includes(entry.kind)) counts.set(`${entry.kind}|${entry.live}|${entry.here}`, (counts.get(`${entry.kind}|${entry.live}|${entry.here}`) ?? 0) + entry.count);
      return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([key, count]) => {
        const [kind, live, here] = key.split("|");
        return `| ${width} | ${kind} | ${live} → ${here} | ${count.toLocaleString("en-US")} |`;
      });
    }),
    "",
    "## Since the baseline (FID-7, FID-12)",
    "",
    baseline ? `Baseline of ${baseline.at.slice(0, 10)}.${latest ? ` Last saved run: ${latest.name}, ${latest.at.slice(0, 10)}.` : ""}` : "This run is the baseline.",
    "",
    ...(fell.length ? ["Fell below the standard they met:", "", ...fell, ""] : []),
    ...(latest ? [`Scores that fell since ${latest.name}, by half a point or more:`, "", ...(fallen.length ? fallen : ["None."]), ""] : []),
    ...(moved.length ? moved : baseline ? ["Nothing moved."] : []),
    "",
    "## What is left out (FID-3)",
    "",
    ...options.rules.map((rule) => `- ${rule.name}: ${rule.reason}`),
    "",
    ...(options.excluded?.length ? ["## Left out: not loaded within the limit (FID-16)", "", ...options.excluded.map((path) => `- ${path}`), ""] : []),
    "## Recordings (FID-13)",
    "",
    `${options.asked.length === 0 ? "No page was asked of usafacts.org in this run." : `Asked usafacts.org in this run: ${options.asked.join(", ")}.`} Each page's recording, and when it was made:`,
    "",
    ...Object.values(options.recordings).map((meta) => `- ${meta.path}: ${meta.at.slice(0, 16).replace("T", " ")}, ${meta.status ?? meta.error}${meta.status === 200 ? "" : " (not measured: the live site doesn't have it)"}`),
    "",
    "Pages asked for again, with when and why, are in `.data/fidelity/record.log`:",
    "",
    ...retakes(),
    "",
  ];
  await mkdir(join(outDir, "sheets/img"), { recursive: true });
  await writeFile(join(outDir, "report.md"), lines.join("\n"));
  const table = { at: new Date().toISOString(), all: Object.fromEntries(WIDTHS.map((width) => [width, Object.fromEntries(SCORES.map((score) => [score, all[width]![score][1] === 0 ? null : percent(all[width]![score])]))])), rows };
  await writeFile(join(outDir, "table.json"), JSON.stringify(table, null, 2));
  await writeFile(join(outDir, "mismatches.json"), JSON.stringify(Object.fromEntries([...mismatches].map(([component, byWidth]) => [component, Object.fromEntries([...byWidth].map(([width, entries]) => [width, [...entries.values()]]))]))));
  if (options.save) await writeFile(join(savedDir, `${options.save}.json`), JSON.stringify({ ...table, name: options.save }, null, 2));
  if (!baseline && options.whole && new Set(results.map((result) => result.path)).size === options.sample.length - Object.values(options.recordings).filter((meta) => meta.status !== 200).length) await copyFile(join(outDir, "table.json"), join(savedDir, "baseline.json"));

  /** A state's sheet shows the screen as it stands open on each side, from the first page that has a shot of it. */
  async function stateCrops(state: string, name: string): Promise<string[]> {
    const out: string[] = [];
    for (const width of WIDTHS) {
      const shown = results.find((result) => result.width === width && existsSync(stateShotOf(pagesDir, result.path, "live", width, state)));
      if (!shown) continue;
      const pair: string[] = [];
      for (const side of ["live", "here"] as const) {
        const source = stateShotOf(pagesDir, shown.path, side, width, state);
        const opened = shown.states?.[side].find((each) => each.name === state);
        if (!existsSync(source) || !opened?.opened) {
          pair.push(`<figure><figcaption>${side === "live" ? "usafacts.org" : "This build"}</figcaption><p>Doesn't open: ${escape(opened?.why ?? "not measured")}</p></figure>`);
          continue;
        }
        const file = `img/${name}-${width}-${side}.jpg`;
        await copyFile(source, join(outDir, "sheets", file));
        pair.push(`<figure><figcaption>${side === "live" ? "usafacts.org" : "This build"}, open</figcaption><img src="${file}" width="${Math.min(width, 640)}"></figure>`);
      }
      out.push(`<h2>${width} wide, open on <a href="https://usafacts.org${escape(shown.path)}">${escape(shown.path)}</a></h2><div class="pair">${pair.join("")}</div>`);
    }
    return out;
  }

  /** A shell part's controls at rest, hovered and focused, on each side (FID-14), from the first page that has the shots. */
  async function controlCrops(part: string, name: string): Promise<string[]> {
    const shown = results.find((result) => result.width === 1280 && existsSync(join(pagesDir, slug(result.path))) && readdirSync(join(pagesDir, slug(result.path))).some((file) => file.startsWith(`live-1280.ctl-${part}-`)));
    if (!shown) return [];
    const dir = join(pagesDir, slug(shown.path));
    const controls = [...new Set(readdirSync(dir).filter((file) => file.startsWith(`live-1280.ctl-${part}-`) && file.endsWith("-rest.jpg")).map((file) => file.slice("live-1280.".length, -"-rest.jpg".length)))];
    const rowsOut: string[] = [];
    for (const control of controls) {
      const cells: string[] = [];
      for (const side of ["live", "here"] as const)
        for (const stage of ["rest", "hover", "focus"] as const) {
          const source = join(dir, `${side}-1280.${control}-${stage}.jpg`);
          if (!existsSync(source)) {
            cells.push("<td>—</td>");
            continue;
          }
          const file = `img/${name}-${control}-${side}-${stage}.jpg`;
          await copyFile(source, join(outDir, "sheets", file));
          cells.push(`<td><img src="${file}"></td>`);
        }
      rowsOut.push(`<tr><th>${escape(control.slice(`ctl-${part}-`.length))}</th>${cells.join("")}</tr>`);
    }
    return [`<h2>Controls at 1280, from ${escape(shown.path)} (FID-14)</h2><table><tr><th></th><th>usafacts.org at rest</th><th>hovered</th><th>focused</th><th>This build at rest</th><th>hovered</th><th>focused</th></tr>${rowsOut.join("")}</table>`];
  }

  // A sheet for each component.
  for (const row of rows) {
    const name = fileName(row.component);
    const crops: string[] = row.component.startsWith("state:") ? await stateCrops(row.component.slice("state:".length), name) : [];
    if (row.component.startsWith("shell:")) crops.push(...(await controlCrops(row.component.slice("shell:".length), name)));
    for (const width of WIDTHS) {
      if (row.component.startsWith("state:")) break;
      const shown = results.find((result) => result.width === width && result.score.showcases[row.component]);
      if (!shown) continue;
      const showcase = shown.score.showcases[row.component]!;
      const pair: string[] = [];
      for (const [side, box] of [["live", showcase.live], ["here", showcase.here]] as const) {
        // A chart: its shot on the screen once it drew, when there is one (charts.ts).
        const onScreen = CHART_COMPONENTS.has(row.component) ? shotFor(readChartShots(join(pagesDir, slug(shown.path)), side, width), box as Box) : undefined;
        if (onScreen && existsSync(join(pagesDir, slug(shown.path), onScreen.file))) {
          const file = `img/${name}-${width}-${side}.jpg`;
          const meta = await sharp(join(pagesDir, slug(shown.path), onScreen.file)).metadata();
          await sharp(join(pagesDir, slug(shown.path), onScreen.file)).jpeg({ quality: 75 }).toFile(join(outDir, "sheets", file));
          const note = onScreen.drawn === "chart" ? "" : onScreen.drawn === "image" ? ` (its image, not the chart: ${onScreen.why})` : ` (nothing drew: ${onScreen.why})`;
          pair.push(`<figure><figcaption>${side === "live" ? "usafacts.org" : "This build"}, on the screen${escape(note)}</figcaption><img src="${file}" width="${Math.min(meta.width!, 640)}"></figure>`);
          continue;
        }
        const source = join(pagesDir, slug(shown.path), `${side}-${width}.jpg`);
        if (!existsSync(source)) continue;
        const meta = await sharp(source).metadata();
        const left = Math.max(0, Math.floor(box[0] - 16));
        const top = Math.max(0, Math.floor(box[1] - 16));
        const cropWidth = Math.min(meta.width! - left, Math.ceil(box[2] + 32));
        const cropHeight = Math.min(meta.height! - top, Math.ceil(box[3] + 32), 2400);
        if (cropWidth < 2 || cropHeight < 2) continue;
        const file = `img/${name}-${width}-${side}.jpg`;
        await sharp(source).extract({ left, top, width: cropWidth, height: cropHeight }).jpeg({ quality: 75 }).toFile(join(outDir, "sheets", file));
        pair.push(`<figure><figcaption>${side === "live" ? "usafacts.org" : "This build"}</figcaption><img src="${file}" width="${Math.min(cropWidth, 640)}"></figure>`);
      }
      crops.push(`<h2>${width} wide, from <a href="https://usafacts.org${escape(shown.path)}">${escape(shown.path)}</a></h2><div class="pair">${pair.join("")}</div>`);
    }
    const kinds: string[] = [];
    for (const width of WIDTHS) {
      const list = [...(mismatches.get(row.component)?.get(width)?.values() ?? [])];
      if (list.length === 0) continue;
      const grouped = Map.groupBy(list, (entry) => entry.kind);
      const sections = [...grouped].map(([kind, entries]) => {
        const top = entries.sort((a, b) => b.count - a.count).slice(0, 12);
        const items = top.map((entry) => {
          const named = tokensFor(tokens, kind, entry.live, width, entry.size, sameColor);
          const token = ["across", "order", "width", "left", "border", "family", "case", "missing", "extra"].includes(kind) ? "" : ` · ${named.length ? `token: ${named.slice(0, 4).join(", ")}` : "no token"}`;
          return `<li>${escape(entry.live)} → ${escape(entry.here)} <span class="muted">(${entry.count}${entry.text ? `, e.g. “${escape(entry.text)}”` : ""})${token}</span></li>`;
        });
        return `<h4>${kind} (${entries.reduce((sum, entry) => sum + entry.count, 0)})</h4><ul>${items.join("")}</ul>`;
      });
      kinds.push(`<h3>Mismatches at ${width}: live → here</h3>${sections.join("")}`);
    }
    const gapRows = WIDTHS.map((width) => {
      const list = gaps.get(row.component)?.get(width) ?? [];
      if (list.length === 0) return "";
      const pair = (pick: (gap: Gap) => [number | null, number]) => [median(list.map((gap) => pick(gap)[0] ?? NaN)), median(list.map((gap) => pick(gap)[1] ?? NaN))].map((value) => (value === null ? "–" : `${value}`)).join(" → ");
      return `<tr><td>${width}</td><td>${pair((gap) => [gap.above[0], gap.above[1] ?? NaN])}</td><td>${pair((gap) => [gap.below[0], gap.below[1] ?? NaN])}</td><td>${pair((gap) => [gap.height[0], gap.height[1]])}</td></tr>`;
    }).join("");
    const html = `<!doctype html><meta charset="utf-8"><title>${escape(row.component)}</title>
<style>body{font:14px/1.4 system-ui,sans-serif;margin:24px;max-width:1400px}.pair{display:flex;gap:16px;align-items:flex-start}figure{margin:0}img{display:block;border:1px solid #ccc;height:auto}.muted{opacity:.7}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:4px 8px}</style>
<p><a href="../report.md">Report</a></p>
<h1>${escape(row.component)}</h1>
<table><tr><th>Width</th><th>Type</th><th>Color</th><th>Layout</th><th>Presence</th><th>Interaction</th><th>Extra here</th><th>Meets FID-10</th></tr>${WIDTHS.map((width) => `<tr><td>${width}</td>${SCORES.map((score) => `<td>${row.widths[width]![score] ?? "–"}</td>`).join("")}<td>${row.widths[width]!.extra}</td><td>${row.meets[width] ? "yes" : "no"}</td></tr>`).join("")}</table>
<p>Pages that use it: ${row.pages?.toLocaleString("en-US") ?? "?"}; instances measured: ${row.instances}.</p>
${crops.join("")}
${kinds.join("")}
<h3>Spacing, reported and not scored (median live → here, px)</h3>
<table><tr><th>Width</th><th>Above</th><th>Below</th><th>Height</th></tr>${gapRows}</table>`;
    await writeFile(join(outDir, "sheets", `${name}.html`), html);
  }
}
