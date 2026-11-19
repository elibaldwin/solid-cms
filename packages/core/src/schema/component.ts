import type { FieldMap } from "./fields";

export type ComponentMode = "static" | "interactive";

export interface SlotDef {
  /** Component names allowed in this slot. Omit to allow any registered component. */
  allow?: readonly string[];
  min?: number;
  max?: number;
}
export type SlotMap = Record<string, SlotDef>;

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
}
