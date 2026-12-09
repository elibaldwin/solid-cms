import type { AnyField } from "@cms/core";
import type { LooseSelect, QueryWhere, ShowIf } from "@cms/core";

/** The kinds of field the generator makes, by name: what an override may ask for instead of the mapping's choice. */
export type FieldKindName = "text" | "multiline" | "richText" | "number" | "boolean" | "date" | "datetime" | "color" | "image" | "file" | "json" | "texts" | "blocks";

/**
 * A field the generator would make, replaced: by another kind, by a field of the site's own (built with `f` and
 * exported from `import.config.ts` as `fields`, which the generated config imports), or left out (SAFE-11).
 */
export type FieldOverride = { as: FieldKindName } | { field: AnyField } | { drop: true };

/**
 * The site's own choices for an import (fixed decisions: `import.config.ts`). Fields are keyed "model.field" or
 * "Component.input"; a field inside an object or a list adds ".sub".
 */
/** A page field taken from a block (`fromBlocks`): the first block of the component on the page, and its prop. */
export interface FromBlock {
  /** The component, or any of several. */
  component: string | readonly string[];
  /** The prop to take; `$component` takes which of the components the block is. */
  prop: string;
  /** What a value is stored as, where it differs. */
  values?: Readonly<Record<string, string>>;
  /** The block is left out of the page once its values are fields (GRID-6): the report counts it. */
  lift?: boolean;
}

/**
 * A field the load fills from other fields of the entry (SEO-3, SEO-4): the first of its sources that holds a value,
 * each a path into the entry's data ("seoMetadata.title"). `not` stores a boolean's opposite (indexable: false →
 * hidden), `each` takes one property of each item of a list.
 */
export interface Fold {
  from: readonly string[];
  not?: boolean;
  each?: string;
}

