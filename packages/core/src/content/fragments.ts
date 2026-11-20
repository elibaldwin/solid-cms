import type { CmsConfig } from "../schema/config";
import { f, type AnyField } from "../schema/fields";
import { humanize } from "../schema/labels";
import type { StyleValue } from "../style/styles";
import { FRAGMENT, FRAGMENT_SEP, FRAGMENT_SLOT, type Block } from "../schema/blocks";

/**
 * A style property of a block, offered as a parameter: its prop is `style:` and the property's name. Each place
 * sets it to one of the site's tokens, which applies at every width, over the fragment's own value.
 */
export const STYLE_PARAM = "style:";
const STYLE_PARAM_GROUPS: Readonly<Record<string, string>> = {
  color: "color",
  "background-color": "color",
  "border-color": "color",
  "font-size": "text",
  padding: "spacing",
  margin: "spacing",
  gap: "spacing",
  "border-radius": "radius",
};
/** The style properties a fragment may offer, each taking its values from one token group. */
export const STYLE_PARAM_PROPERTIES = Object.keys(STYLE_PARAM_GROUPS);
export const styleParamProperty = (prop: string) => (prop.startsWith(STYLE_PARAM) ? prop.slice(STYLE_PARAM.length) : undefined);

/** The field a style parameter is set with, as the editor offers it and the store checks it: a token of the property's group. */
export function styleParamField(prop: string): AnyField | undefined {
  const property = styleParamProperty(prop);
  const group = property ? STYLE_PARAM_GROUPS[property] : undefined;
  return group ? (f.token(group, { label: humanize(property!) }) as AnyField) : undefined;
}

/** A prop of a block inside a fragment that each place the fragment is used may set for itself. */
export interface FragmentParam {
  block: string;
  prop: string;
  label?: string;
}

/**
 * An instance's values for one block inside its fragment. It names the block's component, so the values can be
 * checked, indexed and resolved by that component's own fields without the fragment at hand.
 */
export interface FragmentOverride {
  type: string;
  props: Record<string, unknown>;
  v?: number;
}
export type FragmentOverrides = Record<string, FragmentOverride>;

export interface FragmentContent {
  id: string;
  name: string;
  blocks: Block[];
  params: FragmentParam[];
}

/** A fragment as the editor's preview needs it: its blocks as stored, and what its references resolve to, by path. */
export interface ResolvedFragment extends FragmentContent {
  stage: "draft" | "published";
  resolved: Record<string, unknown[]>;
}

