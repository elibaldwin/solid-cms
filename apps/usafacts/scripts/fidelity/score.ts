import type { Box, Collected, CollectedImage, CollectedLook, CollectedRun } from "./collect";
import { offsetsInParent, shellGaps, type Offset } from "./offsets";

// FID-3 and FID-4: pairs what the live site drew with what this one drew, and scores each component on type, color,
// layout and presence. Pure: it reads two collections and says what differs.

export type Kind = "gap" | "missing" | "extra" | "smoothing" | "family" | "size" | "weight" | "line-height" | "letter-spacing" | "case" | "color" | "background" | "border" | "radius" | "across" | "order" | "width" | "left" | "surface" | "behind" | "hover" | "focus";

export interface Mismatch {
  component: string;
  kind: Kind;
  live: string;
  here: string;
  text?: string;
  /** The live run's size, for a line height. */
  size?: number;
  /** FID-11: the owner's decision that keeps this difference. */
  kept?: string;
}

export interface Tally {
  type: [ok: number, of: number];
  color: [ok: number, of: number];
  layout: [ok: number, of: number];
  presence: [found: number, of: number];
  /** FID-14: paired controls whose hover change and focus change both equal the live one's. */
  interaction: [ok: number, of: number];
  extra: number;
  instances: number;
  /** FID-11: color items that differ only as an owner's decision keeps them, counted apart. */
  kept?: number;
  /**
   * FID-11: in the related lists, the live images missing here on cards that pair with nothing, as the list is chosen
   * differently (REL-1), counted apart from presence.
   */
  keptPresence?: number;
  /** FID-11 and CLOAD-5: live frames missing where this site holds the chart's box, counted apart from presence. */
  keptHeld?: number;
}

/** FID-18: one difference inside a block, listed and not scored. */
export interface Inner {
  component: string;
  kind: "ground" | "border" | "radius" | "gap";
  live: string;
  here: string;
  /** Where: the words of the element, or the part the gap is above. */
  at: string;
}

export interface Gap {
  above: [live: number | null, here: number | null];
  below: [live: number | null, here: number | null];
  height: [live: number, here: number];
}

export interface Showcase {
  component: string;
  live: Box;
  here: Box;
  pairs: number;
}

export interface PageScore {
  components: Record<string, Tally>;
  mismatches: Mismatch[];
  gaps: Record<string, Gap[]>;
  showcases: Record<string, Showcase>;
  /** MATCH-9: drawings here that show past their block's or part's box, by how far, where live's don't. */
  spills?: { component: string; kind: string; by: number }[];
  /** Blocks that sit higher or lower in their parent than live's, where the shift starts (reported, not scored). */
  offsets?: Offset[];
  /** FID-18: what the scores don't see inside a block: its inner grounds, borders and corners, and its gaps down. */
  inner?: Inner[];
}

/** How far a drawing shows past a box, on any side: what its clipping parents let show, not its whole box. */
export function pastBox(image: { box: Box; visible?: Box }, box: Box | null): number {
  if (!box) return 0;
  const seen = image.visible ?? image.box;
  if (seen[2] <= 0 || seen[3] <= 0) return 0;
  return Math.max(0, box[0] - seen[0], seen[0] + seen[2] - (box[0] + box[2]), box[1] - seen[1], seen[1] + seen[3] - (box[1] + box[3]));
}

/** Content that differs by decision, left out of presence (FID-3), each with its reason. */
export interface Rule {
  name: string;
  reason: string;
  /** Leaves out the items of a component, or of a part, that only one side has. */
  components?: readonly string[];
  /** Leaves out what only this site draws, by its text. */
  hereOnlyText?: RegExp;
  /** Leaves out the blocks this site draws inside these components that the live site hides behind a flag. */
  hiddenInside?: readonly string[];
  /** Leaves out these components themselves: the live site draws them on one branch of a test the recordings can't show. */
  branches?: readonly string[];
  /**
   * FID-11: a difference the owner's decision keeps, named exactly: this live color against this one here, in text
   * inside stored rich text. It is still listed and scored; the table shows the score without it too.
   */
  keptColor?: { live: string; here: string; inRichText: true };
  /** FID-11: a block's ground the owner's decision keeps: this live ground and corner against these here, on these components. */
  keptGround?: { components: readonly string[]; live: { bg: string; radius: string }; here: { bg: string; radius: string } };
  /** FID-11: a live frame missing where this site holds the chart's box (collected as held), the owner's decision keeps. */
  keptHeld?: true;
  /**
   * Pairs the items of these components' lists by their place, for the first so many, and the runs inside an item by
   * their order (SEARCH-5): results whose entries differ by decision are compared as cards, though their words differ.
   * What doesn't pair this way isn't counted, as for `components`.
   */
  byPlace?: { components: readonly string[]; first: number };
  /** Applies only on these sample pages. */
  paths?: readonly string[];
}

export const RULES: readonly Rule[] = [
  { name: "search results", reason: "SEARCH-5: the search here is the site's own query and the live site's is its search service, so the results differ by decision; the first five results, and the trending cards, pair by their place, and inside a card by order, so their type, color and boxes are scored though their words differ.", byPlace: { components: ["shell:search-results", "shell:trending", "state:header-search"], first: 5 } },
  { name: "related lists", reason: "REL-1: a query chooses the related pages here, and the live site's search chose its own, so what only one side lists, and where a page both list sits in the list, aren't scored. Their type, color and boxes are.", components: ["shell:related", "shell:listing", "RelatedPages", "RelatedContent", "RelatedArticles"] },
  { name: "the rotating headline", reason: "The line showing depends on when the page was looked at.", components: ["AnimatedHeadlineRotation"] },
  { name: "entries behind a flag", reason: "The live site shows one branch of a test; this one draws its control. The recordings hold PostHog back, so the live side shows neither branch.", hiddenInside: ["ABTestWrapper"], branches: ["PCMEntry"] },
  { name: "inert parts", reason: "QUIET-3: what this site says in place of a form that would send something.", hereOnlyText: /^(Sign-up is off in this demo\.|The contact form is off in this demo\. Nothing was sent\.)$/ },
  { name: "newer live content", reason: "FID-3: the MCP list of changes (a fragment, on /mcp and /claude-connector) has entries live that are newer than the export, so what only one side lists isn't scored on those pages; its type, color and boxes are. /mcp stays in the sample for ContentModal and DividerBlock.", components: ["Accordion List"], paths: ["/mcp", "/claude-connector"] },
  { name: "CLOAD-5's Datawrapper skeleton", reason: "Owner's decision (CLOAD-5, v10.9): a Datawrapper chart's box shows the skeleton while its chart loads, as every chart's does (CLOAD-1), where live's frame shows nothing yet.", keptGround: { components: ["Datawrapper"], live: { bg: "transparent", radius: "0px" }, here: { bg: "rgb(247, 247, 243)", radius: "12px" } } },
  { name: "CLOAD-5's held chart", reason: "Owner's decision (CLOAD-5, v10.9): a chart that can't be drawn in the measurement, its host not recorded or not reached yet, keeps its box and its line (CLOAD-1, CLOAD-3) where live's frame drew.", keptHeld: true },
  { name: "OWN-4's retired grey", reason: "Owner's decision (v8 section 2, row 12): rich text stores the retired grey #54555b; the live site draws it, this build draws grey 700.", keptColor: { live: "rgb(84, 85, 91)", here: "rgb(78, 78, 78)", inRichText: true } },
];
/** Components that draw nothing of their own. */
const DRAW_NOTHING = new Set(["Fragment", "Symbol", "@builder.io/sdk:Symbol"]);

