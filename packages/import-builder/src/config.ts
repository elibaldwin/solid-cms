import type { ShowIf } from "@cms/core";

/** The kinds of field the generator makes, by name: what an override may ask for instead of the mapping's choice. */
export type FieldKindName = "text" | "richText" | "number" | "boolean" | "date" | "datetime" | "color" | "image" | "file" | "json" | "texts" | "blocks";

/** A field the generator would make, replaced: by another kind, by TypeScript of your own (with `f` in scope), or left out. */
export type FieldOverride = { as: FieldKindName } | { code: string } | { drop: true };

/**
 * The site's own choices for an import (fixed decisions: `import.config.ts`). Fields are keyed "model.field" or
 * "Component.input"; a field inside an object or a list adds ".sub".
 */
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
}

export function defineImport(config: ImportConfig): ImportConfig {
  return config;
}
