import type { Block } from "../schema/blocks";
import { walkBlocks } from "../schema/blocks";
import type { ComponentDef } from "../schema/component";
import { widthPx, type CmsConfig } from "../schema/config";
import type { Issue } from "../content/validate";
import { HIDDEN_PROPERTY } from "./sections";

/** A style value is a design token, by name, or a raw CSS value. Tokens are never stored resolved. */
export type StyleValue = { token: string } | { raw: string };
/** CSS property (kebab-case) to value. */
export type StyleMap = Record<string, StyleValue>;
/**
 * A block's styles by condition. The condition is "" for the base, a breakpoint name ("md"),
 * a state (":hover", ":focus-visible"), or both ("md:hover").
 */
export type BlockStyles = Record<string, StyleMap>;

/** In cascade order: a later state's rule wins over an earlier one's when both match. */
export const STYLE_STATES = ["hover", "focus", "focus-visible", "active"] as const;
/**
 * Not a pseudo-class but the visitor's color scheme: values that apply when it is dark, over the block's own.
 * It comes after the states, so a dark value wins over a light hover.
 */
export const DARK_STATE = "dark";
const CONDITION_STATES: readonly string[] = [...STYLE_STATES, DARK_STATE];
const BREAKPOINT_GROUP = "breakpoint.";

type Config = Pick<CmsConfig, "tokens"> & Partial<Pick<CmsConfig, "darkTokens" | "tokensAt" | "editor" | "components" | "richText" | "styleOutput">>;

/** The custom property a highlight theme is drawn with. The host's config says which token each theme is (RT-5). */
export const highlightThemeVar = (theme: string) => `--highlight-theme-${theme.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

/** The CSS custom property for a token: "color.brand" becomes "--color-brand". */
export const tokenVar = (name: string) => `--${name.replace(/\./g, "-")}`;

/** What a component receives for a token-valued prop: a reference to the token's custom property. */
export const tokenCss = (ref: { token: string }) => `var(${tokenVar(ref.token)})`;

/** Breakpoint names and their min-widths, narrowest first. They come from the "breakpoint" token group. */
export function breakpointsOf(config: Config): { name: string; minWidth: string }[] {
  return Object.entries(config.tokens)
    .filter(([name]) => name.startsWith(BREAKPOINT_GROUP))
    .map(([name, value]) => ({ name: name.slice(BREAKPOINT_GROUP.length), minWidth: String(value) }))
    .sort((a, b) => widthPx(a.minWidth) - widthPx(b.minWidth));
}

/**
 * A stylesheet's breakpoint queries, written `@media (--breakpoint-md)` or `@media not (--breakpoint-lg)`, with the widths
 * the breakpoint tokens give them: media queries can't read custom properties.
 */
export function withBreakpoints(css: string, config: Pick<CmsConfig, "tokens">): string {
  const widths = new Map(breakpointsOf(config).map((breakpoint) => [breakpoint.name, breakpoint.minWidth]));
  return css.replace(/\(\s*--breakpoint-([\w-]+)\s*\)/g, (_, name: string) => {
    const width = widths.get(name);
    if (!width) throw new Error(`A stylesheet names breakpoint "${name}", which isn't one of the tokens.`);
    return `(min-width:${width})`;
  });
}

export function parseCondition(condition: string): { breakpoint: string; state: string } {
  const [breakpoint = "", state = ""] = condition.split(":");
  return { breakpoint, state };
}

/** The class a block's compiled styles are attached to. It depends only on the block id, so server and client agree. */
export const blockClass = (blockId: string) => `c-${blockId}`;

export const hasStyles = (block: Pick<Block, "styles">) => Object.values(block.styles ?? {}).some((map) => Object.keys(map).length > 0);

/** Whether a block is hidden for the range of a breakpoint ("" for the base). */
export const isHiddenAt = (block: Pick<Block, "styles">, breakpoint: string) => HIDDEN_PROPERTY in (block.styles?.[breakpoint] ?? {});

const cssValue = (value: StyleValue) => ("token" in value ? `var(${tokenVar(value.token)})` : value.raw);

// Declarations are sorted by length, then name. JSONB returns keys in that order anyway, so sorting here makes
// the output the same before and after a save. It also puts a shorthand before its longhands.
// What the server would refuse is never written, so a draft can't break the preview's stylesheet (SMALL-19).
const declarations = (map: StyleMap) =>
  Object.entries(map)
    .filter(([property, value]) => property !== HIDDEN_PROPERTY && styleProblem(property, "raw" in value ? value.raw : undefined) === undefined)
    .sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1))
    .map(([property, value]) => `${property}:${cssValue(value)}`)
    .join(";");

