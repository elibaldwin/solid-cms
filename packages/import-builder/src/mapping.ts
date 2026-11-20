import type { ShowIf } from "@cms/core";
import type { Analysis } from "./analyze";
import type { BuilderField, BuilderModel } from "./builder";
import type { FieldKindName, ImportConfig } from "./config";

/**
 * GEN-3: what each Builder field type becomes. Applied by default, and overridable per field in `import.config.ts`.
 * The site's plugin types are here too: lists of strings become lists of text, configurations and pickers JSON.
 */
export const FIELD_TYPES: Readonly<Record<string, FieldKindName | "select" | "multiSelect" | "object" | "list" | "ref" | "model">> = {
  text: "text",
  string: "text",
  longText: "multiline",
  html: "text",
  code: "text",
  url: "text",
  normalizedUrl: "text",
  function: "text",
  "builder:domSelector": "text",
  // A copy of a library asset, with the SVG itself: an image (LOAD-3).
  PageBannerIconPicker: "image",
  gridPicker: "text",
  richText: "richText",
  number: "number",
  boolean: "boolean",
  dateOnly: "date",
  date: "datetime",
  select: "select",
  enum: "select",
  enumMultipleSelect: "multiSelect",
  color: "color",
  file: "image",
  json: "json",
  map: "json",
  BuilderQuery: "json",
  uiSymbol: "json",
  newsletterListSelect: "json",
  AssetListButtons: "json",
  Tags: "texts",
  CategoryTags: "texts",
  CategoryMultiSelect: "texts",
  AudienceSelect: "texts",
  list: "list",
  array: "list",
  object: "object",
  model: "model",
  reference: "ref",
  uiBlocks: "blocks",
  UiBlocks: "blocks",
};

/** The rule a Builder type falls under: the table's, or for an unknown type a guess by its name, said as such. */
export function ruleFor(type: string): { kind: (typeof FIELD_TYPES)[string]; known: boolean } {
  const known = FIELD_TYPES[type];
  if (known) return { kind: known, known: true };
  // The site's plugin types: configurations, selectors and pickers hold structured values.
  return { kind: "json", known: /(Config|Selector|Picker|Select)$/.test(type) };
}

const IMAGE_EXTENSIONS = new Set(["jpeg", "jpg", "png", "svg", "webp", "gif", "avif", "jfif", "pjpeg", "pjp", "apng", "tif", "tiff", "heif", "heic", "bmp", "eps", "raw", "cr2", "nef", "orf", "sr2", "psd", "dib", "ai"]);
const MIME: Readonly<Record<string, string>> = { csv: "text/csv", pdf: "application/pdf", mp4: "video/*", webm: "video/*", mp3: "audio/mpeg" };

/** A Builder file field is an image when every type it allows is one, and a file of the types it names otherwise. */
export function fileKind(field: BuilderField & { allowedFileTypes?: string[] }): { kind: "image" } | { kind: "file"; accept?: string } {
  const types = (field.allowedFileTypes ?? []).map((type) => type.toLowerCase());
  // No types named at all is Builder's image picker too.
  if (types.every((type) => IMAGE_EXTENSIONS.has(type))) return { kind: "image" };
  const accept = [...new Set(types.map((type) => MIME[type] ?? (IMAGE_EXTENSIONS.has(type) ? "image/*" : "")).filter(Boolean))].sort();
  return { kind: "file", ...(accept.length > 0 ? { accept: accept.join(",") } : {}) };
}

/** The choices of an enum, whichever way Builder wrote them: plain strings, or objects with a value. */
export function choicesOf(field: BuilderField): string[] {
  const values = (field.enum ?? []).map((choice) => (typeof choice === "object" && choice !== null ? (choice as { value?: unknown }).value : choice));
  return [...new Set(values.filter((value) => value !== undefined && value !== null && value !== "").map(String))];
}

const LITERAL = String.raw`'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?|true|false|!0|!1`;
const literal = (text: string): string | number | boolean => {
  if (text === "true" || text === "!0") return true;
  if (text === "false" || text === "!1") return false;
  if (/^-?\d/.test(text)) return Number(text);
  return JSON.parse(text.startsWith("'") ? `"${text.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"` : text) as string;
};

/**
 * GEN-6: a Builder `showIf` (JavaScript, run by Builder's editor) as the CMS's declarative condition, when it is one
 * of the simple patterns: a sibling equals a value or one of several, or is set or not. Anything else is left out.
 */
