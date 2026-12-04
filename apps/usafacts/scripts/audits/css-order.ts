// CSSMOVE-1 (b): two stylesheets hold the same rules, each once, and no two rules that could conflict are in a different
// order. Two rules could conflict when they set the same property (a shorthand and its longhands counted as one), with
// the same importance and the same specificity, under conditions that can both hold. Whether two selectors ever meet on
// one element isn't tried, so a harmless pair may be named: it stays in the old order or is listed with its reason.
//   bun scripts/audits/css-order.ts <before> <after> [--allowed file.json] [--evidence file.json]
// --evidence holds what is known of the pages (Evidence: the class sets seen on one element, and the elements each
// selector matched in sample pages): two rules that can't style one element then cross freely.
// Each sheet is a .css file, or a page's address, whose largest <style> is taken (the site's sheet, as the dev server
// inlines it). Exits 1 when a rule is lost, added or doubled, or a pair could conflict and isn't allowed.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export type Specificity = readonly [number, number, number];
interface Range { lo: number; loOpen: boolean; hi: number; hiOpen: boolean }
/** One query of a media list: a width range and features that must (or must not) have a value. */
interface Query { range: Range; is: Map<string, string>; isNot: Map<string, Set<string>> }
export interface Unit {
  kind: "rule" | "at";
  /** The conditional groups around it, outermost first, as written. */
  context: string[];
  prelude: string;
  key: string;
  selectors: string[];
  specificities: Specificity[];
  /** Longhand properties set, each with its importance ("!" when important). */
  sets: Set<string>;
  /** The declaration that sets each longhand. */
  from: Map<string, string>;
  /** Either side of a media or supports condition, in disjunctive form. */
  when: Query[];
  /** For @keyframes and @font-face: what a later one would replace. */
  names: string;
}

const squash = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{};,>+~])\s*/g, "$1").replace(/:\s+/g, ":").trim();

/** Splits on a character at the top level: outside parentheses, brackets and strings. */
export function splitTop(text: string, on: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === on && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}

const add = (a: Specificity, b: Specificity): Specificity => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const most = (list: Specificity[]): Specificity => list.reduce((best, each) => (compare(each, best) > 0 ? each : best), [0, 0, 0] as Specificity);
const compare = (a: Specificity, b: Specificity) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const ELEMENT_LIKE = new Set(["before", "after", "first-line", "first-letter"]);

/** A complex selector's specificity, with :is(), :not() and :has() as their most specific argument and :where() as none. */
export function specificity(selector: string): Specificity {
  let total: Specificity = [0, 0, 0];
  let i = 0;
  const s = selector.trim();
  const argument = (from: number): [string, number] => {
    let depth = 0;
    for (let j = from; j < s.length; j++) {
      if (s[j] === "(") depth++;
      else if (s[j] === ")" && --depth === 0) return [s.slice(from + 1, j), j + 1];
    }
    return [s.slice(from + 1), s.length];
  };
  while (i < s.length) {
    const c = s[i]!;
    if (c === "#") {
      total = add(total, [1, 0, 0]);
      i++;
      while (i < s.length && /[\w-]/.test(s[i]!)) i++;
    } else if (c === ".") {
      total = add(total, [0, 1, 0]);
      i++;
      while (i < s.length && (/[\w-]/.test(s[i]!) || s[i] === "\\")) i += s[i] === "\\" ? 2 : 1;
    } else if (c === "[") {
      total = add(total, [0, 1, 0]);
      i = s.indexOf("]", i) + 1 || s.length;
    } else if (c === ":") {
      const element = s[i + 1] === ":";
      i += element ? 2 : 1;
      const start = i;
      while (i < s.length && /[\w-]/.test(s[i]!)) i++;
      const name = s.slice(start, i).toLowerCase();
      let inner: string | undefined;
      if (s[i] === "(") [inner, i] = argument(i);
      if (element || ELEMENT_LIKE.has(name)) total = add(total, [0, 0, 1]);
      else if (name === "where") continue;
      else if (name === "is" || name === "not" || name === "has" || name === "matches") total = add(total, most(splitTop(inner ?? "", ",").map(specificity)));
      else if ((name === "nth-child" || name === "nth-last-child") && inner && / of /.test(inner)) total = add(add(total, [0, 1, 0]), most(splitTop(inner.slice(inner.indexOf(" of ") + 4), ",").map(specificity)));
      else total = add(total, [0, 1, 0]);
    } else if (/[a-zA-Z]/.test(c)) {
      total = add(total, [0, 0, 1]);
      while (i < s.length && /[\w-]/.test(s[i]!)) i++;
    } else i++;
  }
  return total;
}

