import type { Block } from "../content/blocks";
import { walkBlocks } from "../content/blocks";
import type { Issue } from "../schema/validate";
import type { StyleValue } from "./styles";

/** The groups the style editor sorts properties into. "custom" is everything without a control of its own. */
export const STYLE_SECTIONS = ["layout", "size", "spacing", "position", "typography", "background", "border", "effects", "visibility", "custom"] as const;
export type StyleSection = (typeof STYLE_SECTIONS)[number];

/** A block is hidden for one breakpoint's range by this property, which compiles to a bounded media query. */
export const HIDDEN_PROPERTY = "-cms-hidden";

const sides = (prefix: string, suffix = "") => ["top", "right", "bottom", "left"].map((side) => `${prefix}-${side}${suffix}`);
const corners = ["top-left", "top-right", "bottom-right", "bottom-left"].map((corner) => `border-${corner}-radius`);

/** The properties each section has a dedicated control for. A property is in one section only. */
export const SECTION_PROPERTIES: Readonly<Record<Exclude<StyleSection, "custom">, readonly string[]>> = {
  layout: ["display", "flex-direction", "flex-wrap", "justify-content", "align-items", "gap", "grid-template-columns", "grid-template-rows"],
  size: ["width", "height", "min-width", "max-width", "min-height", "max-height", "aspect-ratio"],
  spacing: ["margin", ...sides("margin"), "padding", ...sides("padding")],
  position: ["position", "top", "right", "bottom", "left", "z-index"],
  typography: ["font-family", "font-size", "font-weight", "line-height", "letter-spacing", "color", "text-align", "text-decoration-line", "text-transform"],
  background: ["background-color", "background-image", "background-size", "background-position", "background-repeat"],
  border: ["border-style", "border-width", "border-color", ...sides("border", "-style"), ...sides("border", "-width"), ...sides("border", "-color"), "border-radius", ...corners],
  effects: ["opacity", "box-shadow", "text-shadow", "filter"],
  visibility: [HIDDEN_PROPERTY],
};

const bySection = new Map(Object.entries(SECTION_PROPERTIES).flatMap(([section, properties]) => properties.map((property) => [property, section as StyleSection] as const)));

/** The section whose control edits a property. Anything else is custom CSS. */
export const sectionOf = (property: string): StyleSection => bySection.get(property) ?? "custom";

/** What may be styled, for one user on one component of one page type. */
export interface StyleRules {
  /** False allows design tokens only: no raw values. */
  raw?: boolean;
  /** The sections that may be used. Leave out for all of them. */
  sections?: readonly StyleSection[];
}

export interface ResolvedStyleRules {
  raw: boolean;
  sections: ReadonlySet<StyleSection>;
}

/** Combines a component's own sections with the host's rule for the context. The narrower one wins on both counts. */
export function resolveStyleRules(componentSections: readonly StyleSection[] | undefined, rules: StyleRules | undefined): ResolvedStyleRules {
  const from = (list: readonly StyleSection[] | undefined) => new Set(list ?? STYLE_SECTIONS);
  const component = from(componentSections);
  return { raw: rules?.raw !== false, sections: new Set([...from(rules?.sections)].filter((section) => component.has(section))) };
}

const styleEntries = (blocks: readonly Block[]) => {
  const entries = new Map<string, { block: Block; condition: string; property: string; value: StyleValue }>();
  for (const block of walkBlocks(blocks)) {
    for (const [condition, map] of Object.entries(block.styles ?? {})) {
      for (const [property, value] of Object.entries(map)) entries.set(`${block.id}|${condition}|${property}|${JSON.stringify(value)}`, { block, condition, property, value });
    }
  }
  return entries;
};

/**
 * The style values in `blocks` that the rules don't allow. Values that were already stored (`before`) are let through:
 * someone with wider rights put them there, and saving the page shouldn't require removing them.
 */
export function styleRuleIssues(blocks: readonly Block[], before: readonly Block[], rulesFor: (block: Block) => ResolvedStyleRules, path = "blocks"): Issue[] {
  const kept = styleEntries(before);
  const issues: Issue[] = [];
  for (const [key, { block, condition, property, value }] of styleEntries(blocks)) {
    if (kept.has(key)) continue;
    const rules = rulesFor(block);
    const at = `${path}/${block.id}/styles/${condition || "base"}/${property}`;
    if (!rules.sections.has(sectionOf(property))) issues.push({ path: at, message: "may not be styled here" });
    else if ("raw" in value && !rules.raw && property !== HIDDEN_PROPERTY) issues.push({ path: at, message: "must be a design token" });
  }
  return issues;
}
