import { applyDefaults, blockClasses, presentProps, type AnyField, type Block, type CmsConfig } from "@cms/core";
import type { AnyComponent } from "./component";

// What the published renderer and the editor's preview both decide about a block (ONE-6): what its component is
// handed, and whether it can be handed anything at all.

type Config = CmsConfig<AnyComponent>;

/**
 * The required props a block has no value for and no default: a reference not chosen yet, or one to an entry that
 * isn't published. Its component isn't drawn without them.
 */
export function missingRequired(props: Readonly<Record<string, AnyField>>, values: Readonly<Record<string, unknown>>): string[] {
  return Object.entries(props)
    .filter(([name, field]) => field.options.required && field.options.default === undefined && (values[name] === undefined || values[name] === null))
    .map(([name]) => name);
}

/** What the editor's preview draws in place of a block that lacks a required value. */
export const missingText = (type: string, missing: readonly string[]) => `${type}: choose ${missing.join(", ")}`;

/** A block's own classes and anchor, under `key` (its id, after those of the fragment instances it is inside). */
export function blockAttributes(config: Config, block: Pick<Block, "type" | "variant" | "styles" | "anchor">, key: string): { class?: string; id?: string } {
  const classes = blockClasses(config, block, key);
  return { ...(classes ? { class: classes } : {}), ...(block.anchor ? { id: block.anchor } : {}) };
}

/** The values a block's component receives: its props with defaults, presented, and its classes and anchor unless it is a wrapper. */
export function blockValues(config: Config, block: Block, key = block.id): Record<string, unknown> {
  const def = config.components.get(block.type);
  const values = presentProps(def?.props ?? {}, applyDefaults(def?.props ?? {}, block.props ?? {}));
  return def?.wrapper ? values : { ...values, ...blockAttributes(config, block, key) };
}