export interface ImportConfig {
  /**
   * LEGACY-1: undeclared keys the content carries that the generator keeps, each as a field of its own: "model.key", or
   * "Component.option" for a component's. Every other undeclared key is dropped, and counted in the report.
   */
  keep?: readonly string[];
  /**
   * AUDIT-2: the audit's differences this app accepts, each with its reason: by id ("choices:BasicCard.numberColor"),
   * or a pattern with * ("offer:*:+Box"). The closing report counts the ones not accepted.
   */
  accept?: Readonly<Record<string, string>>;
  /**
   * AUDIT-3: a choice the site has renamed since content stored it, and its new name ("ask-an-analyst-page":
   * "analyst-notes-page"). The load stores the new name where the old one isn't a choice and the new one is.
   */
  renamedValues?: Readonly<Record<string, string>>;
  /** The data model whose entries are the palette's ramps, each named by its entry. Default "theme-color". */
  themeColorModel?: string;
  /** The component model whose entries are symbols, which become fragments. Default "symbol". */
  symbolModel?: string;
  /** Routes by page model, instead of the ones inferred from the entries' URLs. */
  routes?: Readonly<Record<string, string>>;
  fields?: Readonly<Record<string, FieldOverride>>;
  /** Conditions for fields whose Builder `showIf` is code the generator can't read. */
  showIf?: Readonly<Record<string, ShowIf>>;
  /**
   * OWN-4: a retired palette's colors, by hex, and the token that replaced each ("#54555b": "palette.grey.700"). The
   * generated config exports them for the app's `richText.colorAliases`, so imported text and pastes use the successor.
   */
  colorAliases?: Readonly<Record<string, string>>;
  /**
   * LINK-1 to LINK-3: the site's own hosts, whose links the load stores as the site's paths or as links to their
   * entries; Builder's preview hosts, treated as the site and listed; and the redirects file the import registers,
   * whose redirects are followed to a link's page (a path from the app).
   */
  site?: { hosts: readonly string[]; previewHosts?: readonly string[]; redirects?: string };
  /**
   * Page fields the load fills from a block of the page: by page type, the field, and the component and prop whose
   * first value on the page (in reading order) it takes. For what a page's lists read of it, which lives in a block
   * (an answer page's update status, REL-1).
   */
  fromBlocks?: Readonly<Record<string, Readonly<Record<string, FromBlock>>>>;
  /**
   * SEO-1: models that are only a group of fields, kept as an object on other models: no type is made for them, and
   * an entry of one is reported, not loaded.
   */
  fieldGroups?: readonly string[];
  /**
   * SEO-3, SEO-4: by model, fields the load fills from others (`fields`), and paths with no field whose values are
   * counted in the report (`counted`). Where a later source holds a value too, the report says whether it's the same.
   */
  fold?: Readonly<Record<string, { fields: Readonly<Record<string, Fold>>; counted?: readonly string[] }>>;
  /**
   * DUR-1: by component, what the load fills in a block from what the app keeps of another system (a video's length,
   * from its host). The function gets the block's props, and the Builder options they were made from, and returns the
   * props with what it filled, and the paths it filled; it fills only what the block leaves empty. Each filled path is counted in the report.
   */
  fill?: Readonly<Record<string, Fill>>;
  /**
   * Components whose blocks the load replaces with the blocks they hold, by Builder's name, each with why: a wrapper the
   * site no longer draws as one. One that holds nothing is left out. Each is counted in the report, whatever its options.
   */
  unwrap?: Readonly<Record<string, string>>;
  /**
   * IMP-7: entries of a model, by name, that stand for one thing when they share a key: one is kept, the most used by
   * published entries, and the others' references point at it. Each merge is listed in the report.
   */
  merge?: Readonly<Record<string, import("./merge").Merge>>;
  /** IMP-8: entries of a model, by name, left out where the rule holds and nothing in the export refers to them. Counted in the report. */
  dropUnreferenced?: Readonly<Record<string, import("./merge").DropUnreferenced>>;
  /**
   * UMODEL-2: models no type is made for, by name, each with the reason the report gives. An export that holds an entry
   * of one stops the load and says which (UMODEL-3): nothing is dropped unseen.
   */
  leaveOut?: Readonly<Record<string, string>>;
  /**
   * UMODEL-6: models whose entries are discarded by name, with why: none is loaded, and a reference to one, from any
   * field or block, is dropped and counted. Unlike leaveOut, the export may hold entries of them.
   */
  discard?: Readonly<Record<string, string>>;
  /**
   * UMODEL-4: layout regions filled from a model's entry, by region name: its published entry's data as `props` maps
   * it, read through the region component's own fields. A region edited in the CMS since is kept, and said.
   */
  regions?: Readonly<Record<string, RegionFrom>>;
  /** What the site reads, per page type and per component (NEEDS-1): the generated schema declares it. */
  needs?: {
    pages?: Readonly<Record<string, PageNeeds>>;
    components?: Readonly<Record<string, ComponentNeeds>>;
  };
}

/** A layout region's source (UMODEL-4): the model whose entry fills it, and its props from that entry's data. */
export interface RegionFrom {
  model: string;
  props: (data: Readonly<Record<string, unknown>>) => Record<string, unknown>;
}

export type Fill = (props: Readonly<Record<string, unknown>>, options: Readonly<Record<string, unknown>>) => { props: Record<string, unknown>; filled: readonly string[] } | undefined;

/** A query to declare, over a Builder model's entries, by the generated type's field names. */
export interface QueryNeed {
  target: string;
  select: LooseSelect;
  where?: QueryWhere;
  orderBy?: Readonly<Record<string, "asc" | "desc">>;
  limit: number;
}

export interface PageNeeds {
  /** Projections for reference fields, by their path ("datasets.dataset" for a reference inside a list). */
  select?: Readonly<Record<string, LooseSelect>>;
  /** Queries the page type runs once per page. */
  queries?: Readonly<Record<string, QueryNeed>>;
}

export interface ComponentNeeds {
  /** Projections for reference props, by their path ("emailList.reference" for one inside an object). */
  select?: Readonly<Record<string, LooseSelect>>;
  /** Query props the component gets. */
  queries?: Readonly<Record<string, QueryNeed>>;
  /** Props that read one of the page's queries, by prop: the query's name. */
  pageQueries?: Readonly<Record<string, string>>;
}

export function defineImport(config: ImportConfig): ImportConfig {
  return config;
}
