import type { BlockStyles, CmsConfig, StyleMap, StyleValue } from "@cms/core";

/** Where the style panel is editing: a breakpoint ("" for the base), a state ("" for none), and the breakpoints from narrow to wide. */
export interface Scope {
  breakpoint: string;
  state: string;
  breakpoints: readonly string[];
  /** The breakpoints whose rules apply at the preview's width. */
  inForce?: readonly string[];
}

export const conditionOf = (breakpoint: string, state: string) => `${breakpoint}${state ? `:${state}` : ""}`;

const SIDES = ["top", "right", "bottom", "left"] as const;
const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"] as const;

/** A box shorthand and the four longhands it stands for, in the order its values are written. */
export const BOXES: Readonly<Record<string, readonly string[]>> = {
  margin: SIDES.map((side) => `margin-${side}`),
  padding: SIDES.map((side) => `padding-${side}`),
  "border-width": SIDES.map((side) => `border-${side}-width`),
  "border-style": SIDES.map((side) => `border-${side}-style`),
  "border-color": SIDES.map((side) => `border-${side}-color`),
  "border-radius": CORNERS.map((corner) => `border-${corner}-radius`),
};
const shorthandOf = new Map(Object.entries(BOXES).flatMap(([shorthand, longhands]) => longhands.map((longhand, index) => [longhand, { shorthand, index }] as const)));

/** Splits a box shorthand's raw value into its four parts, by CSS's own rules for one to four values. */
export function expandBox(raw: string): [string, string, string, string] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of raw.trim()) {
    if (character === "(") depth++;
    if (character === ")") depth--;
    if (/\s/.test(character) && depth === 0) {
      if (current) parts.push(current);
      current = "";
    } else current += character;
  }
  if (current) parts.push(current);
  const [a = "", b = a, c = a, d = b] = parts;
  return [a, b, c, d];
}

/** A property's value in one condition's map: its own, or its part of a box shorthand set there. */
export function valueAt(map: StyleMap | undefined, property: string): StyleValue | undefined {
  if (!map) return undefined;
  if (map[property]) return map[property];
  const box = shorthandOf.get(property);
  const whole = box ? map[box.shorthand] : undefined;
  if (!whole) return undefined;
  return "token" in whole ? whole : { raw: expandBox(whole.raw)[box!.index]! };
}

export type Resolved =
  /** Set for exactly this breakpoint and state. */
  | { status: "set"; value: StyleValue }
  /** Not set here, but a narrower breakpoint or the default state sets it, and that applies here too. */
  | { status: "inherited"; value: StyleValue; from: { breakpoint: string; state: string } }
  | { status: "unset" };

/**
 * What a property is for the scope being edited. Styles are min-width rules, so a value set at a narrower
 * breakpoint carries up; a state's own value wins over the default state's at the same or a narrower breakpoint.
 */
export function resolveStyle(styles: BlockStyles | undefined, scope: Scope, property: string): Resolved {
  const at = scope.breakpoints.indexOf(scope.breakpoint);
  // The breakpoint being edited first, then each narrower one, then the base.
  const chain = [...scope.breakpoints.slice(0, at + 1).reverse(), ""].filter((name, index, all) => all.indexOf(name) === index);
  for (const state of scope.state ? [scope.state, ""] : [""]) {
    for (const breakpoint of chain) {
      const value = valueAt(styles?.[conditionOf(breakpoint, state)], property);
      if (!value) continue;
      return breakpoint === scope.breakpoint && state === scope.state ? { status: "set", value } : { status: "inherited", value, from: { breakpoint, state } };
    }
  }
  return { status: "unset" };
}

/**
 * The widest breakpoint wider than the one being edited that applies at the preview's width and sets the property in
 * the same state: its value is what shows, so an edit here is hidden there (BP-3).
 */