const SIDES = ["top", "right", "bottom", "left"];
const box = (prefix: string, suffix = "") => SIDES.map((side) => `${prefix}-${side}${suffix}`);
const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"].map((corner) => `border-${corner}-radius`);
// A shorthand and the longhands it sets; logical properties are read as physical, left to right and top to bottom.
const SHORTHANDS: Record<string, string[]> = {
  margin: box("margin"), padding: box("padding"), inset: SIDES, "scroll-margin": box("scroll-margin"), "scroll-padding": box("scroll-padding"),
  "margin-inline": ["margin-left", "margin-right"], "margin-block": ["margin-top", "margin-bottom"], "padding-inline": ["padding-left", "padding-right"], "padding-block": ["padding-top", "padding-bottom"],
  "inset-inline": ["left", "right"], "inset-block": ["top", "bottom"],
  "margin-inline-start": ["margin-left"], "margin-inline-end": ["margin-right"], "margin-block-start": ["margin-top"], "margin-block-end": ["margin-bottom"],
  "padding-inline-start": ["padding-left"], "padding-inline-end": ["padding-right"], "padding-block-start": ["padding-top"], "padding-block-end": ["padding-bottom"],
  "inset-inline-start": ["left"], "inset-inline-end": ["right"], "inset-block-start": ["top"], "inset-block-end": ["bottom"],
  "inline-size": ["width"], "block-size": ["height"], "min-inline-size": ["min-width"], "min-block-size": ["min-height"], "max-inline-size": ["max-width"], "max-block-size": ["max-height"],
  border: [...box("border", "-width"), ...box("border", "-style"), ...box("border", "-color")],
  "border-width": box("border", "-width"), "border-style": box("border", "-style"), "border-color": box("border", "-color"),
  ...Object.fromEntries(SIDES.map((side) => [`border-${side}`, [`border-${side}-width`, `border-${side}-style`, `border-${side}-color`]])),
  "border-inline": ["border-left-width", "border-left-style", "border-left-color", "border-right-width", "border-right-style", "border-right-color"],
  "border-block": ["border-top-width", "border-top-style", "border-top-color", "border-bottom-width", "border-bottom-style", "border-bottom-color"],
  "border-inline-start": ["border-left-width", "border-left-style", "border-left-color"], "border-inline-end": ["border-right-width", "border-right-style", "border-right-color"],
  "border-block-start": ["border-top-width", "border-top-style", "border-top-color"], "border-block-end": ["border-bottom-width", "border-bottom-style", "border-bottom-color"],
  "border-radius": CORNERS, "border-start-start-radius": ["border-top-left-radius"], "border-start-end-radius": ["border-top-right-radius"], "border-end-start-radius": ["border-bottom-left-radius"], "border-end-end-radius": ["border-bottom-right-radius"],
  "border-image": ["border-image-source", "border-image-slice", "border-image-width", "border-image-outset", "border-image-repeat"],
  outline: ["outline-width", "outline-style", "outline-color"],
  background: ["background-color", "background-image", "background-position-x", "background-position-y", "background-size", "background-repeat", "background-attachment", "background-origin", "background-clip"],
  "background-position": ["background-position-x", "background-position-y"],
  font: ["font-family", "font-size", "font-style", "font-variant", "font-weight", "font-stretch", "line-height"],
  "text-decoration": ["text-decoration-line", "text-decoration-style", "text-decoration-color", "text-decoration-thickness"],
  flex: ["flex-grow", "flex-shrink", "flex-basis"], "flex-flow": ["flex-direction", "flex-wrap"],
  gap: ["row-gap", "column-gap"], "grid-gap": ["row-gap", "column-gap"], "grid-row-gap": ["row-gap"], "grid-column-gap": ["column-gap"],
  grid: ["grid-template-rows", "grid-template-columns", "grid-template-areas", "grid-auto-rows", "grid-auto-columns", "grid-auto-flow"],
  "grid-template": ["grid-template-rows", "grid-template-columns", "grid-template-areas"],
  "grid-area": ["grid-row-start", "grid-column-start", "grid-row-end", "grid-column-end"], "grid-row": ["grid-row-start", "grid-row-end"], "grid-column": ["grid-column-start", "grid-column-end"],
  "place-items": ["align-items", "justify-items"], "place-content": ["align-content", "justify-content"], "place-self": ["align-self", "justify-self"],
  overflow: ["overflow-x", "overflow-y"], "overflow-inline": ["overflow-x"], "overflow-block": ["overflow-y"],
  transition: ["transition-property", "transition-duration", "transition-timing-function", "transition-delay", "transition-behavior"],
  animation: ["animation-name", "animation-duration", "animation-timing-function", "animation-delay", "animation-iteration-count", "animation-direction", "animation-fill-mode", "animation-play-state", "animation-timeline"],
  "list-style": ["list-style-type", "list-style-position", "list-style-image"], columns: ["column-width", "column-count"],
  "column-rule": ["column-rule-width", "column-rule-style", "column-rule-color"], "mask": ["mask-image", "mask-position", "mask-size", "mask-repeat", "mask-origin", "mask-clip", "mask-composite", "mask-mode"],
  "container": ["container-name", "container-type"], "contain-intrinsic-size": ["contain-intrinsic-width", "contain-intrinsic-height"], "text-emphasis": ["text-emphasis-style", "text-emphasis-color"],
  "-webkit-text-stroke": ["-webkit-text-stroke-width", "-webkit-text-stroke-color"], "white-space": ["white-space-collapse", "text-wrap-mode"], "text-wrap": ["text-wrap-mode", "text-wrap-style"],
};
/** The longhands a property sets: itself, or each a shorthand covers. */
export function longhands(property: string): string[] {
  const name = property.trim().toLowerCase();
  if (name.startsWith("--")) return [property.trim()];
  const plain = name.replace(/^-(webkit|moz|ms)-(?!text-stroke)/, "");
  return SHORTHANDS[plain] ?? [plain];
}

