/** Builder.io's own shapes, as an export holds them. */

export const REFERENCE = "@builder.io/core:Reference";
export const LOCALIZED = "@builder.io/core:LocalizedValue";
export const ELEMENT = "@builder.io/sdk:Element";

/** Components Builder provides itself. Anything else a block names is the site's own, registered or not. */
export const BUILT_INS = new Set(["Text", "Image", "Columns", "Symbol", "Embed", "Custom Code", "Video", "Core:Section", "Core:Button", "Form:Form", "Form:Input", "Form:Submit", "Fragment", "Slot"]);

export interface BuilderField {
  name: string;
  type: string;
  friendlyName?: string;
  helperText?: string;
  defaultValue?: unknown;
  required?: boolean;
  enum?: unknown[];
  subFields?: BuilderField[];
  model?: string;
  showIf?: string;
  hideFromUI?: boolean;
}

export interface BuilderModel {
  id: string;
  name: string;
  kind: "page" | "data" | "component" | string;
  fields: BuilderField[];
}

export interface BuilderComponent {
  name: string;
  friendlyName?: string;
  inputs?: BuilderField[];
  noWrap?: boolean;
  /** Its icon in Builder's insert menu: an image's address, often one of css.gg's icons. */
  image?: string;
  hideFromInsertMenu?: boolean;
  /** The models it is offered in, when Builder limits it. */
  models?: string[];
}

export interface BuilderEntry {
  id: string;
  name?: string;
  modelId?: string;
  published?: string;
  createdDate?: number;
  lastUpdated?: number;
  firstPublished?: number;
  query?: { property?: string; operator?: string; value?: unknown }[];
  data?: Record<string, unknown>;
  variations?: Record<string, unknown>;
}

export interface BuilderElement {
  "@type": typeof ELEMENT;
  id?: string;
  component?: { name?: string; options?: Record<string, unknown> };
  children?: unknown[];
  responsiveStyles?: Record<string, Record<string, unknown>>;
  tagName?: string;
  properties?: Record<string, unknown>;
  bindings?: Record<string, unknown>;
  linkUrl?: string;
}

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
export const isReference = (value: unknown): value is { id?: unknown; model?: unknown; value?: unknown; data?: unknown } => isRecord(value) && value["@type"] === REFERENCE;
/** Every Builder reference inside a value, at any depth, but not those in what a reference copied of its entry. */
export function referencesIn(value: unknown, into: { id?: unknown; model?: unknown }[] = []): { id?: unknown; model?: unknown }[] {
  if (Array.isArray(value)) for (const item of value) referencesIn(item, into);
  else if (isReference(value)) into.push({ "@type": REFERENCE, id: value.id, model: value.model } as { id?: unknown; model?: unknown });
  else if (isRecord(value)) for (const inner of Object.values(value)) referencesIn(inner, into);
  return into;
}

export const isElement = (value: unknown): value is BuilderElement => isRecord(value) && value["@type"] === ELEMENT;

/** A path as the CMS keeps it: no trailing slash, no empty parts. "/a/" and "/a" are one address (SAFE-10). */
export const normalizePath = (path: string) => `/${path.split("/").filter(Boolean).join("/")}`;

/** A page entry's address: its `urlPath` targeting rule. */
export function urlPathOf(entry: BuilderEntry): string | undefined {
  const rule = (entry.query ?? []).find((each) => each.property === "urlPath" && each.operator === "is");
  // AUDIT-5: a target can be given as a list of addresses; the first is the page's.
  const value = Array.isArray(rule?.value) ? rule.value.find((each) => typeof each === "string" && each.trim() !== "") : rule?.value;
  return typeof value === "string" ? value : undefined;
}

/** A Builder asset URL, by the asset id in it (the reliable key), whatever its form: image or file, with a name or a query. */
// A Builder file's address: through its image or file service, or as stored (`/o/`, a chart's CSV data).
export const ASSET_URL = /https:\/\/cdn\.builder\.io\/(?:api\/v1\/(?:image|file)|o)\/assets%2F[0-9a-f]+%2F([0-9a-f]{32})[^\s"'<>)\\]*/g;
/** A value that is a Builder file's address and nothing else. */
export const WHOLE_ASSET_URL = new RegExp(`^(?:${ASSET_URL.source})$`);
/** An image on another host. */
export const REMOTE_IMAGE = /https?:\/\/(?![^/\s"'<>]*builder\.io)[^\s"'<>()\\]+?\.(?:png|jpe?g|gif|svg|webp|avif)(?=[?#"'\s<>)\\]|$)/gi;
/** A text color inside an HTML style attribute (not a background color). */
export const INLINE_COLOR = /style\s*=\s*"[^"]*?(?<![\w-])color\s*:\s*([^;"]+)/gi;

/** The Builder options each block's props were made from, for a fill that reads what no prop keeps (SPOT-3). */
export const builderOptions = new WeakMap<object, Readonly<Record<string, unknown>>>();
