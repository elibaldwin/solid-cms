import type { BlockMigration, ComponentDef, ComponentMode, FieldMap, IconData, InferFields, SlotMap, StyleSection } from "@cms/core";
import type { JSX } from "@solidjs/web";
import type { Component } from "solid-js";

/** One entry per child block, in order. Render the array as a whole or index into it. */
export type SlotContent = JSX.Element[];

/** The props a registered component receives: its schema's values, one entry per slot, and the generated class. */
export type BlockProps<Props extends FieldMap, Slots extends SlotMap = {}> = InferFields<Props> & {
  [K in keyof Slots]: SlotContent;
} & { class?: string };

// oxlint-disable-next-line typescript/no-explicit-any -- a registry holds components of every props type
export type AnyComponent = Component<any>;
export type SolidComponentDef = ComponentDef<string, FieldMap, SlotMap, AnyComponent>;

export function component<const Name extends string, Props extends FieldMap, Slots extends SlotMap = {}>(
  impl: Component<BlockProps<Props, Slots>>,
  def: {
    name: Name;
    mode: ComponentMode;
    props: Props;
    slots?: Slots;
    version?: number;
    migrations?: Readonly<Record<number, BlockMigration>>;
    renamedFrom?: readonly string[];
    wrapper?: boolean;
    /** What the editor calls it, the heading it is listed under when inserting, and its icon. */
    label?: string;
    group?: string;
    icon?: IconData;
    /** The style editor's sections that make sense for this component. */
    styleSections?: readonly StyleSection[];
  },
): ComponentDef<Name, Props, Slots, AnyComponent> {
  return { ...def, slots: def.slots ?? ({} as Slots), impl };
}