const px = (value: string): number => {
  const m = value.trim().match(/^(-?[\d.]+)(px|rem|em)?$/);
  if (!m) return NaN;
  return Number(m[1]) * (m[2] === "rem" || m[2] === "em" ? 16 : 1);
};
const ANY: Range = { lo: -Infinity, loOpen: false, hi: Infinity, hiOpen: false };
const meet = (a: Range, b: Range): Range => ({
  lo: Math.max(a.lo, b.lo), loOpen: a.lo === b.lo ? a.loOpen || b.loOpen : a.lo > b.lo ? a.loOpen : b.loOpen,
  hi: Math.min(a.hi, b.hi), hiOpen: a.hi === b.hi ? a.hiOpen || b.hiOpen : a.hi < b.hi ? a.hiOpen : b.hiOpen,
});
const empty = (r: Range) => r.lo > r.hi || (r.lo === r.hi && (r.loOpen || r.hiOpen));
const fresh = (): Query => ({ range: ANY, is: new Map(), isNot: new Map() });

/** One media query, as a width range and feature values; `not` is taken for a query of one feature. */
function parseQuery(text: string): Query {
  const query = fresh();
  let rest = text.trim().toLowerCase();
  const negated = /^not\b/.test(rest);
  rest = rest.replace(/^(not|only)\b\s*/, "").replace(/^(all|screen|print)\s*(and\s*)?/, "");
  const features = [...rest.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!.trim());
  for (const feature of features) {
    let range: Range | undefined;
    const colon = feature.match(/^(min|max)-width\s*:\s*(.+)$/);
    const compareTo = feature.match(/^width\s*(<=|>=|<|>)\s*(.+)$/);
    if (colon) range = colon[1] === "min" ? { ...ANY, lo: px(colon[2]!) } : { ...ANY, hi: px(colon[2]!) };
    else if (compareTo) {
      const v = px(compareTo[2]!);
      range = compareTo[1] === "<" ? { ...ANY, hi: v, hiOpen: true } : compareTo[1] === "<=" ? { ...ANY, hi: v } : compareTo[1] === ">" ? { ...ANY, lo: v, loOpen: true } : { ...ANY, lo: v };
    }
    if (range && features.length === 1 && negated) {
      range = range.lo !== -Infinity ? { ...ANY, hi: range.lo, hiOpen: !range.loOpen } : { ...ANY, lo: range.hi, loOpen: !range.hiOpen };
    }
    if (range) {
      query.range = meet(query.range, range);
      continue;
    }
    const [name, value = "*"] = feature.split(":").map((part) => part.trim());
    if (negated && features.length === 1) query.isNot.set(name!, new Set([value]));
    else if (!negated) query.is.set(name!, value);
  }
  return query;
}

