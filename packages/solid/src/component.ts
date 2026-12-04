import type { BlockMigration, ComponentDef, ComponentMode, FieldMap, IconData, InferFields, SlotMap, StyleSection, StyleVariant } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { lazy, type Component } from "solid-js";

/** One entry per child block, in order. Render the array as a whole or index into it. */
export type SlotContent = JSX.Element[];

/** The props a registered component receives: its schema's values, one entry per slot, and the generated class. */
export type BlockProps<Props extends FieldMap, Slots extends SlotMap = {}> = InferFields<Props> & {
  [K in keyof Slots]: SlotContent;
} & { class?: string; id?: string };

// oxlint-disable-next-line typescript/no-explicit-any -- a registry holds components of every props type
export type AnyComponent = Component<any>;
export type SolidComponentDef = ComponentDef<string, FieldMap, SlotMap, AnyComponent>;

/**
 * Loads a static component's module when it is first rendered: on the server, and in the editor's preview.
 * It is `lazy` without the client-asset bookkeeping, since a static component is never part of a published page's JavaScript.
 * Interactive components use Solid's own `lazy`, so the server can tell the client which chunk to load.
 */
export function deferred<T extends AnyComponent>(load: () => Promise<{ default: T }>): T {
  return lazy(load) as unknown as T;
}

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
    /** Whether the editor offers it to add, and in which page types (OFFER-1). */
    offer?: boolean | readonly string[];
    /** The style editor's sections that make sense for this component. */
    styleSections?: readonly StyleSection[];
    /** Named looks offered before free styling, the first by default. */
    variants?: Readonly<Record<string, StyleVariant>>;
    /** The elements it may be drawn as, the first by default. It receives the chosen one as `element`. */
    elements?: readonly string[];
    /** An interactive component's static part, drawn as its children, and the props only that part reads (ISLAND-5). */
    statics?: { draw: Component<BlockProps<Props, Slots>>; props: readonly (keyof Props & string)[] };
  },
): ComponentDef<Name, Props, Slots, AnyComponent> {
  // The build gives a literal lazy(() => import(…)) its module's URL, which Solid's server then looks up in the client
  // manifest on every render, and logs an error when it isn't there. A static component is never in it.
  if (def.mode === "static" && typeof (impl as { moduleUrl?: unknown }).moduleUrl === "string") {
    throw new Error(`Static component "${def.name}" is registered with lazy(). Use deferred(() => import(…)): a static component has no client chunk to look up.`);
  }
  return { ...def, slots: def.slots ?? ({} as Slots), impl };
}