/** What unsaved content resolves to: its references and query results by path, and the fragments it uses at any depth. */
export interface ResolvedContent {
  resolved: Record<string, unknown[]>;
  fragments: Record<string, ResolvedFragment>;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
/** A parameter left empty falls back to the fragment's own value. */
export const isUnset = (value: unknown) => value === undefined || value === null || value === "";

/** The fragment an instance places: its id, whether the prop holds the stored id or the resolved entry. */
export function fragmentIdOf(block: Pick<Block, "props">): string | undefined {
  const value = block.props?.fragment;
  if (typeof value === "string") return value || undefined;
  return isRecord(value) && typeof value.id === "string" ? value.id : undefined;
}

export function overridesOf(block: Pick<Block, "props">): FragmentOverrides {
  const value = block.props?.overrides;
  return isRecord(value) ? (value as FragmentOverrides) : {};
}

/** The value an instance gives a parameter, if it gives one and the fragment still offers it. */
export function overrideFor(fragment: Pick<FragmentContent, "params">, overrides: FragmentOverrides, inner: Pick<Block, "id" | "type">, prop: string): unknown {
  const given = overrides[inner.id];
  if (!given || given.type !== inner.type || !isRecord(given.props)) return undefined;
  const value = given.props[prop];
  return isUnset(value) || !fragment.params.some((param) => param.block === inner.id && param.prop === prop) ? undefined : value;
}

/** A fragment's blocks as one instance shows them: its parameter values in place of the fragment's own. Copies, never changes. */
export function withOverrides(fragment: Pick<FragmentContent, "blocks" | "params">, overrides: FragmentOverrides): Block[] {
  const apply = (block: Block): Block => {
    const props = { ...block.props };
    let styles = block.styles;
    for (const prop of Object.keys(overrides[block.id]?.props ?? {})) {
      const value = overrideFor(fragment, overrides, block, prop);
      if (value === undefined) continue;
      const property = styleParamProperty(prop);
      if (property) styles = { ...styles, "": { ...styles?.[""], [property]: value as StyleValue } };
      else props[prop] = value;
    }
    const copy: Block = { ...block, props };
    if (styles) copy.styles = styles;
    if (block.slots) copy.slots = Object.fromEntries(Object.entries(block.slots).map(([name, children]) => [name, children.map(apply)]));
    return copy;
  };
  return fragment.blocks.map(apply);
}

/**
 * A block tree with every fragment instance filled in: the instance keeps its place and holds the fragment's blocks
 * in its one slot, each with the instance's id in front of its own. Fragments inside fragments are filled in the same way.
 */
export function expandFragments(blocks: readonly Block[], fragments: Readonly<Record<string, FragmentContent>>, prefix = "", trail: readonly string[] = []): Block[] {
  return blocks.map((block) => {
    const id = prefix + block.id;
    if (block.type === FRAGMENT) {
      const fragmentId = fragmentIdOf(block);
      // A fragment that isn't there (not published yet), or that would contain itself, places nothing.
      const fragment = fragmentId !== undefined && !trail.includes(fragmentId) ? fragments[fragmentId] : undefined;
      const content = fragment ? expandFragments(withOverrides(fragment, overridesOf(block)), fragments, id + FRAGMENT_SEP, [...trail, fragment.id]) : [];
      return { id, type: FRAGMENT, props: { fragment: block.props.fragment }, slots: { [FRAGMENT_SLOT]: content } };
    }
    const copy: Block = { ...block, id, props: { ...block.props } };
    if (block.slots) copy.slots = Object.fromEntries(Object.entries(block.slots).map(([name, children]) => [name, expandFragments(children, fragments, prefix, trail)]));
    return copy;
  });
}

/** A fragment's own tree, filled in, for rendering it outside any page's blocks: a site's header or footer. */
export function standaloneFragment(fragments: Readonly<Record<string, FragmentContent>>, id: string): Block[] {
  const fragment = fragments[id];
  return fragment ? expandFragments(fragment.blocks, fragments, id + FRAGMENT_SEP, [id]) : [];
}

/**
 * The components at the top of a fragment, which decide where it may be placed. A fragment at the top of a fragment
 * counts as what is at the top of that one.
 */
export function fragmentRoots(fragments: Readonly<Record<string, Pick<FragmentContent, "blocks">>>, id: string, trail: readonly string[] = []): string[] {
  const roots = new Set<string>();
  if (trail.includes(id)) return [];
  for (const block of fragments[id]?.blocks ?? []) {
    const inner = block.type === FRAGMENT ? fragmentIdOf(block) : undefined;
    if (inner === undefined) roots.add(block.type);
    else for (const root of fragmentRoots(fragments, inner, [...trail, id])) roots.add(root);
  }
  return [...roots];
}

/** The fragments a fragment contains, at any depth, going by the block trees given. */
export function fragmentsWithin(fragments: Readonly<Record<string, Pick<FragmentContent, "blocks">>>, id: string, seen = new Set<string>()): Set<string> {
  const visit = (blocks: readonly Block[]) => {
    for (const block of blocks) {
      const inner = block.type === FRAGMENT ? fragmentIdOf(block) : undefined;
      if (inner !== undefined && !seen.has(inner)) {
        seen.add(inner);
        visit(fragments[inner]?.blocks ?? []);
      }
      for (const children of Object.values(block.slots ?? {})) visit(children);
    }
  };
  visit(fragments[id]?.blocks ?? []);
  return seen;
}

/** A place in an entry's block trees where a fragment is used, with what that place allows. */
export interface FragmentPlacement {
  path: string;
  fragment: string;
  allow: readonly string[] | undefined;
}

export function fragmentPlacements(config: Pick<CmsConfig, "types" | "components">, typeName: string, data: Record<string, unknown>): FragmentPlacement[] {
  const found: FragmentPlacement[] = [];
  const visit = (blocks: readonly Block[], allow: readonly string[] | undefined, path: string) => {
    for (const block of blocks) {
      const fragment = block.type === FRAGMENT ? fragmentIdOf(block) : undefined;
      if (fragment !== undefined) found.push({ path: `${path}/${block.id}`, fragment, allow });
      const slots = config.components.get(block.type)?.slots ?? {};
      for (const [slot, children] of Object.entries(block.slots ?? {})) visit(children, slots[slot]?.allow, path);
    }
  };
  for (const [name, field] of Object.entries(config.types.get(typeName)?.fields ?? {})) {
    if (field.kind === "blocks" && Array.isArray(data[name])) visit(data[name] as Block[], (field as { allow?: readonly string[] }).allow, name);
  }
  return found;
}

/** Why a fragment can't go where only some components are allowed, if it can't. */
export function fragmentPlacementProblem(roots: readonly string[], allow: readonly string[] | undefined): string | undefined {
  const refused = allow ? roots.filter((root) => !allow.includes(root)) : [];
  return refused.length > 0 ? `has ${refused.join(" and ")} at its top, which ${refused.length > 1 ? "are" : "is"} not allowed here` : undefined;
}
