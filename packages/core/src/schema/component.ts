import type { Block } from "./blocks";
import type { StyleSection } from "../style/sections";
import type { BlockStyles } from "../style/styles";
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
export type BlockMigration = (props: Record<string, unknown>, slots: Record<string, Block[]>) => Record<string, unknown> | BlockContent;

/** An icon as plain data: a list of SVG child elements with their attributes. */
export type IconData = readonly (readonly [tag: string, attrs: Readonly<Record<string, string | number | undefined>>])[];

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
  /** What the editor calls the component. Defaults to its name in words. */
  readonly label?: string;
  /** The heading it is listed under in the editor's Insert panel. */
  readonly group?: string;
  /**
   * Whether the editor offers it to add (OFFER-1): `false` keeps it out of Insert and the command palette, a list names
   * the page types (and "fragment") it is offered in. A block of it already in content is drawn and edited as any other.
   * Offered everywhere when left out.
   */
  readonly offer?: boolean | readonly string[];
  /** An icon for the outline and the Insert panel: SVG child elements, as the `lucide` package exports them. */
  readonly icon?: IconData;
  /** The style editor's sections that make sense for this component. Leave out for all of them. */
  readonly styleSections?: readonly StyleSection[];
  /** Named looks offered before free styling. The first is the default; a block's own styles apply over its variant's. */
  readonly variants?: Readonly<Record<string, StyleVariant>>;
  /** The HTML elements the component may be drawn as, the first by default. It receives the chosen one as `element`. */
  readonly elements?: readonly string[];
  /**
   * An interactive component's static part (ISLAND-5): `draw`, given the block's props, is drawn as the island's
   * children, plain HTML that hydration leaves alone, and `props`, the ones only it reads, are left out of the island's
   * data. The component places its children; it isn't given those props on the published page.
   */
  readonly statics?: { readonly draw: Impl; readonly props: readonly string[] };
}

/** The elements a component may offer as its choice of element: regions and blocks of text, never anything that runs or embeds. */
export const ELEMENT_CHOICES = ["div", "section", "article", "aside", "header", "footer", "nav", "main", "figure", "blockquote", "address", "p", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "span"] as const;

export interface StyleVariant {
  label?: string;
  styles: BlockStyles;
}