interface Owner {
  key: string;
  component: string;
  box: Box | null;
  ground?: Collected["blocks"][number]["ground"];
  block?: number;
  runs: CollectedRun[];
  images: CollectedImage[];
  looks: CollectedLook[];
  /** Hidden behind a flag on the live site. */
  flagged: boolean;
}

/** Each side's owners of text and images: the shell's parts by name, then blocks by id and occurrence. */
function owners(side: Collected, types: ReadonlyMap<string, string>, rules: readonly Rule[]): Map<string, Owner> {
  const hiddenInside = new Set(rules.flatMap((rule) => rule.hiddenInside ?? []));
  const branches = new Set(rules.flatMap((rule) => rule.branches ?? []));
  const out = new Map<string, Owner>();
  const seen = new Map<string, number>();
  const blockKey: string[] = [];
  const nameOf = (index: number) => side.blocks[index]!.name ?? types.get(side.blocks[index]!.id) ?? "unknown";
  side.blocks.forEach((block, index) => {
    const occurrence = seen.get(block.id) ?? 0;
    seen.set(block.id, occurrence + 1);
    const key = `b:${block.id}#${occurrence}`;
    blockKey.push(key);
    let flagged = branches.has(nameOf(index));
    for (let at = block.parent; at !== null; at = side.blocks[at]!.parent) if (hiddenInside.has(nameOf(at)) || branches.has(nameOf(at))) flagged = true;
    if (block.part === null && !DRAW_NOTHING.has(nameOf(index))) out.set(key, { key, component: nameOf(index), box: block.box, ground: block.ground, block: index, runs: [], images: [], looks: [], flagged });
  });
  for (const part of side.parts) if (!out.has(`p:${part.name}`)) out.set(`p:${part.name}`, { key: `p:${part.name}`, component: part.name.startsWith("state:") ? part.name : `shell:${part.name}`, box: part.box, runs: [], images: [], looks: [], flagged: false });
  /** The owner of an item: its part, else its nearest block that draws something of its own. */
  const ownerOf = (part: string | null, block: number | null) => {
    if (part !== null) return out.get(`p:${part}`);
    for (let at = block; at !== null; at = side.blocks[at]!.parent) {
      const owner = out.get(blockKey[at]!);
      if (owner) return owner;
    }
    return undefined;
  };
  for (const run of side.runs) ownerOf(run.part, run.block)?.runs.push(run);
  for (const image of side.images) ownerOf(image.part, image.block)?.images.push(image);
  for (const look of side.looks ?? []) ownerOf(look.part, look.block)?.looks.push(look);
  return out;
}

/** The longest run of equal items, in order, on both sides: which live item pairs with which item here. */
function align<T>(live: readonly T[], here: readonly T[], same: (a: T, b: T) => boolean): [number, number][] {
  const n = live.length;
  const m = here.length;
  const table = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) table[i]![j] = same(live[i]!, here[j]!) ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (same(live[i]!, here[j]!)) pairs.push([i++, j++]);
    else if (table[i + 1]![j]! >= table[i]![j + 1]!) i++;
    else j++;
  }
  return pairs;
}
/** Text compared without its spaces: a run that merged across a space-only text node can lose the space on one side. */
const words = (text: string) => text.replace(/\s+/g, "");
const alignByText = (live: readonly CollectedRun[], here: readonly CollectedRun[]) => align(live, here, (a, b) => words(a.text) === words(b.text));

/**
 * Pairs two lists' runs by place (SEARCH-5): the k-th item with the k-th, for the first `first` items, and inside a pair
 * of items the i-th run with the i-th. Runs in no item pair by text, as anywhere else.
 */
export function alignByPlace(live: readonly CollectedRun[], here: readonly CollectedRun[], first: number): [number, number][] {
  const itemsOf = (runs: readonly CollectedRun[]) => {
    const order: number[] = [];
    const byItem = new Map<number, number[]>();
    runs.forEach((run, index) => {
      if (run.item === undefined) return;
      if (!byItem.has(run.item)) order.push(run.item);
      (byItem.get(run.item) ?? byItem.set(run.item, []).get(run.item)!).push(index);
    });
    return order.slice(0, first).map((item) => byItem.get(item)!);
  };
  const [a, b] = [itemsOf(live), itemsOf(here)];
  const pairs: [number, number][] = [];
  for (let k = 0; k < Math.min(a.length, b.length); k++) for (let i = 0; i < Math.min(a[k]!.length, b[k]!.length); i++) pairs.push([a[k]![i]!, b[k]![i]!]);
  const loose = (runs: readonly CollectedRun[]) => runs.flatMap((run, index) => (run.item === undefined ? [index] : []));
  const [la, lb] = [loose(live), loose(here)];
  for (const [i, j] of alignByText(la.map((index) => live[index]!), lb.map((index) => here[index]!))) pairs.push([la[i]!, lb[j]!]);
  return pairs.sort((x, y) => x[0] - y[0]);
}
/**
 * Images have no text. They pair first with one of their sort and about their size, in order, so one that only one
 * side has doesn't shift the rest; then what is left pairs with what is left of its sort, in order, so a frame drawn at
 * another size, or an icon in another place, is present and judged on where it is.
 */