/** The host's color-scheme attribute, if it declared one that is safe to write into a selector. */
export const schemeAttribute = (config: Partial<Pick<CmsConfig, "editor">>): string | undefined => {
  const attribute = config.editor?.colorScheme?.attribute;
  return attribute && /^[a-z][a-z0-9-]*$/i.test(attribute) ? attribute : undefined;
};

/**
 * The rules that define every token as a custom property. Breakpoints are left out: media queries can't read variables.
 * Tokens with a dark value switch under `prefers-color-scheme`, and under the host's color-scheme attribute
 * when it declares one (which then wins over the system setting, in either direction).
 */
export function tokensCss(config: Config): string {
  const declare = (values: Readonly<Record<string, string | number>>) =>
    Object.entries(values)
      .filter(([name]) => !name.startsWith(BREAKPOINT_GROUP))
      .map(([name, value]) => `${tokenVar(name)}:${value}`)
      .join(";");
  // Highlight themes are names for tokens (RT-5): each is a custom property that points at its token's.
  const themes = Object.entries(config.richText?.highlightThemes ?? {})
    .filter(([, token]) => token in config.tokens)
    .map(([theme, token]) => `${highlightThemeVar(theme)}:var(${tokenVar(token)})`)
    .join(";");
  const light = [declare(config.tokens), themes].filter(Boolean).join(";");
  if (!light) return "";
  // Values that change at a breakpoint, narrowest first, after everything else.
  const responsive = breakpointsOf(config)
    .map(({ name, minWidth }) => [minWidth, declare(config.tokensAt?.[name] ?? {})] as const)
    .filter(([, values]) => values)
    .map(([minWidth, values]) => `@media (min-width:${minWidth}){:root{${values}}}`)
    .join("");
  const dark = declare(config.darkTokens ?? {});
  if (!dark) return `:root{${light}}${responsive}`;
  const lightAgain = declare(Object.fromEntries(Object.keys(config.darkTokens ?? {}).map((name) => [name, config.tokens[name]!])));
  const attribute = schemeAttribute(config);
  const byAttribute = attribute ? `[${attribute}="light"]{${lightAgain}}[${attribute}="dark"]{${dark}}` : "";
  return `:root{${light}}@media (prefers-color-scheme:dark){:root{${dark}}}${byAttribute}${responsive}`;
}

type Target = { selector: string; styles: BlockStyles };

const isUnset = (value: StyleValue | undefined) => value !== undefined && "raw" in value && value.raw.trim().toLowerCase() === "unset";

/**
 * A stored `unset` from a breakpoint up ends a narrower stored value there, so the component's own value applies from
 * that width, as on a site whose widths run from wide to narrow (STORED-1): the narrower value is written for its range
 * only, and the `unset` isn't written. An `unset` with nothing narrower to end is left as it is. States aren't touched.
 */
function endedByUnset(styles: BlockStyles, breakpoints: readonly { name: string; minWidth: string }[]) {
  const until: { condition: string; property: string; value: StyleValue; below: string }[] = [];
  const rank = (condition: string) => (condition === "" ? -1 : breakpoints.findIndex((each) => each.name === condition));
  const plain = Object.keys(styles).filter((condition) => !parseCondition(condition).state && (condition === "" || rank(condition) >= 0)).sort((a, b) => rank(a) - rank(b));
  const out: BlockStyles = Object.fromEntries(Object.entries(styles).map(([condition, map]) => [condition, { ...map }]));
  for (const [index, condition] of plain.entries()) {
    for (const [property, value] of Object.entries(styles[condition]!)) {
      if (!isUnset(value)) continue;
      const ended = plain.slice(0, index).filter((narrower) => property in out[narrower]! && !isUnset(out[narrower]![property]));
      if (ended.length === 0) continue;
      const below = breakpoints[rank(condition)]!.minWidth;
      for (const narrower of ended) {
        until.push({ condition: narrower, property, value: out[narrower]![property]!, below });
        delete out[narrower]![property];
      }
      delete out[condition]![property];
    }
  }
  return { styles: out, until };
}

/**
 * Static CSS for a list of style targets: base rules, then states, then breakpoints from narrow to wide.
 * Last come the rules that hide a target for one breakpoint's range only (from its threshold up to the next one's).
 */