/** A condition group's queries: a media list in disjunctive form; anything else (supports, starting style) always holds. */
function conditionOf(prelude: string): Query[] {
  const media = prelude.match(/^@media\s*(.+)$/i);
  return media ? splitTop(media[1]!, ",").map(parseQuery) : [fresh()];
}
const both = (a: Query, b: Query): Query | undefined => {
  const range = meet(a.range, b.range);
  if (empty(range)) return undefined;
  const is = new Map(a.is);
  for (const [name, value] of b.is) {
    if (is.has(name) && is.get(name) !== value) return undefined;
    is.set(name, value);
  }
  const isNot = new Map([...a.isNot].map(([name, values]) => [name, new Set(values)]));
  for (const [name, values] of b.isNot) isNot.set(name, new Set([...(isNot.get(name) ?? []), ...values]));
  for (const [name, values] of isNot) if (is.has(name) && (values.has(is.get(name)!) || values.has("*"))) return undefined;
  return { range, is, isNot };
};
const andAll = (lists: Query[][]): Query[] => lists.reduce<Query[]>((acc, list) => acc.flatMap((a) => list.flatMap((b) => both(a, b) ?? [])), [fresh()]);
/** Whether two conditions (each a list of queries, any of which may hold) can hold at once. */
export function canBothHold(a: readonly string[], b: readonly string[]): boolean {
  return andAll([...a, ...b].map(conditionOf)).length > 0;
}

/** The sheet as units, in order: each style rule, and each other at-rule, inside its conditional groups. */
export function parseSheet(text: string): Unit[] {
  const units: Unit[] = [];
  const walk = (body: string, context: string[]) => {
    let i = 0;
    const n = body.length;
    while (i < n) {
      while (i < n && /\s/.test(body[i]!)) i++;
      if (i >= n) break;
      if (body.startsWith("/*", i)) {
        const end = body.indexOf("*/", i + 2);
        i = end < 0 ? n : end + 2;
        continue;
      }
      let j = i;
      let quote = "";
      let paren = 0;
      for (; j < n; j++) {
        const c = body[j]!;
        if (quote) {
          if (c === "\\") j++;
          else if (c === quote) quote = "";
        } else if (c === '"' || c === "'") quote = c;
        else if (body.startsWith("/*", j)) j = body.indexOf("*/", j + 2) + 1;
        else if (c === "(") paren++;
        else if (c === ")") paren--;
        else if ((c === "{" || c === ";") && paren === 0) break;
      }
      const prelude = squash(body.slice(i, j));
      if (body[j] === ";" || j >= n) {
        if (prelude) units.push(unit("at", context, prelude, ""));
        i = j + 1;
        continue;
      }
      let depth = 0;
      let k = j;
      quote = "";
      for (; k < n; k++) {
        const c = body[k]!;
        if (quote) {
          if (c === "\\") k++;
          else if (c === quote) quote = "";
        } else if (c === '"' || c === "'") quote = c;
        else if (body.startsWith("/*", k)) k = body.indexOf("*/", k + 2) + 1;
        else if (c === "{") depth++;
        else if (c === "}" && --depth === 0) break;
      }
      const inner = body.slice(j + 1, k);
      if (/^@(media|supports|container|starting-style|layer|scope|document)\b/i.test(prelude) && inner.includes("{")) walk(inner, [...context, prelude]);
      else units.push(unit(prelude.startsWith("@") ? "at" : "rule", context, prelude, inner));
      i = k + 1;
    }
  };
  walk(text, []);
  return units;
}