function alignImages(live: readonly CollectedImage[], here: readonly CollectedImage[]): [number, number][] {
  // A picture is a picture however it is drawn (an image, an inline SVG, a canvas, a video); a frame is a frame.
  const sort = (image: CollectedImage) => (image.kind === "iframe" ? "frame" : image.kind === "field" ? "field" : image.kind === "stand-in" ? "stand-in" : image.kind === "held" ? "held" : "picture");
  const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(4, a * 0.25);
  const pairs = align(live, here, (a, b) => sort(a) === sort(b) && close(a.box[2], b.box[2]) && close(a.box[3], b.box[3]));
  const leftLive = live.map((image, at) => ({ image, at })).filter(({ at }) => !pairs.some(([i]) => i === at));
  const leftHere = here.map((image, at) => ({ image, at })).filter(({ at }) => !pairs.some(([, j]) => j === at));
  for (const [x, y] of align(leftLive, leftHere, (a, b) => sort(a.image) === sort(b.image))) pairs.push([leftLive[x]!.at, leftHere[y]!.at]);
  return pairs.sort((a, b) => a[0] - b[0]);
}

const rgba = (value: string) => {
  if (value === "transparent") return [0, 0, 0, 0];
  const parts = value.match(/[\d.]+/g)?.map(Number) ?? [];
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
};
/** One color written two ways is one color: compared as resolved values, alpha included. */
export const sameColor = (a: string, b: string) => {
  const [x, y] = [rgba(a), rgba(b)];
  return Math.abs(x[0]! - y[0]!) <= 2 && Math.abs(x[1]! - y[1]!) <= 2 && Math.abs(x[2]! - y[2]!) <= 2 && Math.abs(x[3]! - y[3]!) <= 0.02;
};
const sameBorder = (a: string, b: string) => {
  if (a === "none" || b === "none") return a === b;
  const [wa, sa, ...ca] = a.split(" ");
  const [wb, sb, ...cb] = b.split(" ");
  return Math.abs(parseFloat(wa!) - parseFloat(wb!)) <= 0.5 && sa === sb && sameColor(ca.join(" "), cb.join(" "));
};

/** Where an item sits beside the one before it: on the same line, to its left or right, or below it. */
function relation(item: Box, before: Box | undefined): string {
  if (!before) return "first";
  const overlap = Math.min(item[1] + item[3], before[1] + before[3]) - Math.max(item[1], before[1]);
  if (overlap > Math.min(item[3], before[3]) / 2) return item[0] >= before[0] ? "right" : "left";
  return item[1] >= before[1] ? "below" : "above";
}

const empty = (): Tally => ({ type: [0, 0], color: [0, 0], layout: [0, 0], presence: [0, 0], interaction: [0, 0], extra: 0, instances: 0 });
const px = (value: number) => `${value}px`;

const INNER_GAP = 4;
const NOTHING_DRAWN: Pick<CollectedLook, "bg" | "border"> = { bg: "transparent", border: ["none", "none", "none", "none"] };
const sameSide = (a: string, b: string) => {
  if (a === "none" || b === "none") return a === b;
  const [wa, ...ca] = a.split(" ");
  const [wb, ...cb] = b.split(" ");
  return Math.abs(parseFloat(wa!) - parseFloat(wb!)) <= 0.5 && sameColor(ca.join(" "), cb.join(" "));
};
/** A color over what is behind it, as the eye sees it, written as the collector writes colors. */
export function seen(top: string, under: string): string {
  const [a, b] = [rgba(top), rgba(under)];
  const alpha = a[3]! + b[3]! * (1 - a[3]!);
  if (alpha === 0) return "transparent";
  const mix = [0, 1, 2].map((i) => Math.round((a[i]! * a[3]! + b[i]! * b[3]! * (1 - a[3]!)) / alpha));
  return alpha >= 0.995 ? `rgb(${mix.join(", ")})` : `rgba(${mix.join(", ")}, ${Math.round(alpha * 100) / 100})`;
}
const borderText = (sides: CollectedLook["border"]) => (sides.every((side) => side === sides[0]) ? sides[0] : sides.join(" / "));

/**
 * FID-18: an owner's inner elements that draw, paired by their words (or their nearest worded parent's) and order. One
 * drawn on one side only is listed where the other side shows its words: a link with no ground where live's has one.
 */