function compileTargets(config: Config, targets: readonly Target[]): string {
  const breakpoints = breakpointsOf(config);
  const order = (condition: string) => {
    const { breakpoint, state } = parseCondition(condition);
    return (breakpoints.findIndex((candidate) => candidate.name === breakpoint) + 1) * 10 + (state ? CONDITION_STATES.indexOf(state) + 1 : 0);
  };
  const attribute = schemeAttribute(config);
  const rules: string[] = [];
  const queued: { rank: number; media: string[]; rule: string }[] = [];
  const hidden: string[] = [];
  for (const target of targets) {
    const { selector } = target;
    const { styles, until } = endedByUnset(target.styles, breakpoints);
    for (const { condition, property, value, below } of until) {
      const { breakpoint } = parseCondition(condition);
      const at = breakpoints.findIndex((candidate) => candidate.name === breakpoint);
      const media = [...(at >= 0 ? [`(min-width:${breakpoints[at]!.minWidth})`] : []), `(width<${below})`];
      const body = declarations({ [property]: value });
      if (body) queued.push({ rank: order(condition), media, rule: `${selector}{${body}}` });
    }
    for (const [condition, map] of Object.entries(styles)) {
      const { breakpoint, state } = parseCondition(condition);
      const at = breakpoints.findIndex((candidate) => candidate.name === breakpoint);
      if (HIDDEN_PROPERTY in map && !state) {
        // A range, not a threshold: hiding on tablets must not hide on desktops too.
        const range = [at >= 0 ? `(min-width:${breakpoints[at]!.minWidth})` : "", breakpoints[at + 1] ? `(width<${breakpoints[at + 1]!.minWidth})` : ""].filter(Boolean).join(" and ");
        const rule = `${selector}{display:none!important}`;
        hidden.push(range ? `@media ${range}{${rule}}` : rule);
      }
      const body = declarations(map);
      if (!body) continue;
      const rank = order(condition);
      const width = breakpoints[at] ? [`(min-width:${breakpoints[at]!.minWidth})`] : [];
      if (state === DARK_STATE) {
        // As the tokens switch: on the system's setting, unless the host's attribute says otherwise, and on the attribute.
        const system = attribute ? `:root:not([${attribute}="light"]) ${selector}{${body}}` : `${selector}{${body}}`;
        queued.push({ rank, media: [...width, "(prefers-color-scheme:dark)"], rule: system });
        if (attribute) queued.push({ rank, media: width, rule: `[${attribute}="dark"] ${selector}{${body}}` });
      } else queued.push({ rank, media: width, rule: `${selector}${state ? `:${state}` : ""}{${body}}` });
    }
  }
  // A stable sort keeps targets in document order within each condition.
  for (const { media, rule } of queued.sort((a, b) => a.rank - b.rank)) {
    rules.push(media.length > 0 ? `@media ${media.join(" and ")}{${rule}}` : rule);
  }
  return rules.join("") + hidden.join("");
}

/** The class that carries a component's style variant. */
export const variantClass = (component: string, variant: string) => `v-${component.replace(/[^\w-]/g, "_")}-${variant}`;

/** The variant a block is drawn with: the one it names when its component declares it, or else the component's first. */
export function variantOf(def: Pick<ComponentDef, "variants"> | undefined, block: Pick<Block, "variant">): string | undefined {
  const names = Object.keys(def?.variants ?? {});
  return block.variant !== undefined && names.includes(block.variant) ? block.variant : names[0];
}

/** The classes a renderer gives a block's root element: its variant's, then its own once it has styles. */
export function blockClasses(config: Partial<Pick<CmsConfig, "components">>, block: Pick<Block, "type" | "variant" | "styles">, key: string): string | undefined {
  const variant = variantOf(config.components?.get(block.type), block);
  const classes = [variant ? variantClass(block.type, variant) : "", hasStyles(block) ? blockClass(key) : ""].filter(Boolean);
  return classes.length > 0 ? classes.join(" ") : undefined;
}

/**
 * Static CSS for the styles of every block in a tree. The variants the tree uses come first, each once, so a block's
 * own styles win over its variant's at every width and in every state.
 */
export function blocksCss(config: Config, blocks: readonly Block[]): string {
  const variants = new Map<string, Target>();
  const own: Target[] = [];
  for (const block of walkBlocks(blocks)) {
    const def = config.components?.get(block.type);
    const variant = variantOf(def, block);
    const selector = variant ? `.${variantClass(block.type, variant)}` : "";
    if (variant && !variants.has(selector)) variants.set(selector, { selector, styles: def!.variants![variant]!.styles });
    const styles = config.styleOutput ? config.styleOutput(block) : block.styles;
    if (styles) own.push({ selector: `.${blockClass(block.id)}`, styles });
  }
  return compileTargets(config, [...variants.values()]) + compileTargets(config, own);
}