export function translateShowIf(source: string, siblings: ReadonlySet<string>): { showIf: ShowIf } | { reason: string } {
  let body = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\n)\s*\/\/[^\n]*/g, "$1")
    .trim();
  if (body === "") return { reason: "empty" };
  let param = "options";
  const arrow = /^\(?\s*(\w+)\s*\)?\s*=>\s*([\s\S]*)$/.exec(body);
  const fn = /^function\s*\w*\s*\(\s*(\w+)\s*\)\s*([\s\S]*)$/.exec(body);
  if (arrow) [, param, body] = arrow as unknown as [string, string, string];
  else if (fn) [, param, body] = fn as unknown as [string, string, string];
  body = body.trim();
  const block = /^\{\s*return\s+([\s\S]*?);?\s*\}$/.exec(body);
  if (block) body = block[1]!;
  body = body.replace(/^return\s+/, "").replace(/;\s*$/, "").trim();
  if (body.startsWith("{")) return { reason: "more than one statement" };

  const get = String.raw`${param}\.get\(\s*('[^']*'|"[^"]*")\s*\)`;
  const name = (quoted: string) => quoted.slice(1, -1);
  const known = (field: string): { showIf?: never; reason: string } | undefined => (siblings.has(field) ? undefined : { reason: `names "${field}", which isn't a sibling field` });
  const equals = new RegExp(`^${get}\\s*===?\\s*(${LITERAL})$|^(${LITERAL})\\s*===?\\s*${get}$`).exec(body);
  if (equals) {
    const field = name(equals[1] ?? equals[4]!);
    return known(field) ?? { showIf: { field, equals: literal(equals[2] ?? equals[3]!) } };
  }
  const set = new RegExp(`^(!!|Boolean\\(|!)?\\s*${get}\\s*\\)?$`).exec(body);
  if (set && (set[1] !== "Boolean(" || body.endsWith(")"))) {
    const field = name(set[2]!);
    return known(field) ?? { showIf: { field, set: set[1] !== "!" } };
  }
  const includes = new RegExp(`^\\[\\s*((?:${LITERAL})(?:\\s*,\\s*(?:${LITERAL}))*)\\s*,?\\s*\\]\\.includes\\(\\s*${get}\\s*\\)$`).exec(body);
  if (includes) {
    const field = name(includes[2]!);
    const values = [...includes[1]!.matchAll(new RegExp(LITERAL, "g"))].map((match) => literal(match[0]));
    return known(field) ?? { showIf: { field, in: values } };
  }
  // The same field against several values: a || b || c.
  const parts = body.split(/\s*\|\|\s*/);
  if (parts.length > 1) {
    const each = parts.map((part) => new RegExp(`^${get}\\s*===?\\s*(${LITERAL})$`).exec(part.replace(/^\((.*)\)$/, "$1").trim()));
    const fields = new Set(each.map((match) => (match ? name(match[1]!) : "")));
    if (each.every(Boolean) && fields.size === 1) {
      const field = [...fields][0]!;
      return known(field) ?? { showIf: { field, in: each.map((match) => literal(match![2]!)) } };
    }
  }
  return { reason: "isn't one of the simple patterns" };
}

/** Where the generator looks up models: by id and by name, as Builder refers to them either way. */
export function modelLookup(models: readonly BuilderModel[]): (key: string | undefined) => BuilderModel | undefined {
  const byKey = new Map<string, BuilderModel>();
  for (const model of models) {
    byKey.set(model.id, model);
    byKey.set(model.name, model);
  }
  return (key) => (key ? byKey.get(key) : undefined);
}

/** The model a reference field points at: the schema's, or else the one its entries' references point at most. */
export function referenceTarget(field: BuilderField & { modelId?: string }, at: { owner: string; path: string }, analysis: Analysis, lookup: ReturnType<typeof modelLookup>): { target?: string; others: string[] } {
  const declared = lookup(field.model) ?? lookup(field.modelId);
  if (declared) return { target: declared.name, others: [] };
  // A component's references are counted under each model that places it, as "@Component.input" (SAFE-12).
  const targets: Record<string, number> = {};
  const counted = at.owner.startsWith("@") ? Object.values(analysis.referenceFields).map((fields) => fields[`${at.owner}.${at.path}`]) : [analysis.referenceFields[at.owner]?.[at.path]];
  for (const field of counted) for (const [target, n] of Object.entries(field?.targets ?? {})) targets[target] = (targets[target] ?? 0) + n;
  const seen = Object.entries(targets)
    .filter(([target]) => lookup(target))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { ...(seen[0] ? { target: seen[0][0] } : {}), others: seen.slice(1).map(([target]) => target) };
}

/** How many references analyze saw at a field: under its model, or for a component's input, under every model that places it. */
export function referencesAt(at: { owner: string; path: string }, analysis: Analysis): number {
  const counted = at.owner.startsWith("@") ? Object.values(analysis.referenceFields).map((fields) => fields[`${at.owner}.${at.path}`]) : [analysis.referenceFields[at.owner]?.[at.path]];
  return counted.reduce((sum, field) => sum + (field?.references ?? 0), 0);
}

/** The models the references inside a JSON field point at, at its path or under it, most used first (SAFE-12). */
export function nestedReferenceTargets(at: { owner: string; path: string }, analysis: Analysis): string[] {
  const maps = at.owner.startsWith("@") ? Object.values(analysis.referenceFields).map((fields) => ({ fields, prefix: `${at.owner}.${at.path}` })) : [{ fields: analysis.referenceFields[at.owner] ?? {}, prefix: at.path }];
  const counts: Record<string, number> = {};
  for (const { fields, prefix } of maps) {
    for (const [path, field] of Object.entries(fields)) {
      if (path !== prefix && !path.startsWith(`${prefix}.`) && !path.startsWith(`${prefix}[]`)) continue;
      for (const [target, n] of Object.entries(field.targets)) counts[target] = (counts[target] ?? 0) + n;
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([target]) => target);
}

export type { ImportConfig };
