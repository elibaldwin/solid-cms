import { FRAGMENT_TYPE } from "./blocks";
import type { IconData } from "./component";
import { f, type FieldMap, type ResolvedLink } from "./fields";
import type { SummaryFields } from "./summary";

export interface TypeDef<Name extends string = string, Fields extends FieldMap = FieldMap> {
  readonly name: Name;
  readonly fields: Fields;
  /** At most one entry of this type exists. */
  readonly singleton: boolean;
  /** The type's previous name. Makes the next migration a rename instead of a drop and a create. */
  readonly renamedFrom?: string;
  /** What the editor calls one entry of this type. Defaults to the name in words. */
  readonly label?: string;
  /** What the editor shows beside an entry of this type, as `lucide` exports an icon (`@cms/ui/icons`). */
  readonly icon?: IconData;
  /** The heading the editor's side navigation lists the type under (GROUP-1). The config's `editor.typeGroups` orders them. */
  readonly group?: string;
  /** Which text field names its entries, and which gives their second line, wherever an entry is summed up (CHOOSE-4). */
  readonly summary?: SummaryFields;
}

export function type<const Name extends string, Fields extends FieldMap>(
  name: Name,
  fields: Fields,
  options: { singleton?: boolean; renamedFrom?: string; label?: string; icon?: IconData; group?: string; summary?: SummaryFields } = {},
): TypeDef<Name, Fields> {
  return {
    name,
    fields,
    singleton: options.singleton ?? false,
    renamedFrom: options.renamedFrom,
    ...(options.label ? { label: options.label } : {}),
    ...(options.icon ? { icon: options.icon } : {}),
    ...(options.group ? { group: options.group } : {}),
    ...(options.summary ? { summary: options.summary } : {}),
  };
}

const menuItem = { label: f.text({ required: true }), to: f.link({ required: true }) };

/**
 * A navigation menu as content: named, with items that link to a page or a web address, nested up to three deep.
 * A link to a page is a reference like any other, so a page in a menu can't be deleted from under it, and a menu
 * read with a page (as a global picked by `name`) arrives with every address filled in.
 */
export function menuType<const Name extends string = "menu">(name: Name = "menu" as Name) {
  return type(
    name,
    {
      name: f.text({ required: true, help: "Identifies this menu in the site's code, for example main or footer." }),
      items: f.array(f.object({ ...menuItem, children: f.array(f.object({ ...menuItem, children: f.array(f.object(menuItem), { label: "Under it" }) }), { label: "Under it" }) }), { default: [] }),
    },
    { label: "Menu" },
  );
}

/**
 * A reusable block tree, saved as an entry. Declaring it also registers the built-in `Fragment` component, which
 * places one in a page or in another fragment. `params` lists the props of its blocks that each place may set.
 */
export function fragmentType() {
  return type(
    FRAGMENT_TYPE,
    {
      name: f.text({ required: true }),
      blocks: f.blocks({ default: [] }),
      params: f.array(f.object({ block: f.text({ required: true }), prop: f.text({ required: true }), label: f.text() }), { default: [] }),
    },
    { label: "Fragment" },
  );
}

/** A menu's item as a component receives it. `to.href` is null when the page it points at can't be read. */
export interface MenuItem {
  label: string;
  to: ResolvedLink;
  children?: MenuItem[];
}

/**
 * The built-in type behind asset fields. An uploaded file has a `storageKey`; an asset can also be just a URL.
 * The focal point is the part of an image that crops keep in view, as fractions of its width and height.
 */
export const assetType = type("asset", {
  url: f.text({ required: true, label: "URL" }),
  mime: f.text({ label: "Type" }),
  filename: f.text({ label: "File name" }),
  alt: f.text({ label: "Alt text" }),
  width: f.number(),
  height: f.number(),
  size: f.number({ label: "Size in bytes" }),
  folder: f.text(),
  credit: f.text(),
  license: f.text(),
  focalX: f.number({ label: "Focal point, across" }),
  focalY: f.number({ label: "Focal point, down" }),
  storageKey: f.text({ label: "Storage key" }),
});