/**
 * One block's rules, as `blocksCss` writes them: its variant's, when it has one, and its own, as stored or, with
 * `emitted`, as the site's `styleOutput` rewrites them (CSS-1).
 */
export function blockStylesCss(config: Config, block: Block, options: { emitted?: boolean } = {}): { variant?: { name: string; css: string }; own: string } {
  const def = config.components?.get(block.type);
  const variant = variantOf(def, block);
  const styles = options.emitted && config.styleOutput ? config.styleOutput(block) : block.styles;
  const own = styles ? compileTargets(config, [{ selector: `.${blockClass(block.id)}`, styles }]) : "";
  const variantStyles = variant ? def?.variants?.[variant]?.styles : undefined;
  return { ...(variant && variantStyles ? { variant: { name: variant, css: compileTargets(config, [{ selector: `.${variantClass(block.type, variant)}`, styles: variantStyles }]) } } : {}), own };
}

/** Compiled CSS laid out to be read: a rule's declarations one to a line, nested rules indented, a blank line between rules. */
export function formatCss(css: string): string {
  let out = "";
  let depth = 0;
  let line = "";
  const indent = () => "  ".repeat(depth);
  const declaration = (text: string) => text.trim().replace(/^(-?[\w-]+):\s*/, "$1: ");
  for (const character of css) {
    if (character === "{") {
      out += `${indent()}${line.trim()} {\n`;
      line = "";
      depth++;
    } else if (character === ";") {
      out += `${indent()}${declaration(line)};\n`;
      line = "";
    } else if (character === "}") {
      if (line.trim()) out += `${indent()}${declaration(line)};\n`;
      line = "";
      depth = Math.max(0, depth - 1);
      out += `${indent()}}\n${depth === 0 ? "\n" : ""}`;
    } else line += character;
  }
  return out.trim();
}

/** Everything a page needs: token variables, then its blocks' rules. */
export const pageCss = (config: Config, blocks: readonly Block[]) => tokensCss(config) + blocksCss(config, blocks);

const PROPERTY = /^-?[a-z][a-z-]*$/;
const CUSTOM_PROPERTY = /^--[a-z][a-z0-9-]*$/i;
const UNSAFE = /[;{}<>]/;

/** Why a style property, or a raw value for it, would be refused by a save, in the words shown where it is typed (SMALL-19). */
export function styleProblem(property: string, raw?: string): string | undefined {
  if (!PROPERTY.test(property) && !CUSTOM_PROPERTY.test(property)) return "A property name can only have letters, numbers and dashes.";
  if (raw === undefined) return undefined;
  if (typeof raw !== "string" || raw === "") return "Enter a value.";
  if (UNSAFE.test(raw)) return "A value can't contain ; { } < or >.";
  return undefined;
}

/** Checks one block's styles: known breakpoints and states, plausible properties, known tokens, and raw values that can't break out of a declaration. */
export function validateStyles(config: Config, styles: unknown, path: string): Issue[] {
  if (styles === undefined) return [];
  if (typeof styles !== "object" || styles === null || Array.isArray(styles)) return [{ path, message: "must be a styles object" }];
  const issues: Issue[] = [];
  const breakpoints = new Set(breakpointsOf(config).map((breakpoint) => breakpoint.name));
  const checkTokens = Object.keys(config.tokens).length > 0;
  for (const [condition, map] of Object.entries(styles as BlockStyles)) {
    const at = `${path}/${condition || "base"}`;
    const { breakpoint, state } = parseCondition(condition);
    if (breakpoint && !breakpoints.has(breakpoint)) issues.push({ path: at, message: `uses unknown breakpoint "${breakpoint}"` });
    if (state && !CONDITION_STATES.includes(state)) issues.push({ path: at, message: `uses unknown state "${state}"` });
    for (const [property, value] of Object.entries(map ?? {})) {
      const where = `${at}/${property}`;
      if (!PROPERTY.test(property) && !CUSTOM_PROPERTY.test(property)) issues.push({ path: where, message: "is not a CSS property name" });
      else if (property === HIDDEN_PROPERTY && state) issues.push({ path: where, message: "can't depend on a state" });
      else if (typeof value !== "object" || value === null) issues.push({ path: where, message: "must be a token or a raw value" });
      else if ("token" in value) {
        if (checkTokens && !(value.token in config.tokens)) issues.push({ path: where, message: `uses unknown token "${value.token}"` });
      } else if (typeof value.raw !== "string" || value.raw === "" || UNSAFE.test(value.raw)) issues.push({ path: where, message: "is not a valid raw value" });
    }
  }
  return issues;
}
