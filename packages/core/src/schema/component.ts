import type { Block } from "../content/blocks";
import type { FieldMap } from "./fields";

export type ComponentMode = "static" | "interactive";

export interface SlotDef {
  /** Component names allowed in this slot. Omit to allow any registered component. */
  allow?: readonly string[];
  min?: number;
  max?: number;
}
export type SlotMap = Record<string, SlotDef>;

/** What a stored block looks like to a migration: its props and its slots. */
export interface BlockContent {
  props: Record<string, unknown>;
  slots: Record<string, Block[]>;
}

/**
 * Upgrades a block's content to the version it is keyed by.
 * Return new props, or a whole `{ props, slots }` when children have to move between slots.
 */
// oxlint-disable-next-line typescript/no-explicit-any -- stored props of an older version have no static type
export type BlockMigration = (props: any, slots: Record<string, Block[]>) => Record<string, unknown> | BlockContent;

export interface ComponentDef<
  Name extends string = string,
  Props extends FieldMap = FieldMap,
  Slots extends SlotMap = SlotMap,
  Impl = unknown,
> {
  readonly name: Name;
  readonly mode: ComponentMode;
  readonly props: Props;
  readonly slots: Slots;
  /** The framework's component. Opaque to core. */
  readonly impl: Impl;
  /** Version of the prop schema. Stored blocks record the version they were written with. Defaults to 1. */
  readonly version?: number;
  /** `migrations[n]` upgrades content from version n - 1 to n. */
  readonly migrations?: Readonly<Record<number, BlockMigration>>;
  /** Earlier names of this component. Stored blocks using them are renamed by `cms migrate`. */
  readonly renamedFrom?: readonly string[];
  /**
   * Wrap the component's output in a `div` that carries the block's generated class.
   * Only for components that can't apply a `class` prop to a root element of their own.
   */
  readonly wrapper?: boolean;
}