function unit(kind: Unit["kind"], context: string[], prelude: string, body: string): Unit {
  const sets = new Set<string>();
  const from = new Map<string, string>();
  const declarations = splitTop(body.replace(/\/\*[\s\S]*?\*\//g, ""), ";");
  for (const declaration of declarations) {
    const colon = declaration.indexOf(":");
    if (colon < 0) continue;
    const important = /!\s*important\s*$/i.test(declaration) ? "!" : "";
    for (const longhand of longhands(declaration.slice(0, colon))) {
      sets.add(longhand + important);
      from.set(longhand + important, squash(declaration));
    }
  }
  const selectors = kind === "rule" ? splitTop(prelude, ",") : [];
  const family = kind === "at" && /^@font-face/i.test(prelude) ? (body.match(/font-family\s*:\s*([^;]+)/i)?.[1] ?? "").trim() + "|" + (body.match(/font-weight\s*:\s*([^;]+)/i)?.[1] ?? "").trim() + "|" + (body.match(/font-style\s*:\s*([^;]+)/i)?.[1] ?? "").trim() : "";
  return {
    kind,
    context,
    prelude,
    key: [...context, prelude].join(" ▸ ") + " {" + squash(body) + "}",
    selectors,
    specificities: selectors.map(specificity),
    sets,
    from,
    when: [],
    names: kind === "at" ? (/^@keyframes/i.test(prelude) ? prelude.toLowerCase() : family ? "@font-face " + family : "") : "",
  };
}

const sameSpecificity = (a: Unit, b: Unit) => a.specificities.some((x) => b.specificities.some((y) => compare(x, y) === 0));
/** Longhands both set, to different values: two rules that agree don't depend on their order. */
const sharedProperties = (a: Unit, b: Unit) => [...a.sets].filter((p) => b.sets.has(p) && a.from.get(p) !== b.from.get(p));

export interface Pair {
  first: string;
  second: string;
  properties: string[];
}
export interface Comparison {
  identical: boolean;
  rules: { before: number; after: number };
  lost: string[];
  added: string[];
  moved: number;
  /** Pairs whose order changed, of rules that set a property in common. */
  crossed: number;
  conflicts: Pair[];
}

/** The last compound of a selector, the element it styles: its tag, classes and pseudo-element. */
export interface Subject {
  tag?: string;
  classes: string[];
  pseudoElement?: string;
  /** The classes the compounds before it name, on its ancestors unless a sibling combinator joins them. */
  context?: string[];
  siblings?: boolean;
  /** The classes its parent has, when a child combinator joins them. */
  parent?: string[];
}

const withoutFunctions = (selector: string) => {
  let out = "";
  for (let i = 0; i < selector.length; ) {
    const open = /^:(?:not|is|where|has|nth-[a-z-]+)\(/.exec(selector.slice(i));
    if (!open) {
      out += selector[i++];
      continue;
    }
    let depth = 0;
    let j = i + open[0].length - 1;
    for (; j < selector.length; j++) if (selector[j] === "(") depth++;
    else if (selector[j] === ")" && --depth === 0) break;
    i = j + 1;
  }
  return out;
};

const STATES = /:(?:hover|focus|focus-visible|focus-within|active|visited|target|popover-open|open|checked|placeholder-shown|user-invalid|user-valid|invalid|valid)(?![\w-])/g;

/** A selector without its states (hover, focus, open …) or pseudo-element: every element it can style, at any moment. */
export function withoutStates(selector: string): string {
  const bare = selector
    .replace(/::?(?:before|after|marker|placeholder|backdrop|selection|first-line|first-letter|-webkit-[\w-]+|-moz-[\w-]+)(?![\w-])/g, "")
    .replace(STATES, "")
    .replace(/:(?:is|where|not)\([\s,]*\)/g, "")
    .trim();
  return bare === "" ? "*" : /[>+~]$/.test(bare) ? bare + " *" : bare;
}

/** The subjects a selector could have: one for each choice an :is() or :where() in its last compound gives. */
export function subjectsOf(selector: string): Subject[] {
  const last = selector.trim().split(/\s*[\s>+~]\s*(?![^(]*\))/).at(-1) ?? "";
  const group = /:(?:is|where)\(([^()]*)\)/.exec(last);
  if (!group || !group[1]!.includes(",")) return [subjectOf(selector)];
  return group[1]!.split(",").flatMap((choice) => subjectsOf(selector.slice(0, selector.length - last.length) + last.replace(group[0], choice.trim())));
}

export function subjectOf(selector: string): Subject {
  const bare = withoutFunctions(selector.replace(/(^|[\s>+~])(?=:)/g, "$1*")).replace(/\[[^\]]*\]/g, "[]");
  const last = bare.trim().split(/\s*[\s>+~]\s*/).at(-1) ?? "";
  const tag = /^([a-z][\w-]*|\*)/i.exec(last)?.[1];
  const classes = [...last.matchAll(/\.((?:\\.|[\w-])+)/g)].map((match) => match[1]!.replace(/\\/g, ""));
  const pseudo = /::([\w-]+)|:(before|after|first-line|first-letter)\b/.exec(last);
  const pseudoElement = pseudo?.[1] ?? pseudo?.[2];
  const before = bare.trim().split(/\s*[\s>+~]\s*/).slice(0, -1);
  const context = before.flatMap((compound) => [...compound.matchAll(/\.((?:\\.|[\w-])+)/g)].map((match) => match[1]!.replace(/\\/g, "")));
  const siblings = /[+~]/.test(bare);
  const marked = selector.replace(/:[\w-]+\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, "_").replace(/\[[^\]]*\]/g, "");
  const child = /([^\s>+~]*)\s*>\s*[^\s>+~]*$/.exec(marked.trim());
  const parent = child ? [...child[1]!.matchAll(/\.((?:\\.|[\w-])+)/g)].map((match) => match[1]!.replace(/\\/g, "")) : [];
  return { tag: tag === "*" ? undefined : tag?.toLowerCase(), classes, pseudoElement, ...(context.length ? { context } : {}), ...(siblings ? { siblings } : {}), ...(parent.length ? { parent } : {}) };
}

/**
 * What is known of the pages the sheet styles: the class sets seen on one element, and the elements each selector (as
 * `withoutStates` gives it) matched in sample pages, by an id per element.
 */
export interface Evidence {
  together?: readonly ReadonlySet<string>[];
  matched?: ReadonlyMap<string, ReadonlySet<string>>;
  /** Each sample element's tag and classes, by the same id. */
  elements?: ReadonlyMap<string, { tag: string; classes: ReadonlySet<string>; parent?: string }>;
}

const subjectsMeet = (x: Subject, y: Subject, together?: readonly ReadonlySet<string>[]) => {
  if (x.pseudoElement !== y.pseudoElement) return false;
  if (x.tag && y.tag && x.tag !== y.tag) return false;
  if (x.classes.every((each) => y.classes.includes(each)) || y.classes.every((each) => x.classes.includes(each))) return true;
  if (!together) return true;
  const all = [...new Set([...x.classes, ...y.classes])];
  return together.some((seen) => all.every((each) => seen.has(each)));
};

/**
 * Whether two selectors could style one element. Both seen in the sample pages: only if an element there matched
 * both. Otherwise by their subjects: the same pseudo-element, no two different tags, and either one's classes holding
 * the other's, or an element seen with all of both. With no evidence, any two could.
 */
export function couldBeOneElement(a: string, b: string, evidence: Evidence | readonly ReadonlySet<string>[] = {}): boolean {
  const { together, matched, elements } = Array.isArray(evidence) ? { together: evidence as readonly ReadonlySet<string>[], matched: undefined, elements: undefined } : (evidence as Evidence);
  const xs = subjectsOf(a);
  const ys = subjectsOf(b);
  if (!xs.some((x) => ys.some((y) => x.pseudoElement === y.pseudoElement))) return false;
  const ma = matched?.get(withoutStates(a));
  const mb = matched?.get(withoutStates(b));
  if (ma?.size && mb?.size) {
    for (const element of ma) if (mb.has(element)) return true;
    return false;
  }
  // One seen: could an element it matched be the other's subject?
  const seen = ma?.size ? { ids: ma, subjects: ys } : mb?.size ? { ids: mb, subjects: xs } : undefined;
  if (seen && elements) {
    const above = (id: string) => {
      const names = new Set<string>();
      for (let at = elements.get(id)?.parent; at; at = elements.get(at)?.parent) for (const name of elements.get(at)?.classes ?? []) names.add(name);
      return names;
    };
    for (const id of seen.ids) {
      const element = elements.get(id);
      if (!element) return true;
      for (const each of seen.subjects) {
        if ((each.tag && each.tag !== element.tag) || !each.classes.every((name) => element.classes.has(name))) continue;
        if (each.siblings) return true;
        const up = elements.get(element.parent ?? "");
        if (each.parent && !(up && each.parent.every((name) => up.classes.has(name)))) continue;
        if (!each.context?.length) return true;
        const ancestors = above(id);
        if (each.context.every((name) => ancestors.has(name))) return true;
      }
    }
    return false;
  }
  return xs.some((x) => ys.some((y) => subjectsMeet(x, y, together)));
}

/**
 * Compares two sheets: each rule matched to its twin by its text, then every pair that changed order. Given the class
 * sets seen on one element, a pair whose selectors can't style one element isn't a conflict.
 */
export function compareSheets(before: string, after: string, options: Evidence = {}): Comparison {
  const old = parseSheet(before);
  const now = parseSheet(after);
  const places = new Map<string, number[]>();
  now.forEach((each, index) => places.set(each.key, [...(places.get(each.key) ?? []), index]));
  const lost: string[] = [];
  const at: number[] = [];
  for (const each of old) {
    const list = places.get(each.key);
    if (list?.length) at.push(list.shift()!);
    else {
      lost.push(each.key);
      at.push(-1);
    }
  }
  const added = [...places.values()].flat().sort((a, b) => a - b).map((index) => now[index]!.key);
  let moved = 0;
  let crossed = 0;
  const conflicts: Pair[] = [];
  for (let i = 0; i < old.length; i++) {
    if (at[i]! < 0) continue;
    if (at[i] !== i) moved++;
    for (let j = i + 1; j < old.length; j++) {
      if (at[j]! < 0 || at[j]! > at[i]!) continue;
      const a = old[i]!;
      const b = old[j]!;
      if (a.names && a.names === b.names) {
        conflicts.push({ first: a.key, second: b.key, properties: [a.names] });
        continue;
      }
      const properties = sharedProperties(a, b);
      if (properties.length === 0) continue;
      crossed++;
      if (a.kind === "rule" && b.kind === "rule" && sameSpecificity(a, b) && canBothHold(a.context, b.context) && a.selectors.some((one) => b.selectors.some((other) => couldBeOneElement(one, other, options))))
        conflicts.push({ first: a.key, second: b.key, properties });
    }
  }
  return { identical: before === after, rules: { before: old.length, after: now.length }, lost, added, moved, crossed, conflicts };
}

async function readSheet(source: string): Promise<string> {
  if (!/^https?:/.test(source)) return readFileSync(source, "utf8");
  const html = await (await fetch(source)).text();
  return [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]!).sort((a, b) => b.length - a.length)[0] ?? "";
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const evidenceAt = args.indexOf("--evidence");
  const read = evidenceAt >= 0 ? (JSON.parse(readFileSync(args[evidenceAt + 1]!, "utf8")) as { together?: string[][]; matched?: Record<string, string[]>; elements?: Record<string, [string, string[], string?]> }) : {};
  const evidence: Evidence = {
    together: read.together?.map((each) => new Set(each)),
    matched: read.matched && new Map(Object.entries(read.matched).map(([key, ids]) => [key, new Set(ids)])),
    elements: read.elements && new Map(Object.entries(read.elements).map(([id, [tag, classes, parent]]) => [id, { tag, classes: new Set(classes), parent }])),
  };
  const allowedAt = args.indexOf("--allowed");
  const allowed: { first: string; second: string; reason: string }[] = allowedAt >= 0 ? JSON.parse(readFileSync(args[allowedAt + 1]!, "utf8")) : [];
  const values = new Set([allowedAt, evidenceAt].filter((at) => at >= 0).map((at) => at + 1));
  const [beforeSource, afterSource] = args.filter((arg, index) => !arg.startsWith("--") && !values.has(index));
  const [before, after] = await Promise.all([readSheet(beforeSource!), readSheet(afterSource!)]);
  const hash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);
  const started = performance.now();
  const result = compareSheets(before, after, evidence);
  const open = result.conflicts.filter((pair) => !allowed.some((each) => each.first === pair.first && each.second === pair.second));
  const short = (key: string) => (key.length > 150 ? key.slice(0, 147) + "…" : key);
  console.log(`before ${hash(before)} (${before.length} characters), after ${hash(after)} (${after.length}): ${result.identical ? "byte for byte the same" : "they differ"}.`);
  console.log(`rules ${result.rules.before} and ${result.rules.after}; lost ${result.lost.length}, added ${result.added.length}; moved ${result.moved}; pairs that changed order and share a property ${result.crossed}; of those, could conflict ${result.conflicts.length}, allowed ${result.conflicts.length - open.length}. ${Math.round(performance.now() - started)} ms.`);
  for (const key of result.lost) console.log("lost: " + short(key));
  for (const key of result.added) console.log("added: " + short(key));
  for (const pair of open) console.log(`could conflict (${pair.properties.join(", ")}):\n  was first: ${short(pair.first)}\n  now first: ${short(pair.second)}`);
  if (result.lost.length || result.added.length || open.length) process.exit(1);
}