export function overriddenAt(styles: BlockStyles | undefined, scope: Scope, property: string): string | undefined {
  const wider = scope.breakpoints.slice(scope.breakpoints.indexOf(scope.breakpoint) + 1).filter((name) => scope.inForce?.includes(name));
  return wider.reverse().find((name) => valueAt(styles?.[conditionOf(name, scope.state)], property) !== undefined);
}

/** Whether any of some properties is set for exactly this scope: what a section's dot shows. */
export const anySet = (styles: BlockStyles | undefined, scope: Scope, properties: readonly string[]) =>
  properties.some((property) => valueAt(styles?.[conditionOf(scope.breakpoint, scope.state)], property) !== undefined);

/** Where an inherited value comes from, in words. */
export function originLabel(from: { breakpoint: string; state: string }, scope: Scope): string {
  const where = from.breakpoint === scope.breakpoint ? "" : from.breakpoint || "base";
  const which = from.state === scope.state ? "" : from.state ? `:${from.state}` : "default state";
  return `from ${[where, which].filter(Boolean).join(", ")}`;
}

type Changes = Record<string, StyleValue | null>;

/**
 * The changes that set (or with null, reset) one property in a condition's map. If the property is part of a box
 * shorthand that is set there, the shorthand is first written out as its four longhands, so the other three keep their values.
 */
export function changesFor(map: StyleMap | undefined, property: string, value: StyleValue | null): Changes {
  const box = shorthandOf.get(property);
  const whole = box ? map?.[box.shorthand] : undefined;
  if (!box || !whole) return { [property]: value };
  const changes: Changes = { [box.shorthand]: null };
  for (const longhand of BOXES[box.shorthand]!) changes[longhand] = map?.[longhand] ?? valueAt(map, longhand) ?? null;
  changes[property] = value;
  return changes;
}

/** The changes that give every part of a box the same value: the shorthand alone, with the longhands cleared. */
export function changesForAll(shorthand: string, value: StyleValue | null): Changes {
  return { ...Object.fromEntries(BOXES[shorthand]!.map((longhand) => [longhand, null])), [shorthand]: value };
}

export const LENGTH_UNITS = ["px", "rem", "em", "%", "vw", "vh"] as const;

/** A raw value as a number and a unit, when it is one: "1.5rem", "-4px", "50%", or a bare number. */
export function parseLength(raw: string | undefined): { value: number; unit: string } | undefined {
  const match = /^(-?\d*\.?\d+)([a-z%]*)$/i.exec(raw?.trim() ?? "");
  return match ? { value: Number(match[1]), unit: match[2] ?? "" } : undefined;
}

/** Which token group offers values for a property, by the property's name. */
export function tokenGroupFor(property: string): string | undefined {
  if (property === "color" || property.endsWith("-color")) return "color";
  if (/^(margin|padding)(-|$)|^gap$|^(top|right|bottom|left)$/.test(property)) return "spacing";
  if (property === "font-size") return "text";
  if (property === "font-family") return "font";
  if (property.endsWith("radius")) return "radius";
  if (property.endsWith("shadow")) return "shadow";
  if (/^(min-|max-)?(width|height)$/.test(property)) return "size";
  return undefined;
}

export interface TokenChoice {
  /** The stored name, "color.brand". */
  name: string;
  /** How it is shown: "brand". */
  label: string;
  value: string;
  /** The dark value, for a token that has one. */
  dark: string | undefined;
}

export function tokenChoices(config: Pick<CmsConfig, "tokens" | "darkTokens">, group: string | undefined): TokenChoice[] {
  if (!group) return [];
  return Object.entries(config.tokens)
    .filter(([name]) => name.startsWith(`${group}.`))
    .map(([name, value]) => ({ name, label: name.slice(group.length + 1), value: String(value), dark: name in config.darkTokens ? String(config.darkTokens[name]) : undefined }));
}

/** A value as short text, for places with little room: a token by its short name, a raw value as written. */
export const shortValue = (value: StyleValue | undefined) => (!value ? "" : "token" in value ? value.token.slice(value.token.indexOf(".") + 1) : value.raw);