function innerLooks(result: PageScore, component: string, a: Owner, b: Owner, t: Tally): void {
  const keyed = (looks: readonly CollectedLook[]) => {
    const seen = new Map<string, number>();
    return new Map(looks.map((look) => {
      const n = seen.get(look.key) ?? 0;
      seen.set(look.key, n + 1);
      return [`${look.key}#${n}`, look] as const;
    }));
  };
  // A ground drawn twice over itself, the same box and the same look (a wrapper and its only child), shows once.
  const once = (looks: readonly CollectedLook[]) =>
    looks.filter((look, at) => !looks.slice(0, at).some((other) => other.key === look.key && other.bg === look.bg && other.radius === look.radius && other.border.join() === look.border.join() && other.box.every((value, index) => Math.abs(value - look.box[index]!) <= 1)));
  const [live, here] = [keyed(once(a.looks)), keyed(once(b.looks))];
  const textOf = (owner: Owner) => words(owner.runs.map((run) => run.text).join(""));
  const shows = { live: textOf(a), here: textOf(b) };
  const push = (kind: Inner["kind"], x: string, y: string, at: string) => {
    (result.inner ??= []).push({ component, kind, live: x, here: y, at: at.slice(0, 60) });
    result.mismatches.push({ component, kind: kind === "ground" ? "background" : kind, live: x, here: y, text: at.slice(0, 60) });
  };
  const pairs: [string, CollectedLook | undefined, CollectedLook | undefined][] = [];
  const leftLive = new Map(live);
  const leftHere = new Map(here);
  const at = (look: CollectedLook, owner: Owner): Box => [look.box[0] - (owner.box?.[0] ?? 0), look.box[1] - (owner.box?.[1] ?? 0), look.box[2], look.box[3]];
  const distance = (x: CollectedLook, y: CollectedLook) => at(x, a).reduce((sum, value, index) => sum + Math.abs(value - at(y, b)[index]!), 0);
  // Looks with the same words pair with the nearest of them, not the next in order: a tile's picture holder and its
  // count both read "6 articles".
  const wordsOf = (key: string) => key.replace(/#\d+$/, "");
  for (const [key, x] of live) {
    const candidates = [...leftHere].filter(([other]) => wordsOf(other) === wordsOf(key));
    if (candidates.length === 0) continue;
    const [otherKey, y] = candidates.sort((p, q) => distance(x, p[1]) - distance(x, q[1]))[0]!;
    pairs.push([key, x, y]);
    leftLive.delete(key);
    leftHere.delete(otherKey);
  }
  // Words that begin alike, at least 20 letters of them, pair what is left: one side's text runs on (a banner's picker).
  const shared = (p: string, q: string) => {
    let n = 0;
    while (n < p.length && n < q.length && p[n] === q[n]) n++;
    return n;
  };
  for (const [key, x] of new Map(leftLive)) {
    if (key.startsWith("in:")) continue;
    const candidates = [...leftHere].filter(([other]) => !other.startsWith("in:") && shared(wordsOf(key), wordsOf(other)) >= 20);
    if (candidates.length === 0) continue;
    const [otherKey, y] = candidates.sort((p, q) => distance(x, p[1]) - distance(x, q[1]))[0]!;
    pairs.push([key, x, y]);
    leftLive.delete(key);
    leftHere.delete(otherKey);
  }
  // What their words don't pair, their place in the owner does: the same box, within 8 px.
  for (const [key, x] of new Map(leftLive)) {
    const found = [...leftHere].find(([, y]) => at(x, a).every((value, index) => Math.abs(value - at(y, b)[index]!) <= 8));
    if (!found) continue;
    pairs.push([key, x, found[1]]);
    leftLive.delete(key);
    leftHere.delete(found[0]);
  }
  for (const [key, x] of leftLive) pairs.push([key, x, undefined]);
  for (const [key, y] of leftHere) pairs.push([key, undefined, y]);
  for (const [key, x, y] of pairs) {
    const words_ = key.replace(/#\d+$/, "");
    // A block's root is scored already: with another root, or alone, it isn't listed.
    const rootish = (look: CollectedLook | undefined) => !look || look.root === true;
    if (rootish(x) && rootish(y)) continue;
    if (!x || !y) {
      if ((x ?? y)!.root || words_.startsWith("in:") || !words_) continue;
      if (!(x ? shows.here : shows.live).includes(words_)) continue;
    }
    const [l, h] = [{ ...(x ?? NOTHING_DRAWN) }, { ...(y ?? NOTHING_DRAWN) }];
    // A border drawn in its own ground's color isn't seen (a chosen tab's border on its fill): as none.
    const unseen = (look: CollectedLook | Pick<CollectedLook, "bg" | "border">) => look.border.map((side) => (side !== "none" && look.bg !== "transparent" && sameColor(side.split(" ").slice(1).join(" "), look.bg) ? "none" : side)) as CollectedLook["border"];
    [l.border, h.border] = [unseen(l), unseen(h)];

    // A ground as the eye sees it, over what is behind: white on white, or pink over pink, is no difference. One side
    // with nothing drawn shows what is behind the other's.
    const behind = (x ?? y)!.behind;
    const overPicture = x?.behind === "picture" || y?.behind === "picture";
    const groundOk = overPicture ? sameColor(l.bg, h.bg) : sameColor(seen(l.bg, x?.behind ?? behind), seen(h.bg, y?.behind ?? behind));
    if (!groundOk) push("ground", l.bg, h.bg, words_);
    if (!l.border.every((side, at) => sameSide(side, h.border[at]!))) push("border", borderText(l.border), borderText(h.border), words_);
    // FID-19: color takes the ground as seen and the colors of the sides both draw; layout the sides' widths and the corner.
    const widthOf = (side: string) => (side === "none" ? 0 : parseFloat(side));
    const tintOf = (side: string) => side.split(" ").slice(1).join(" ");
    const tintsOk = l.border.every((side, at) => side === "none" || h.border[at] === "none" || sameColor(tintOf(side), tintOf(h.border[at]!)));
    const widthsOk = l.border.every((side, at) => Math.abs(widthOf(side) - widthOf(h.border[at]!)) <= 0.5);
    // A corner as drawn: no rounder than half the shorter side, so 48 px and 9999 px on a 32 px button are one pill.
    const drawnRadius = (look: CollectedLook) => Math.min(parseFloat(look.radius) || 0, Math.min(look.box[2], look.box[3]) / 2);
    // Two full pills are one corner, whatever their heights (a button 28 px tall and one 31).
    const pill = (look: CollectedLook) => (parseFloat(look.radius) || 0) >= Math.min(look.box[2], look.box[3]) / 2 - 0.5;
    const radiusOk = !x || !y || (pill(x) && pill(y)) || Math.abs(drawnRadius(x) - drawnRadius(y)) <= 1;
    if (!radiusOk) push("radius", x!.radius, y!.radius, words_);
    t.color[0] += groundOk && tintsOk ? 1 : 0;
    t.color[1]++;
    t.layout[0] += widthsOk && radiusOk ? 1 : 0;
    t.layout[1]++;
  }
}

/**
 * FID-18: an owner's paired parts in reading order, top to bottom: the distance down from each to the next below it,
 * and from the owner's top and bottom edges to its first and last, where the two sides differ by 4 px or more.
 */
function innerGaps(result: PageScore, component: string, boxes: [Box | null, Box | null], items: (readonly [Box, Box, string])[], unpaired: [readonly Box[], readonly Box[]], t: Tally): void {
  const [outerLive, outerHere] = boxes;
  if (!outerLive || !outerHere || items.length === 0) return;
  const sorted = [...items].sort((p, q) => p[0][1] - q[0][1]);
  const bottom = (box: Box) => box[1] + box[3];
  // FID-19: a part one side has and the other lacks, between two ends, leaves that gap uncompared: presence counts it.
  const between = (side: 0 | 1, from: number, to: number) => unpaired[side].some((box) => box[1] >= from - 1 && bottom(box) <= to + 1);
  const compare = (live: number, here: number, at: string) => {
    const ok = Math.abs(live - here) < INNER_GAP;
    t.layout[0] += ok ? 1 : 0;
    t.layout[1]++;
    if (ok) return;
    (result.inner ??= []).push({ component, kind: "gap", live: `${Math.round(live)} px`, here: `${Math.round(here)} px`, at: at.slice(0, 60) });
    result.mismatches.push({ component, kind: "gap", live: `${Math.round(live)} px`, here: `${Math.round(here)} px`, text: at.slice(0, 60) });
  };
  // A block stretched far past what it holds on both sides (a rail down a page's grid) has no edge gap to speak of: one
  // larger than its parts' own height, on both sides, is the page's length, not the component's.
  const extent = (side: 0 | 1) => Math.max(...sorted.map((item) => bottom(item[side]))) - Math.min(...sorted.map((item) => item[side][1]));
  const stretched = (live: number, here: number) => Math.min(live, here) > Math.max(extent(0), extent(1));
  const edge = (live: number, here: number, at: string) => (stretched(live, here) ? undefined : compare(live, here, at));
  const first = sorted[0]!;
  if (!between(0, outerLive[1], first[0][1]) && !between(1, outerHere[1], first[1][1])) edge(first[0][1] - outerLive[1], first[1][1] - outerHere[1], `top, to "${first[2]}"`);
  for (let i = 1; i < sorted.length; i++) {
    const [prev, next] = [sorted[i - 1]!, sorted[i]!];
    // Only the next part down on both sides: parts side by side, or in other columns, have no gap down between them.
    if (next[0][1] < bottom(prev[0]) - 1 || next[1][1] < bottom(prev[1]) - 1) continue;
    if (between(0, bottom(prev[0]), next[0][1]) || between(1, bottom(prev[1]), next[1][1])) continue;
    compare(next[0][1] - bottom(prev[0]), next[1][1] - bottom(prev[1]), `above "${next[2]}"`);
  }
  const last = (side: 0 | 1) => Math.max(...sorted.map((item) => bottom(item[side])));
  if (!between(0, last(0), bottom(outerLive)) && !between(1, last(1), bottom(outerHere))) edge(bottom(outerLive) - last(0), bottom(outerHere) - last(1), "bottom");
}

export function scorePage(live: Collected, here: Collected, types: ReadonlyMap<string, string>, rules: readonly Rule[] = RULES): PageScore {
  const result: PageScore = { components: {}, mismatches: [], gaps: {}, showcases: {} };
  const tally = (component: string) => (result.components[component] ??= empty());
  const byPlaceOf = (component: string) => rules.find((rule) => rule.byPlace?.components.includes(component))?.byPlace;
  const quiet = (component: string) => rules.some((rule) => rule.components?.includes(component) || rule.byPlace?.components.includes(component));
  const hereOnlyAllowed = (run: CollectedRun) => rules.some((rule) => rule.hereOnlyText?.test(run.text));
  const liveOwners = owners(live, types, rules);
  const hereOwners = owners(here, types, rules);
  // A block inside a fragment is "<instance>__<block>" here; the live page names it by the block's own id, the same for
  // each place the fragment is (a carousel of one card symbol), and counts them in page order: so is each here.
  const placed = new Map<string, number>();
  for (const [key, owner] of hereOwners) {
    const inFragment = key.match(/^b:[^#]*__([^#]+)#(\d+)$/);
    if (!inFragment || liveOwners.has(key)) continue;
    const at = placed.get(inFragment[1]!) ?? 0;
    placed.set(inFragment[1]!, at + 1);
    const own = `b:${inFragment[1]}#${at}`;
    if (!liveOwners.has(own) || hereOwners.has(own)) continue;
    hereOwners.delete(key);
    hereOwners.set(own, { ...owner, key: own });
  }
  const leftLive: { run: CollectedRun; owner: Owner }[] = [];
  const leftHere: { run: CollectedRun; owner: Owner }[] = [];

  const checkRun = (component: string, a: CollectedRun, b: CollectedRun, origin: [Box | null, Box | null], before: [Box | undefined, Box | undefined]) => {
    const t = tally(component);
    const miss = (kind: Kind, x: string, y: string) => result.mismatches.push({ component, kind, live: x, here: y, text: a.text.slice(0, 60) });
    const found = result.mismatches.length;
    if (a.family !== b.family) miss("family", a.family, b.family);
    if (Math.abs(a.size - b.size) > 0.25) miss("size", px(a.size), px(b.size));
    if (a.weight !== b.weight) miss("weight", String(a.weight), String(b.weight));
    if (Math.abs(a.lh - b.lh) > 0.5) result.mismatches.push({ component, kind: "line-height", live: px(a.lh), here: px(b.lh), text: a.text.slice(0, 60), size: a.size });
    if (Math.abs(a.ls - b.ls) > 0.1) miss("letter-spacing", px(a.ls), px(b.ls));
    if (a.case !== b.case) miss("case", a.case, b.case);
    if ((a.smooth ?? "auto") !== (b.smooth ?? "auto")) miss("smoothing", a.smooth ?? "auto", b.smooth ?? "auto");
    t.type[0] += result.mismatches.length === found ? 1 : 0;
    t.type[1]++;
    const colorOk = sameColor(a.color, b.color);
    const keptBy = colorOk ? undefined : rules.find((rule) => rule.keptColor && b.rich && sameColor(a.color, rule.keptColor.live) && sameColor(b.color, rule.keptColor.here));
    if (!colorOk) result.mismatches.push({ component, kind: "color", live: a.color, here: b.color, text: a.text.slice(0, 60), ...(keptBy ? { kept: keptBy.name } : {}) });
    if (keptBy) t.kept = (t.kept ?? 0) + 1;
    t.color[0] += colorOk ? 1 : 0;
    t.color[1]++;
    checkPlace(component, a.box, b.box, origin, before, a.text);
  };
  const checkPlace = (component: string, a: Box, b: Box, origin: [Box | null, Box | null], before: [Box | undefined, Box | undefined], text?: string) => {
    // A list chosen differently by decision (REL-1) puts a page it shares with the live one in another place.
    if (quiet(component)) return;
    const t = tally(component);
    const dx = a[0] - (origin[0]?.[0] ?? 0) - (b[0] - (origin[1]?.[0] ?? 0));
    const across = Math.abs(dx) <= 8;
    const order = relation(a, before[0]) === relation(b, before[1]);
    if (!across) result.mismatches.push({ component, kind: "across", live: px(Math.round(a[0] - (origin[0]?.[0] ?? 0))), here: px(Math.round(b[0] - (origin[1]?.[0] ?? 0))), text: text?.slice(0, 60) });
    if (!order) result.mismatches.push({ component, kind: "order", live: relation(a, before[0]), here: relation(b, before[1]), text: text?.slice(0, 60) });
    t.layout[0] += across && order ? 1 : 0;
    t.layout[1]++;
  };

  for (const [key, a] of liveOwners) {
    const b = hereOwners.get(key);
    const component = b?.component ?? a.component;
    const t = tally(component);
    const counted = (owner: Owner) => owner.runs.length + owner.images.length;
    if (!b) {
      t.presence[1] += quiet(component) ? 0 : counted(a);
      if (!quiet(component)) for (const run of a.runs) leftLive.push({ run, owner: a });
      continue;
    }
    t.instances++;
    // The block itself: its width and left edge, its ground.
    if (a.block !== undefined && b.block !== undefined && a.box && b.box) {
      const widthOk = Math.abs(a.box[2] - b.box[2]) <= a.box[2] * 0.02;
      const leftOk = Math.abs(a.box[0] - b.box[0]) <= 4;
      if (!widthOk) result.mismatches.push({ component, kind: "width", live: px(a.box[2]), here: px(b.box[2]) });
      if (!leftOk) result.mismatches.push({ component, kind: "left", live: px(a.box[0]), here: px(b.box[0]) });
      t.layout[0] += widthOk && leftOk ? 1 : 0;
      t.layout[1]++;
      const grounds: [Kind, boolean, string, string][] = [
        ["background", sameColor(a.ground!.bg, b.ground!.bg), a.ground!.bg, b.ground!.bg],
        ["border", sameBorder(a.ground!.border, b.ground!.border), a.ground!.border, b.ground!.border],
        ["radius", a.ground!.radius === b.ground!.radius, a.ground!.radius, b.ground!.radius],
      ];
      const groundKept = rules.find((rule) => rule.keptGround?.components.includes(component) && sameColor(a.ground!.bg, rule.keptGround.live.bg) && sameColor(b.ground!.bg, rule.keptGround.here.bg) && a.ground!.radius === rule.keptGround.live.radius && b.ground!.radius === rule.keptGround.here.radius);
      for (const [kind, ok, x, y] of grounds) {
        const keptBy = !ok && kind !== "border" ? groundKept?.name : undefined;
        if (!ok) result.mismatches.push({ component, kind, live: x, here: y, ...(keptBy ? { kept: keptBy } : {}) });
        if (keptBy) t.kept = (t.kept ?? 0) + 1;
        t.color[0] += ok ? 1 : 0;
        t.color[1]++;
      }
      gap(result, component, live, a.block, here, b.block);
    }
    const byPlace = byPlaceOf(component);
    const pairs = byPlace ? alignByPlace(a.runs, b.runs, byPlace.first) : alignByText(a.runs, b.runs);
    const pairedLive = new Set(pairs.map(([i]) => i));
    const pairedHere = new Set(pairs.map(([, j]) => j));
    let before: [Box | undefined, Box | undefined] = [undefined, undefined];
    for (const [i, j] of pairs) {
      checkRun(component, a.runs[i]!, b.runs[j]!, [a.box, b.box], before);
      before = [a.runs[i]!.box, b.runs[j]!.box];
    }
    const imagePairs = alignImages(a.images, b.images);
    const images = imagePairs.length;
    if (!quiet(component) && !a.flagged) {
      innerLooks(result, component, a, b, t);
      const unpairedOf = (owner: Owner, runs: Set<number>, images: Set<number>) => [...owner.runs.filter((_, at) => !runs.has(at)).map((run) => run.box), ...owner.images.filter((image, at) => !images.has(at) && image.kind !== "held").map((image) => image.box)];
      const unpaired: [Box[], Box[]] = [unpairedOf(a, pairedLive, new Set(imagePairs.map(([i]) => i))), unpairedOf(b, pairedHere, new Set(imagePairs.map(([, j]) => j)))];
      innerGaps(result, component, [a.box, b.box], [...pairs.map(([i, j]) => [a.runs[i]!.box, b.runs[j]!.box, a.runs[i]!.text] as const), ...imagePairs.map(([i, j]) => [a.images[i]!.box, b.images[j]!.box, `(${a.images[i]!.kind})`] as const)], unpaired, t);
    }
    // MATCH-9: drawings that show past their block's or part's box, beyond as many as live's same block shows past its own
    // (a wave a short banner should cut; a row of cards that runs to the screen's edge on both sides isn't one).
    // Text counts too: the answer carousel's faint facts once escaped their section (28011e6).
    // An opened surface's text lies over the page by design, away from what opened it.
    const drawn = (owner: Owner) => [...owner.images, ...(component.startsWith("state:") ? [] : owner.runs.map((run) => ({ kind: "text", box: run.box, ...(run.visible ? { visible: run.visible } : {}) })))];
    const pastHere = drawn(b).map((image) => ({ image, by: pastBox(image, b.box) })).filter(({ by }) => by > 4);
    const pastLive = drawn(a).filter((image) => pastBox(image, a.box) > 4).length;
    for (const { image, by } of pastHere.sort((x, y) => y.by - x.by).slice(0, Math.max(0, pastHere.length - pastLive))) (result.spills ??= []).push({ component, kind: image.kind, by: Math.round(by) });
    let imageBefore: [Box | undefined, Box | undefined] = [undefined, undefined];
    for (const [i, j] of imagePairs) {
      checkPlace(component, a.images[i]!.box, b.images[j]!.box, [a.box, b.box], imageBefore);
      imageBefore = [a.images[i]!.box, b.images[j]!.box];
      // A field's ground counts with the color, as a block's does.
      const [x, y] = [a.images[i]!.ground, b.images[j]!.ground];
      if (x && y) {
        for (const [kind, ok, live, here] of [
          ["background", sameColor(x.bg, y.bg), x.bg, y.bg],
          ["border", sameBorder(x.border, y.border), x.border, y.border],
          ["radius", x.radius === y.radius, x.radius, y.radius],
        ] as [Kind, boolean, string, string][]) {
          if (!ok) result.mismatches.push({ component, kind, live, here });
          t.color[0] += ok ? 1 : 0;
          t.color[1]++;
        }
      }
    }
    // Content that differs by decision counts only what pairs; but a card that draws the mark where live draws its
    // image is missing that image, whatever the list holds.
    const standIns = b.images.filter((image) => image.kind === "stand-in").length;
    const drawnAsMark = quiet(component) ? Math.min(Math.max(0, a.images.length - images), standIns) : 0;
    if (Math.min(Math.max(0, a.images.length - images), standIns) > 0) result.mismatches.push({ component, kind: "missing", live: `${Math.min(Math.max(0, a.images.length - images), standIns)} images`, here: "the mark in their place" });
    t.presence[0] += pairs.length + images;
    t.presence[1] += quiet(component) ? pairs.length + images + drawnAsMark : counted(a);
    const heldBy = quiet(component) ? undefined : rules.find((rule) => rule.keptHeld);
    const pairedLiveImages = new Set(imagePairs.map(([i]) => i));
    const held = heldBy ? Math.min(b.images.filter((image) => image.kind === "held").length, a.images.filter((image, at) => image.kind === "iframe" && !pairedLiveImages.has(at)).length) : 0;
    if (held > 0) {
      t.keptHeld = (t.keptHeld ?? 0) + held;
      result.mismatches.push({ component, kind: "missing", live: `${held} frames`, here: "the chart's box, held", kept: heldBy!.name });
    }
    if (drawnAsMark > 0) {
      const pairedItems = new Set(b.runs.filter((run, index) => pairedHere.has(index) && run.item !== undefined).map((run) => run.item));
      const unlisted = b.images.filter((image) => image.kind === "stand-in" && image.item !== undefined && !pairedItems.has(image.item)).length;
      if (unlisted > 0) t.keptPresence = (t.keptPresence ?? 0) + Math.min(drawnAsMark, unlisted);
    }
    a.runs.forEach((run, index) => pairedLive.has(index) || leftLive.push({ run, owner: a }));
    b.runs.forEach((run, index) => pairedHere.has(index) || leftHere.push({ run, owner: b }));
    t.extra += Math.max(0, b.images.length - standIns - b.images.filter((image) => image.kind === "held").length - images);
    if (a.box && b.box && (!result.showcases[component] || pairs.length > result.showcases[component]!.pairs)) result.showcases[component] = { component, live: a.box, here: b.box, pairs: pairs.length };
  }
  // Live text that sits under no block or part (drawn by the live page around its content) can pair across the page too.
  const owned = new Set<CollectedRun>([...liveOwners.values()].flatMap((owner) => owner.runs));
  const unowned: Owner = { key: "page", component: "page", box: null, runs: live.runs.filter((run) => !owned.has(run)), images: [], looks: [], flagged: false };
  for (const run of unowned.runs) leftLive.push({ run, owner: unowned });
  const branchNames = new Set(rules.flatMap((rule) => rule.branches ?? []));
  for (const [key, b] of hereOwners) {
    // A test's branch has its row, with nothing compared, so the report says why.
    if (b.flagged && branchNames.has(b.component)) tally(b.component).instances++;
    if (liveOwners.has(key) || b.flagged || quiet(b.component)) continue;
    tally(b.component).extra += b.images.filter((image) => image.kind !== "stand-in" && image.kind !== "held").length;
    for (const run of b.runs) leftHere.push({ run, owner: b });
  }
  // What didn't pair inside its block pairs across the page where its text is on each side once: a block drawn under
  // another id, or text moved to another block. It is placed on the page, not in its block.
  const once = (list: { run: CollectedRun }[]) => {
    const counts = new Map<string, number>();
    for (const { run } of list) counts.set(words(run.text), (counts.get(words(run.text)) ?? 0) + 1);
    return counts;
  };
  const liveOnce = once(leftLive);
  const hereOnce = once(leftHere);
  // What an opened state holds pairs only inside the state: its text found elsewhere on the page isn't the state drawn.
  const inState = (owner: Owner) => owner.component.startsWith("state:");
  const hereByText = new Map(leftHere.filter(({ run, owner }) => !inState(owner) && hereOnce.get(words(run.text)) === 1).map((entry) => [words(entry.run.text), entry]));
  const matchedHere = new Set<CollectedRun>();
  for (const { run, owner } of leftLive) {
    const other = !inState(owner) && liveOnce.get(words(run.text)) === 1 ? hereByText.get(words(run.text)) : undefined;
    // A pair found across the page counts for this site's component, which knows its name; the live block it sits in
    // can be another one's (a component drawn inside its parent's markup).
    const component = other ? other.owner.component : owner.component;
    if (other) {
      matchedHere.add(other.run);
      checkRun(component, run, other.run, [null, null], [undefined, undefined]);
      tally(component).presence[0]++;
      // A list chosen by decision counted only what paired in it, so a run of it that pairs here wasn't counted yet.
      const uncounted = owner !== unowned && quiet(owner.component);
      if (owner === unowned || component !== owner.component || uncounted) tally(component).presence[1]++;
      if (owner !== unowned && component !== owner.component && !uncounted) tally(owner.component).presence[1]--;
    } else if (owner !== unowned) result.mismatches.push({ component: owner.component, kind: "missing", live: run.text.slice(0, 80), here: "" });
  }
  for (const { run, owner } of leftHere) {
    if (matchedHere.has(run) || owner.flagged || hereOnlyAllowed(run) || quiet(owner.component)) continue;
    tally(owner.component).extra++;
    result.mismatches.push({ component: owner.component, kind: "extra", live: "", here: run.text.slice(0, 80) });
  }
  // FID-9: an opened state's surface against the screen (its left and top edges, width and height, within 8 px or 2%),
  // and what lies behind it.
  const hereStates = new Map((here.states ?? []).map((state) => [state.name, state]));
  for (const state of live.states ?? []) {
    if (!state.opened || !state.screen || !state.view) continue;
    const component = `state:${state.name}`;
    const t = tally(component);
    const other = hereStates.get(state.name);
    if (!other?.opened || !other.screen) {
      result.mismatches.push({ component, kind: "missing", live: "opens", here: other?.why ?? "not measured" });
      t.layout[1] += 4;
      t.color[1]++;
      continue;
    }
    const names = ["left", "top", "width", "height"];
    // A surface that moves with the page (a dropdown, a section that unfolds) is placed against the control that opened
    // it: where each page comes to rest after scrolling to the control differs by tens of pixels. One pinned to the
    // screen's edges (a panel, an overlay) is placed against the screen.
    const pinned = (screen: Box, view: [number, number]) => screen[1] <= 1 || Math.abs(screen[1] + screen[3] - view[1]) <= 1;
    // Only down: a page scrolls up and down, so across the surface is still placed against the screen.
    const shift = state.control && other.control && !pinned(state.screen, state.view) ? [0, state.control[1] - other.control[1]] : [0, 0];
    state.screen.forEach((value, at) => {
      const extent = state.view![at % 2]!;
      const theirs = other.screen![at]! + (at < 2 ? shift[at]! : 0);
      t.layout[1]++;
      if (Math.abs(value - theirs) <= Math.max(8, extent * 0.02)) t.layout[0]++;
      else result.mismatches.push({ component, kind: "surface", live: `${names[at]} ${value}`, here: `${names[at]} ${Math.round(theirs * 10) / 10}` });
    });
    const behind = (side: { color: string; filter: string }) => `${side.color} ${side.filter}`;
    const sameBehind = state.behind && other.behind && (state.behind.color === other.behind.color || (state.behind.color.startsWith("rgb") || state.behind.color.startsWith("color") ? sameColor(state.behind.color, other.behind.color) : false)) && state.behind.filter === other.behind.filter;
    t.color[1]++;
    if (sameBehind) t.color[0]++;
    else result.mismatches.push({ component, kind: "behind", live: state.behind ? behind(state.behind) : "?", here: other.behind ? behind(other.behind) : "?" });
  }
  // FID-14: a control pairs with the one with its text in the same block or part, whatever its element; its hover change and its focus
  // change must both equal the live one's. Where the live site falls back to the browser's own focus ring, any ring
  // drawn here passes (the design system's ring is drawn instead).
  const hereControls = new Map((here.interactions ?? []).map((control) => [`${control.owner}|${words(control.text)}`, control]));
  for (const control of live.interactions ?? []) {
    const other = hereControls.get(`${control.owner}|${words(control.text)}`);
    if (!other) continue;
    const component = other.component ?? (control.owner.startsWith("p:") ? `shell:${control.owner.slice(2)}` : (types.get(control.owner.slice(2)) ?? "unknown"));
    const t = tally(component);
    const browserRing = control.focus.some((change) => change === "self outlineStyle → auto");
    const hoverOk = sameChanges(control.hover, other.hover);
    const focusOk = browserRing ? other.focus.some((change) => change.startsWith("self outlineStyle → ") && !change.endsWith("none")) : sameChanges(control.focus, other.focus);
    t.interaction[1]++;
    if (hoverOk && focusOk) t.interaction[0]++;
    const label = control.text.slice(0, 60);
    if (!hoverOk) result.mismatches.push({ component, kind: "hover", live: control.hover.join("; ") || "no change", here: other.hover.join("; ") || "no change", text: label });
    if (!focusOk) result.mismatches.push({ component, kind: "focus", live: control.focus.join("; ") || "no change", here: other.focus.join("; ") || "no change", text: label });
  }
  result.offsets = [...shellGaps(live, here, types), ...offsetsInParent(live, here, types)];
  return result;
}

function gap(result: PageScore, component: string, live: Collected, a: number, here: Collected, b: number) {
  const around = (side: Collected, index: number): [number | null, number | null] => {
    const block = side.blocks[index]!;
    const siblings = side.blocks.filter((other) => other.parent === block.parent && other.part === block.part);
    const at = siblings.indexOf(block);
    const previous = siblings[at - 1];
    const next = siblings[at + 1];
    return [previous ? Math.round(block.box[1] - (previous.box[1] + previous.box[3])) : null, next ? Math.round(next.box[1] - (block.box[1] + block.box[3])) : null];
  };
  const [liveAbove, liveBelow] = around(live, a);
  const [hereAbove, hereBelow] = around(here, b);
  (result.gaps[component] ??= []).push({ above: [liveAbove, hereAbove], below: [liveBelow, hereBelow], height: [Math.round(live.blocks[a]!.box[3]), Math.round(here.blocks[b]!.box[3])] });
}

/** A share as a score from 0 to 100; nothing to score is 100. */
/** Two lists of changes are the same where each property, in the same place, moved to the same value (colors resolved). */
export function sameChanges(live: readonly string[], here: readonly string[]): boolean {
  // The identity transform is no transform, however it is written; a shadow's empty layers (Tailwind's rings, unset:
  // transparent and of no size) draw nothing.
  const plain = (value: string) => {
    if (value === "matrix(1, 0, 0, 1, 0, 0)") return "none";
    if (!value.includes("rgba(0, 0, 0, 0) 0px 0px 0px 0px")) return value;
    const layers = value.split(/,\s*(?![^()]*\))/).filter((layer) => layer.trim() !== "rgba(0, 0, 0, 0) 0px 0px 0px 0px");
    return layers.length ? layers.join(", ") : "none";
  };
  const split = (list: readonly string[]) => new Map(list.map((change) => change.split(" → ")).map(([key, value]) => [key!, plain(value!)] as [string, string]));
  const [a, b] = [split(live), split(here)];
  if (a.size !== b.size) return false;
  for (const [key, value] of a) {
    const other = b.get(key);
    if (other === undefined) return false;
    if (other !== value && !(/color|fill|stroke/i.test(key) && sameColor(value, other))) return false;
  }
  return true;
}

export const percent = ([ok, of]: [number, number]) => (of === 0 ? 100 : Math.round((1000 * ok) / of) / 10);

export function addTally(into: Tally, from: Tally) {
  for (const key of ["type", "color", "layout", "presence", "interaction"] as const) {
    into[key][0] += from[key][0] ?? 0;
    into[key][1] += from[key][1] ?? 0;
  }
  into.extra += from.extra;
  into.instances += from.instances;
  into.kept = (into.kept ?? 0) + (from.kept ?? 0);
  into.keptPresence = (into.keptPresence ?? 0) + (from.keptPresence ?? 0);
  into.keptHeld = (into.keptHeld ?? 0) + (from.keptHeld ?? 0);
}

export const emptyTally = empty;
