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
  component: string;
  prop: string;
}

export interface ImportConfig {
  /** Undeclared keys held by more than this share of a model's entries become fields in a "Legacy" group. Default 0.05. */
  legacyShare?: number;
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
  /** What the site reads, per page type and per component (NEEDS-1): the generated schema declares it. */
  needs?: {
    pages?: Readonly<Record<string, PageNeeds>>;
    components?: Readonly<Record<string, ComponentNeeds>>;
  };
}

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
