import type { Block } from "../content/blocks";
import { walkBlocks } from "../content/blocks";
import type { CmsConfig } from "../schema/config";
import type { Issue } from "../schema/validate";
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
const BREAKPOINT_GROUP = "breakpoint.";

type Config = Pick<CmsConfig, "tokens"> & Partial<Pick<CmsConfig, "darkTokens" | "editor">>;

/** The CSS custom property for a token: "color.brand" becomes "--color-brand". */
export const tokenVar = (name: string) => `--${name.replace(/\./g, "-")}`;

/** What a component receives for a token-valued prop: a reference to the token's custom property. */
export const tokenCss = (ref: { token: string }) => `var(${tokenVar(ref.token)})`;

/** Breakpoint names and their min-widths, narrowest first. They come from the "breakpoint" token group. */
export function breakpointsOf(config: Config): { name: string; minWidth: string }[] {
  return Object.entries(config.tokens)
    .filter(([name]) => name.startsWith(BREAKPOINT_GROUP))
    .map(([name, value]) => ({ name: name.slice(BREAKPOINT_GROUP.length), minWidth: String(value) }))
    .sort((a, b) => Number.parseFloat(a.minWidth) - Number.parseFloat(b.minWidth));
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
const declarations = (map: StyleMap) =>
  Object.entries(map)
    .filter(([property]) => property !== HIDDEN_PROPERTY)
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
  const light = declare(config.tokens);
  if (!light) return "";
  const dark = declare(config.darkTokens ?? {});
  if (!dark) return `:root{${light}}`;
  const lightAgain = declare(Object.fromEntries(Object.keys(config.darkTokens ?? {}).map((name) => [name, config.tokens[name]!])));
  const attribute = schemeAttribute(config);
  const byAttribute = attribute ? `[${attribute}="light"]{${lightAgain}}[${attribute}="dark"]{${dark}}` : "";
  return `:root{${light}}@media (prefers-color-scheme:dark){:root{${dark}}}${byAttribute}`;
}

/**
 * Static CSS for the styles of every block in a tree: base rules, then states, then breakpoints from narrow to wide.
 * Last come the rules that hide a block for one breakpoint's range only (from its threshold up to the next one's).
 */
export function blocksCss(config: Config, blocks: readonly Block[]): string {
  const breakpoints = breakpointsOf(config);
  const order = (condition: string) => {
    const { breakpoint, state } = parseCondition(condition);
    return (breakpoints.findIndex((candidate) => candidate.name === breakpoint) + 1) * 10 + (state ? (STYLE_STATES as readonly string[]).indexOf(state) + 1 : 0);
  };
  const rules: string[] = [];
  const queued: { rank: number; minWidth?: string; rule: string }[] = [];
  const hidden: string[] = [];
  for (const block of walkBlocks(blocks)) {
    for (const [condition, map] of Object.entries(block.styles ?? {})) {
      const { breakpoint, state } = parseCondition(condition);
      const at = breakpoints.findIndex((candidate) => candidate.name === breakpoint);
      if (HIDDEN_PROPERTY in map && !state) {
        // A range, not a threshold: hiding on tablets must not hide on desktops too.
        const range = [at >= 0 ? `(min-width:${breakpoints[at]!.minWidth})` : "", breakpoints[at + 1] ? `(width<${breakpoints[at + 1]!.minWidth})` : ""].filter(Boolean).join(" and ");
        const rule = `.${blockClass(block.id)}{display:none!important}`;
        hidden.push(range ? `@media ${range}{${rule}}` : rule);
      }
      const body = declarations(map);
      if (!body) continue;
      const rule = `.${blockClass(block.id)}${state ? `:${state}` : ""}{${body}}`;
      queued.push({ rank: order(condition), minWidth: breakpoints[at]?.minWidth, rule });
    }
  }
  // A stable sort keeps blocks in document order within each condition.
  for (const { minWidth, rule } of queued.sort((a, b) => a.rank - b.rank)) {
    rules.push(minWidth ? `@media (min-width:${minWidth}){${rule}}` : rule);
  }
  return rules.join("") + hidden.join("");
}

/** Everything a page needs: token variables, then its blocks' rules. */
export const pageCss = (config: Config, blocks: readonly Block[]) => tokensCss(config) + blocksCss(config, blocks);

const PROPERTY = /^-?[a-z][a-z-]*$/;
const UNSAFE = /[;{}<>]/;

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
    if (state && !(STYLE_STATES as readonly string[]).includes(state)) issues.push({ path: at, message: `uses unknown state "${state}"` });
    for (const [property, value] of Object.entries(map ?? {})) {
      const where = `${at}/${property}`;
      if (!PROPERTY.test(property) && !/^--[a-z][a-z0-9-]*$/i.test(property)) issues.push({ path: where, message: "is not a CSS property name" });
      else if (property === HIDDEN_PROPERTY && state) issues.push({ path: where, message: "can't depend on a state" });
      else if (typeof value !== "object" || value === null) issues.push({ path: where, message: "must be a token or a raw value" });
      else if ("token" in value) {
        if (checkTokens && !(value.token in config.tokens)) issues.push({ path: where, message: `uses unknown token "${value.token}"` });
      } else if (typeof value.raw !== "string" || value.raw === "" || UNSAFE.test(value.raw)) issues.push({ path: where, message: "is not a valid raw value" });
    }
  }
  return issues;
}
