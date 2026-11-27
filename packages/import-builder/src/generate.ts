import type { ShowIf } from "@cms/core";
import { analyze, type Analysis, type IndexEntry } from "./analyze";
import { BUILT_INS, type BuilderComponent, type BuilderEntry, type BuilderField, type BuilderModel } from "./builder";
import type { FieldOverride, ImportConfig, QueryNeed } from "./config";
import { refPaths, withNeeds, type LooseSelect } from "@cms/core";
import { EJECTED_MAPPING, ejectedFiles, fieldCode } from "./eject";
import { choicesOf, fileKind, FIELD_TYPES, modelLookup, nestedReferenceTargets, referencesAt, referenceTarget, ruleFor, translateShowIf } from "./mapping";
import { array, call, constant, lit, object, options, raw, type Code } from "./print";
import type { ExportSource } from "./source";
import { editorIconFor } from "./icons";

/** Builder's built-ins that correspond cleanly to a block of `@cms/blocks` (GEN-2). Symbols become fragments instead. */
export const BUILT_IN_BLOCKS: Readonly<Record<string, string>> = {
  Text: "RichText",
  Image: "Image",
  Columns: "Columns",
  "Core:Section": "Box",
  "Core:Button": "Button",
  "Custom Code": "RawHtml",
  Embed: "RawHtml",
};
/** The block a use of a symbol the export doesn't have becomes (MAP-5). */
export const MISSING_SYMBOL = "Missing symbol";
/** The name a block with no component (a plain box) gets. */
export const BOX = "Box";

/** Props the renderer gives every block itself, which an input of the same name would hide. */
const RESERVED_PROPS = new Set(["id", "class"]);
/** The prop that keeps the options a component's uses carry and its inputs don't declare (TEST-5). */
const LEGACY = "legacy";
/** Fields every page type has already. */
const PAGE_FIELDS = new Set(["path", "blocks"]);
const RICH_TEXT = { headings: [1, 2, 3, 4, 5, 6], colors: "palette", highlights: "highlight", sizes: "text", tables: true, indent: true };
/** Quill's size classes, at Quill's own sizes (GEN-4). */
const QUILL_SIZES = { small: "0.75em", large: "1.5em", huge: "2.5em" };
/** Builder's highlight themes, each drawn with the 100 step of the palette ramp of its name (DEFAULT is yellow). */
const HIGHLIGHT_THEMES = ["DEFAULT", "MAGENTA", "BLUE", "GREEN", "PURPLE", "INDIGO"];

/** What the loader needs to put Builder's content where the generated schema expects it. */
/** The generator's own version: raised whenever what it writes changes, so `load` refuses a mapping an older one made (ONE-4). */
export const GENERATOR_VERSION = 5;

/** What a mapping was made from: the export's date, `import.config.ts` (a hash of its text) and the generator's version. */
export interface MappingStamp {
  exportedAt: string | null;
  configHash: string | null;
  generator: number;
  /** OWN-6: the schema is kept by hand now, and nothing generates it or the mapping again. */
  ejected?: true;
}

/** What differs between the stamp a mapping carries and what `load` is given now. Nothing means they match. */
export function stampProblems(stamp: MappingStamp | undefined, now: MappingStamp): string[] {
  if (!stamp) return ["the mapping has no stamp: it was made by an older generator"];
  // Ejected, there is no import.config.ts and no generating again: a later export is a re-sync, an earlier one would undo one.
  if (stamp.ejected) {
    const earlier = stamp.exportedAt !== null && (now.exportedAt === null || Date.parse(now.exportedAt) < Date.parse(stamp.exportedAt));
    return earlier ? [`the schema was ejected from the export of ${stamp.exportedAt}, and this is the export of ${now.exportedAt ?? "an undated export"}, which is older`] : [];
  }
  const problems: string[] = [];
  if (stamp.exportedAt !== now.exportedAt) problems.push(`the mapping is for the export of ${stamp.exportedAt ?? "an undated export"}, and this is the export of ${now.exportedAt ?? "an undated export"}`);
  if (stamp.configHash !== now.configHash) problems.push("import.config.ts has changed since the mapping was made");
  if (stamp.generator !== now.generator) problems.push(`the mapping was made by generator version ${stamp.generator}, and this is version ${now.generator}`);
  return problems;
}

export interface GeneratedMapping {
  /** ONE-4: what it was made from, which `load` checks. */
  stamp?: MappingStamp;
  /** Builder model to CMS type. The symbol model maps to the fragment type. */
  models: Record<string, string>;
  /** Builder component to CMS component: built-ins to their blocks, the rest to themselves. "" is a box with no component. */
  components: Record<string, string>;
  /** Per model or component, a Builder name that had to change, to its CMS name. */
  renamed: Record<string, Record<string, string>>;
  /** Per component, the inputs that became slots. */
  slots: Record<string, string[]>;
  /** Per model, its Legacy fields: undeclared keys kept. */
  legacy: Record<string, string[]>;
  /** Per model or component, a list of the references inside a JSON field, by its name, to the field's Builder name (SAFE-12). */
  jsonRefs?: Record<string, Record<string, string>>;
  /** Per registered component, the JSON prop that keeps the options its inputs don't declare (TEST-5). */
  legacyOptions?: Record<string, string>;
}

export interface GenerateReport {
  pageTypes: number;
  types: number;
  components: { registered: number; unregistered: number; builtInPlaceholders: number; builtInBlocks: string[] };
  /** How many fields each rule made, by rule. */
  rules: Record<string, number>;
  overrides: string[];
  legacy: Record<string, string[]>;
  /** Per registered component, the options its inputs don't declare, kept in its Legacy prop. */
  legacyOptions: Record<string, string[]>;
  /** Keys under the share, left out. */
  legacyDropped: Record<string, string[]>;
  showIf: { translated: number; dropped: { at: string; reason: string }[] };
  /** Defaults that don't fit the field they ended up on. */
  defaultsDropped: string[];
  /** Reference fields with no target (kept as JSON), and those whose entries point at several models (a refAny). */
  references: { untargeted: string[]; several: string[]; fromJson: string[]; inJson: string[] };
  renamed: string[];
  /** Fields declared more than once in one place, made one. */
  merged: string[];
  /** OWN-3: component inputs and nested fields Builder marks required, kept where every use has a value, dropped otherwise. */
  required: { kept: string[]; dropped: string[] };
  /** SAFE-11: data needs in `import.config.ts` that no reference matched, as "owner: path". */
  needsUnmatched: string[];
  /** SAFE-12: blocks inside a list's items or an object, which are left out. */
  nestedBlocks: string[];
}

interface Context {
  analysis: Analysis;
  config: ImportConfig;
  lookup: ReturnType<typeof modelLookup>;
  report: GenerateReport;
  /** The data needs a reference used, as "owner|path" (SAFE-11). */
  needsUsed: Set<string>;
  /** Whether a field `import.config.ts` gives is in the config, and whether one has needs. */
  overrides: { used: boolean; withNeeds: boolean };
  /** The models the references inside the JSON field just made point at: its caller adds a list of them beside it. */
  companion?: string[];
  /** OWN-6: the schema is written as source kept by hand, with the fields import.config.ts gives written out. */
  eject?: boolean;
}

const count = (into: Record<string, number>, rule: string) => (into[rule] = (into[rule] ?? 0) + 1);

/** The default Builder gave a field, in the form its CMS field stores, or nothing when it doesn't fit. */
function defaultFor(kind: string, value: unknown, choices: string[]): Code | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if ((kind === "text" || kind === "multiline") && typeof value === "string") return lit(value);
  if (kind === "number" && (typeof value === "number" || (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)))) return lit(Number(value));
  if (kind === "boolean" && (typeof value === "boolean" || value === "true" || value === "false")) return lit(value === true || value === "true");
  if (kind === "select" && typeof value === "string" && choices.includes(value)) return lit(value);
  if (kind === "multiSelect" && Array.isArray(value) && value.every((each) => choices.includes(String(each)))) return lit(value.map(String));
  return undefined;
}

/**
 * One field as code: the mapping's choice or the override's, with Builder's label, help, default, requiredness and
 * condition. `at` is the field's key for overrides and reports: "model.field" or "Component.input", plus ".sub".
 */
function fieldSource(field: BuilderField & { advanced?: boolean; modelId?: string; allowedFileTypes?: string[] }, at: string, ref: { owner: string; path: string }, siblings: ReadonlySet<string>, ctx: Context, depth: number, extra: { group?: string } = {}): Code | undefined {
  // Builder holds a component's inputs, and the fields inside lists and objects, to "required" only in its editor, and
  // imported content often lacks them. OWN-3: one stays required where every use in the export has a value, so new
  // content is held to it too, and drops it otherwise, where it would refuse imported pages. A model's own fields keep it.
  if ((ref.owner.startsWith("@") || depth > 0) && field.required) {
    // An input no use has a value for, or that nothing uses, is no evidence: it isn't required.
    const seen = ctx.analysis.presence?.[ref.owner.startsWith("@") ? `@${at}` : at];
    if (seen && seen.uses > 0 && seen.set === seen.uses) ctx.report.required.kept.push(at);
    else {
      field = { ...field, required: false };
      ctx.report.required.dropped.push(seen && seen.uses > 0 ? `${at} (${seen.uses - seen.set} of ${seen.uses} uses have no value)` : `${at} (never used)`);
    }
  }
  const override: FieldOverride | undefined = ctx.config.fields?.[at];
  if (override && "drop" in override) {
    ctx.report.overrides.push(`${at}: left out`);
    return undefined;
  }
  const rule = ruleFor(field.type);
  let kind: string = override && "as" in override ? override.as : rule.kind;
  if (override) ctx.report.overrides.push(`${at}: ${"as" in override ? `as ${override.as}` : "a field of its own"}`);
  const choices = choicesOf(field);
  let file: ReturnType<typeof fileKind> | undefined;
  if (!override && kind === "image") {
    file = fileKind(field);
    kind = file.kind;
  }
  if ((kind === "select" || kind === "multiSelect") && choices.length === 0) kind = kind === "select" ? "text" : "texts";
  // A JSON field whose every value is a reference is one, so its references are indexed like any other (SAFE-12).
  if (!override && kind === "json" && depth === 0) {
    const set = ctx.analysis.presence?.[`${ref.owner}.${ref.path}`]?.set ?? 0;
    if (set > 0 && referencesAt(ref, ctx.analysis) === set) {
      kind = "ref";
      ctx.report.references.fromJson.push(at);
    }
  }

  let showIf: ShowIf | undefined = ctx.config.showIf?.[at];
  if (!showIf && typeof field.showIf === "string" && field.showIf.trim() !== "") {
    const translated = translateShowIf(field.showIf, siblings);
    if ("showIf" in translated) {
      showIf = translated.showIf;
      ctx.report.showIf.translated++;
    } else ctx.report.showIf.dropped.push({ at, reason: translated.reason });
  }
  const group = extra.group ?? (field.hideFromUI ? "Hidden in Builder" : field.advanced ? "Advanced" : undefined);
  const fallback = defaultFor(kind, field.defaultValue, choices);
  if (field.defaultValue !== undefined && field.defaultValue !== null && field.defaultValue !== "" && fallback === undefined && kind !== "blocks") ctx.report.defaultsDropped.push(at);
  const common = (withDefault = true): [string, Code | undefined][] => [
    ["label", field.friendlyName ? lit(field.friendlyName) : undefined],
    ["help", field.helperText ? lit(field.helperText) : undefined],
    ["required", field.required ? lit(true) : undefined],
    ["default", withDefault ? fallback : undefined],
    ["group", group ? lit(group) : undefined],
    ["showIf", showIf ? lit(showIf) : undefined],
  ];
  const plain = options(common());
  const label = `${field.type} → ${kind}${rule.known || override ? "" : " (an unknown type)"}`;
  if (!override || "as" in override) count(ctx.report.rules, label);
  if (override && "field" in override) {
    // A field of the site's own, from import.config.ts, with the data needs the catalogue has for the references in it.
    const needs: Record<string, LooseSelect> = {};
    for (const inner of refPaths(override.field)) {
      const needed = needsSelect(ctx, { owner: ref.owner, path: inner ? `${ref.path}.${inner}` : ref.path });
      if (needed) needs[inner] = needed;
    }
    if (ctx.eject) return fieldCode(Object.keys(needs).length > 0 ? withNeeds(override.field, needs) : override.field);
    ctx.overrides.used = true;
    if (Object.keys(needs).length === 0) return call("override", lit(at));
    ctx.overrides.withNeeds = true;
    return call("withNeeds", call("override", lit(at)), lit(needs));
  }

  // Options without the default, for the kinds that take none, where there are other options.
  const rest = plain ? options(common(false)) : undefined;
  // References inside a JSON field: a list of them beside the top-level field it is in, so they are in the index too (SAFE-12).
  if (kind === "json") {
    const targets = nestedReferenceTargets(ref, ctx.analysis).filter((target) => ctx.lookup(target));
    if (targets.length > 0) ctx.companion = [...new Set([...(ctx.companion ?? []), ...targets])];
  }
  switch (kind) {
    case "multiline":
    case "text":
    case "number":
    case "boolean":
    case "date":
    case "datetime":
    case "json":
    case "image":
      return call(`f.${kind}`, plain);
    case "file":
      return call("f.file", options([["accept", file && "accept" in file && file.accept ? lit(file.accept) : undefined], ...common()]));
    case "richText":
      return call("f.richText", options([...Object.entries(RICH_TEXT).map(([name, value]): [string, Code] => [name, lit(value)]), ...common()]));
    case "color":
      return call("f.color", lit("palette"), plain);
    case "select":
    case "multiSelect":
      return call(`f.${kind}`, lit(choices), plain);
    case "texts":
      return call("f.array", call("f.text"), rest);
    case "blocks":
      return call("f.blocks", options(common(false)));
    case "ref": {
      const { target, others } = referenceTarget(field, ref, ctx.analysis, ctx.lookup);
      if (!target) {
        ctx.report.references.untargeted.push(at);
        return call("f.json", plain);
      }
      const needed = needsSelect(ctx, ref);
      if (others.length > 0) {
        // Entries of several models: a reference to any of them (SAFE-12), each with its own projection.
        ctx.report.references.several.push(`${at}: ${[target, ...others].join(", ")}`);
        const targets = [target, ...others];
        const selects = object(targets.map((name) => [name, needed ? lit(needed) : selectFor(ctx.lookup(name))]));
        return call("f.refAny", lit(targets), options([["select", selects], ...common(false)]));
      }
      return call("f.ref", lit(target), options([["select", needed ? lit(needed) : selectFor(ctx.lookup(target))], ...common(false)]));
    }
    case "model": {
      const embedded = ctx.lookup(field.model) ?? ctx.lookup(field.modelId);
      if (!embedded || depth > 3) return call("f.json", plain);
      return call("f.object", objectSource(embedded.fields, at, ref, ctx, depth + 1), rest);
    }
    case "object":
    case "list": {
      const sub = field.subFields ?? [];
      if (kind === "object") return sub.length > 0 ? call("f.object", objectSource(sub, at, ref, ctx, depth + 1), rest) : call("f.json", plain);
      const items = sub.length > 0 ? call("f.object", objectSource(sub, at, { owner: ref.owner, path: `${ref.path}[]` }, ctx, depth + 1)) : call("f.json");
      return call("f.array", items, rest);
    }
    default:
      return call("f.json", plain);
  }
}

/**
 * Builder lets a component declare one input twice, each shown on its own condition (a list of choices per page type,
 * say), and both write the same option. Here they are one field: the first's, with every one's choices, and no condition.
 */
function merged(fields: readonly BuilderField[], at: string, report: GenerateReport): BuilderField[] {
  const byName = new Map<string, BuilderField[]>();
  for (const field of fields) (byName.get(field.name) ?? byName.set(field.name, []).get(field.name)!).push(field);
  return [...byName.values()].map((same) => {
    if (same.length === 1) return same[0]!;
    report.merged.push(`${at}.${same[0]!.name}: ${same.length} definitions`);
    const choices = same.flatMap((field) => field.enum ?? []);
    const seen = new Set<string>();
    const unique = choices.filter((choice) => {
      const value = JSON.stringify(typeof choice === "object" && choice !== null ? (choice as { value?: unknown }).value : choice);
      return seen.has(value) ? false : (seen.add(value), true);
    });
    const { showIf: _showIf, ...first } = same[0]!;
    return { ...first, ...(unique.length > 0 ? { enum: unique } : {}) };
  });
}

/** What a reference to a model reads of its target when the catalogue doesn't say: its title (or another name for it), and a page's path. */
function selectFor(model: BuilderModel | undefined): Code {
  const names = new Set(model?.fields.filter((field) => ruleFor(field.type).kind === "text").map((field) => field.name) ?? []);
  const label = ["title", "name", "displayName", "label", "headline"].find((name) => names.has(name)) ?? [...names].sort()[0];
  const fields: [string, Code][] = [];
  if (label) fields.push([label, lit(true)]);
  if (model?.kind === "page") fields.push(["path", lit(true)]);
  return object(fields);
}

/** The projection the catalogue asks for at a reference, if it asks (NEEDS-1): by the owner and the reference's path. */
function needsSelect(ctx: Context, ref: { owner: string; path: string }): LooseSelect | undefined {
  const path = ref.path.replace(/\[\]/g, "");
  const select = ref.owner.startsWith("@") ? ctx.config.needs?.components?.[ref.owner.slice(1)]?.select?.[path] : ctx.config.needs?.pages?.[ref.owner]?.select?.[path];
  if (select) ctx.needsUsed.add(`${ref.owner}|${path}`);
  return select;
}

/** The data needs `import.config.ts` names that no reference matched: a typo, or a field that is gone (SAFE-11). */
function unmatchedNeeds(ctx: Context): string[] {
  const named = [
    ...Object.entries(ctx.config.needs?.pages ?? {}).flatMap(([owner, needs]) => Object.keys(needs.select ?? {}).map((path) => [owner, path] as const)),
    ...Object.entries(ctx.config.needs?.components ?? {}).flatMap(([owner, needs]) => Object.keys(needs.select ?? {}).map((path) => [`@${owner}`, path] as const)),
  ];
  return named.filter(([owner, path]) => !ctx.needsUsed.has(`${owner}|${path}`)).map(([owner, path]) => `${owner.replace(/^@/, "")}: ${path}`).sort();
}

/** The list beside a JSON field of the references inside it, and where the mapping says it comes from. */
function companionSource(ctx: Context, owner: string, name: string, builderName: string, label: string, jsonRefs: Record<string, Record<string, string>>): [string, Code] {
  const targets = ctx.companion!;
  ctx.companion = undefined;
  (jsonRefs[owner] ??= {})[`${name}Refs`] = builderName;
  ctx.report.references.inJson.push(`${owner}.${builderName}`);
  const common: [string, Code][] = [
    ["label", lit(`References in ${label}`)],
    ["group", lit("Imported references")],
  ];
  const source =
    targets.length === 1
      ? call("f.refs", lit(targets[0]), object([["select", object([])], ...common]))
      : call("f.refsAny", lit(targets), object([["select", object(targets.map((target) => [target, object([])]))], ...common]));
  return [`${name}Refs`, source];
}

/** A catalogued query as code. */
const querySource = (need: QueryNeed) =>
  call(
    "f.query",
    lit(need.target),
    object([
      ["select", lit(need.select)],
      ["where", need.where ? lit(need.where) : undefined],
      ["orderBy", need.orderBy ? lit(need.orderBy) : undefined],
      ["limit", lit(need.limit)],
    ]),
  );

function objectSource(given: readonly BuilderField[], at: string, ref: { owner: string; path: string }, ctx: Context, depth: number): Code {
  const fields = merged(given, at, ctx.report);
  const siblings = new Set(fields.map((field) => field.name));
  // Blocks inside a list's items or an object have no place: a block's slots are its own. Said, not silently left out (SAFE-12).
  for (const field of fields) if (FIELD_TYPES[field.type] === "blocks") ctx.report.nestedBlocks.push(`${at}.${field.name}`);
  return object(fields.filter((field) => FIELD_TYPES[field.type] !== "blocks").map((field) => [field.name, fieldSource(field, `${at}.${field.name}`, { owner: ref.owner, path: `${ref.path}.${field.name}` }, siblings, ctx, depth)]));
}

/** A page model's route: the first segment all its entries share, or anything at all. */
function routeOf(model: string, index: readonly IndexEntry[], config: ImportConfig): string {
  if (config.routes?.[model]) return config.routes[model]!;
  const segments = new Set(index.filter((entry) => entry.model === model && entry.path !== undefined).map((entry) => entry.path!.split("/")[1] ?? ""));
  const only = segments.size === 1 ? [...segments][0]! : "";
  return only ? `/${only}/*path` : "/*path";
}

/** A name in a list of names, made unique and reserved-free the plain way: by a suffix, which the mapping records. */
function rename(name: string, taken: ReadonlySet<string>, suffix: string): string {
  let next = `${name}${suffix}`;
  for (let n = 2; taken.has(next); n++) next = `${name}${suffix}${n}`;
  return next;
}

/** The palette's ramps, from the theme-color model's entries: one group per entry, a token per step. */
async function paletteOf(source: ExportSource, model: string | undefined): Promise<Record<string, Record<string, string>>> {
  const ramps: Record<string, Record<string, string>> = {};
  if (!model || !(await source.has(`content/${model}.ndjson.gz`))) return ramps;
  for await (const line of source.lines(`content/${model}.ndjson.gz`)) {
    const entry = JSON.parse(line) as BuilderEntry;
    const name = (entry.name ?? entry.id).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const steps = Object.entries(entry.data ?? {}).filter(([step, value]) => /^\d+$/.test(step) && typeof value === "string" && value.trim() !== "");
    if (name && steps.length > 0) ramps[name] = Object.fromEntries(steps.sort((a, b) => Number(a[0]) - Number(b[0])).map(([step, value]) => [step, (value as string).trim()]));
  }
  return Object.fromEntries(Object.entries(ramps).sort(([a], [b]) => (a < b ? -1 : 1)));
}

const HEADER = (exported: string | undefined) => `// Generated by "cms import builder generate" from the Builder export of ${exported ?? "an undated export"}.
// Don't edit this file: change import.config.ts and generate again.`;

/**
 * GEN-1 to GEN-4: the schema and components for an app, from an export. Returns the files to write, relative to the
 * app, and what was done. The same export and config give the same bytes (GEN-7): everything is sorted, and nothing
 * depends on the time.
 */
export async function generate(
  source: ExportSource,
  config: ImportConfig = {},
  given?: { analysis: Analysis; index: IndexEntry[] },
  options: { configHash?: string; eject?: boolean } = {},
): Promise<{ files: Record<string, string>; report: GenerateReport; mapping: GeneratedMapping }> {
  const { analysis, index } = given ?? (await analyze(source, config.symbolModel ? { symbolModel: config.symbolModel } : {}));
  const models = (JSON.parse(await source.text("schema/models.json")) as BuilderModel[]).slice().sort((a, b) => (a.name < b.name ? -1 : 1));
  const registry = ((await source.has("schema/components-registry.json")) ? (JSON.parse(await source.text("schema/components-registry.json")) as BuilderComponent[]) : []).slice().sort((a, b) => (a.name < b.name ? -1 : 1));
  const report: GenerateReport = {
    pageTypes: 0,
    types: 0,
    components: { registered: 0, unregistered: 0, builtInPlaceholders: 0, builtInBlocks: [] },
    rules: {},
    overrides: [],
    needsUnmatched: [],
    nestedBlocks: [],
    legacy: {},
    legacyOptions: {},
    legacyDropped: {},
    showIf: { translated: 0, dropped: [] },
    defaultsDropped: [],
    references: { untargeted: [], several: [], fromJson: [], inJson: [] },
    renamed: [],
    merged: [],
    required: { kept: [], dropped: [] },
  };
  const jsonRefs: Record<string, Record<string, string>> = {};
  const legacyOptions: Record<string, string> = {};
  const mapping: GeneratedMapping = {
    stamp: { exportedAt: analysis.export.generatedAt ?? null, configHash: options.eject ? null : (options.configHash ?? null), generator: GENERATOR_VERSION, ...(options.eject ? { ejected: true as const } : {}) },
    models: {},
    components: { "": BOX },
    renamed: {},
    slots: {},
    legacy: {},
    jsonRefs,
    legacyOptions,
  };
  const ctx: Context = { analysis, config, lookup: modelLookup(models), report, needsUsed: new Set(), overrides: { used: false, withNeeds: false }, eject: options.eject === true };
  const symbolModel = config.symbolModel ?? "symbol";
  const share = config.legacyShare ?? 0.05;

  // Types and page types (GEN-1).
  const typeDefs: Code[] = [];
  const pageDefs: Code[] = [];
  for (const model of models) {
    const entries = analysis.models[model.name]?.entries ?? 0;
    if (model.name === symbolModel) {
      mapping.models[model.name] = "fragment";
      continue;
    }
    mapping.models[model.name] = model.name;
    const isPage = model.kind === "page";
    const fields = merged(model.fields, model.name, report).filter((field) => FIELD_TYPES[field.type] !== "blocks" || !isPage);
    const names = new Set(fields.map((field) => field.name));
    const renamed: Record<string, string> = {};
    const lines: [string, Code][] = [];
    const taken = new Set([...names, ...(isPage ? PAGE_FIELDS : [])]);
    for (const field of fields) {
      const source = fieldSource(field, `${model.name}.${field.name}`, { owner: model.name, path: field.name }, names, ctx, 0);
      if (source === undefined) continue;
      let name = field.name;
      if (isPage && PAGE_FIELDS.has(name)) {
        name = rename(name, taken, "Field");
        renamed[field.name] = name;
      }
      lines.push([name, source]);
      if (ctx.companion) lines.push(companionSource(ctx, model.name, name, field.name, field.friendlyName ?? field.name, jsonRefs));
    }
    // Undeclared keys most entries carry are kept as Legacy fields; the rest are dropped, and said (GEN-1).
    const undeclared = Object.entries(analysis.undeclared[model.name] ?? {}).sort(([a], [b]) => (a < b ? -1 : 1));
    for (const [name, uses] of undeclared) {
      if (entries === 0 || uses / entries <= share || taken.has(name)) {
        (report.legacyDropped[model.name] ??= []).push(name);
        continue;
      }
      const kinds = Object.entries(analysis.undeclaredKinds[model.name]?.[name] ?? {}).filter(([kind]) => kind !== "null").sort((a, b) => b[1] - a[1]);
      const kind = kinds.length === 1 ? kinds[0]![0] : "mixed";
      const made = { string: "text", number: "number", boolean: "boolean", blocks: "blocks" }[kind] ?? "json";
      lines.push([name, call(`f.${made}`, object([["group", lit("Legacy")]]))]);
      // References inside a kept JSON value are listed beside it, as a declared JSON field's are (SAFE-12).
      if (made === "json") {
        const targets = nestedReferenceTargets({ owner: model.name, path: name }, analysis).filter((target) => ctx.lookup(target));
        if (targets.length > 0) {
          ctx.companion = targets;
          lines.push(companionSource(ctx, model.name, name, name, name, jsonRefs));
        }
      }
      count(report.rules, `undeclared ${kind} → ${made} (Legacy)`);
      (report.legacy[model.name] ??= []).push(name);
      (mapping.legacy[model.name] ??= []).push(name);
    }
    if (Object.keys(renamed).length > 0) mapping.renamed[model.name] = renamed;
    if (isPage) {
      report.pageTypes++;
      const queries = Object.entries(config.needs?.pages?.[model.name]?.queries ?? {}).map(([name, need]): [string, Code] => [name, querySource(need)]);
      const definition = object(
        [
          ["route", lit(routeOf(model.name, index, config))],
          ["allow", raw("componentNames")],
          ["fields", object(lines, true)],
          ["queries", queries.length > 0 ? object(queries, true) : undefined],
        ],
        true,
      );
      pageDefs.push(call("page", lit(model.name), definition));
    } else {
      report.types++;
      // A component model is a block tree of its own, like a page without an address.
      if (model.kind === "component" && !names.has("blocks")) lines.push(["blocks", call("f.blocks")]);
      typeDefs.push(call("type", lit(model.name), object(lines, true)));
    }
  }

  // Components (GEN-2): every registered one, every unregistered one that is used, and the built-ins used.
  // A built-in is a starter block only where no component of the site's own already has that block's name.
  const siteNames = new Set([...registry.map((component) => component.name), ...Object.keys(analysis.components.unregistered)].filter((name) => !BUILT_INS.has(name)));
  const asBlocks: Record<string, string> = {};
  for (const [builtIn, block] of Object.entries(BUILT_IN_BLOCKS)) {
    if (siteNames.has(block)) report.renamed.push(`built-in ${builtIn} stays a placeholder: the site has a component named ${block}`);
    else asBlocks[builtIn] = block;
  }
  const blocksUsed = new Set<string>([BOX]);
  for (const [builtIn, block] of Object.entries(asBlocks)) {
    mapping.components[builtIn] = block;
    if (registry.some((component) => component.name === builtIn) || analysis.components.builtIns[builtIn]) blocksUsed.add(block);
  }
  mapping.components.Symbol = "fragment";
  const componentNames = new Set<string>(blocksUsed);
  const componentDefs: Code[] = [];
  // INSERT-2: the editor's icons the components take, from the css.gg names the registry gives.
  const icons = new Set<string>();
  const placeholder = (name: string, def: { label?: string; group: string; icon?: string | undefined; props: [string, Code][]; slots: string[] }) => {
    let cmsName = name;
    if (componentNames.has(name)) {
      cmsName = rename(name, componentNames, " (imported)");
      report.renamed.push(`component ${name} → ${cmsName}`);
    }
    componentNames.add(cmsName);
    mapping.components[name] = cmsName;
    if (def.slots.length > 0) mapping.slots[name] = def.slots;
    const label = def.label ?? name;
    const definition = object(
      [
        ["name", lit(cmsName)],
        ["label", def.label ? lit(def.label) : undefined],
        ["mode", lit("static")],
        ["group", lit(def.group)],
        ["icon", def.icon ? raw(def.icon) : undefined],
        ["props", object(def.props, true)],
        ["slots", def.slots.length > 0 ? object(def.slots.map((slot) => [slot, object([])])) : undefined],
      ],
      true,
    );
    componentDefs.push(call("component", call("placeholder", lit(label), lit(def.slots)), definition));
  };
  for (const component of registry) {
    if (asBlocks[component.name] || component.name === "Symbol") continue;
    const builtIn = BUILT_INS.has(component.name);
    const inputs = merged(component.inputs ?? [], component.name, report);
    const siblings = new Set(inputs.map((input) => input.name));
    const slots = inputs.filter((input) => FIELD_TYPES[input.type] === "blocks").map((input) => input.name);
    if ((component as { canHaveChildren?: boolean }).canHaveChildren && !slots.includes("children")) slots.push("children");
    const props: [string, Code][] = [];
    const renamed: Record<string, string> = {};
    const undeclared = Object.keys(analysis.undeclaredOptions?.[component.name] ?? {}).sort();
    const reserved = undeclared.length > 0 ? new Set([...RESERVED_PROPS, LEGACY]) : RESERVED_PROPS;
    for (const input of inputs) {
      if (FIELD_TYPES[input.type] === "blocks") continue;
      const source = fieldSource(input, `${component.name}.${input.name}`, { owner: `@${component.name}`, path: input.name }, siblings, ctx, 0);
      if (source === undefined) continue;
      let name = input.name;
      if (reserved.has(name)) {
        name = rename(name, siblings, "Input");
        renamed[input.name] = name;
      }
      props.push([name, source]);
      if (ctx.companion) props.push(companionSource(ctx, component.name, name, input.name, input.friendlyName ?? input.name, jsonRefs));
    }
    // What the catalogue says the component reads beyond its own props: queries, and the page's queries (NEEDS-1).
    const needs = config.needs?.components?.[component.name];
    for (const [name, need] of Object.entries(needs?.queries ?? {})) props.push([name, querySource(need)]);
    for (const [name, query] of Object.entries(needs?.pageQueries ?? {})) props.push([name, call("f.pageQuery", lit(query))]);
    // What its uses carry beyond its inputs is kept as it was, so a renderer to come can read it without a re-import.
    if (undeclared.length > 0) {
      props.push([LEGACY, call("f.json", object([["group", lit("Legacy")]]))]);
      legacyOptions[component.name] = LEGACY;
      report.legacyOptions[component.name] = undeclared;
      count(report.rules, "undeclared options → json (Legacy)");
    }
    if (Object.keys(renamed).length > 0) mapping.renamed[component.name] = renamed;
    if (builtIn) report.components.builtInPlaceholders++;
    else report.components.registered++;
    const icon = editorIconFor(component.image);
    if (icon) icons.add(icon);
    placeholder(component.name, { ...(component.friendlyName && component.friendlyName !== component.name ? { label: component.friendlyName } : {}), group: builtIn ? "Builder" : component.hideFromInsertMenu ? "Hidden in Builder" : "Imported", icon, props, slots });
  }
  // Used but described nowhere: props from what the blocks hold.
  const described = new Set(registry.map((component) => component.name));
  const undescribed = [...Object.keys(analysis.components.unregistered), ...Object.keys(analysis.components.builtIns).filter((name) => !asBlocks[name] && name !== "Symbol")]
    .filter((name) => !described.has(name))
    .sort();
  for (const name of undescribed) {
    const options = Object.entries(analysis.componentOptions[name] ?? {}).sort(([a], [b]) => (a < b ? -1 : 1));
    const slots = options.filter(([, kinds]) => kinds.blocks && Object.keys(kinds).every((kind) => kind === "blocks" || kind === "null")).map(([option]) => option);
    // Blocks inside a use are its children: without the slot, the load would drop them.
    if ((analysis.componentChildren?.[name] ?? 0) > 0 && !slots.includes("children")) slots.push("children");
    const taken = new Set(options.map(([option]) => option));
    const props: [string, Code][] = [];
    const renamed: Record<string, string> = {};
    for (const [option, kinds] of options) {
      if (slots.includes(option)) continue;
      const seen = Object.keys(kinds).filter((kind) => kind !== "null");
      const kind = seen.length === 1 ? seen[0]! : "mixed";
      const made = { string: "text", number: "number", boolean: "boolean" }[kind] ?? "json";
      count(report.rules, `unregistered ${kind} → ${made}`);
      let prop = option;
      if (RESERVED_PROPS.has(option)) {
        prop = rename(option, taken, "Input");
        renamed[option] = prop;
      }
      props.push([prop, call(`f.${made}`)]);
    }
    if (Object.keys(renamed).length > 0) mapping.renamed[name] = renamed;
    if (BUILT_INS.has(name)) report.components.builtInPlaceholders++;
    else report.components.unregistered++;
    placeholder(name, { group: BUILT_INS.has(name) ? "Builder" : "Not registered", props, slots });
  }
  // A use of a symbol the export doesn't have is kept as a block that says so (MAP-5).
  if (analysis.symbols.missing.count > 0) {
    componentNames.add(MISSING_SYMBOL);
    mapping.components[`${MISSING_SYMBOL}`] = MISSING_SYMBOL;
    const definition = object(
      [
        ["name", lit(MISSING_SYMBOL)],
        ["mode", lit("static")],
        ["group", lit("Builder")],
        ["props", object([["symbol", call("f.text")]], true)],
      ],
      true,
    );
    componentDefs.push(call("component", call("placeholder", lit(MISSING_SYMBOL), lit([])), definition));
  }
  report.components.builtInBlocks = [...blocksUsed].sort();

  // Tokens (GEN-4).
  const palette = await paletteOf(source, config.themeColorModel ?? "theme-color");
  const ramp = (name: string) => palette[name]?.["100"];
  const highlight = Object.fromEntries(HIGHLIGHT_THEMES.map((theme) => [theme.toLowerCase(), ramp(theme === "DEFAULT" ? "yellow" : theme.toLowerCase()) ?? "#fef08a"]));
  const tokens = {
    breakpoint: { md: { $value: "768px" }, lg: { $value: "1025px" } },
    palette: Object.fromEntries(Object.entries(palette).map(([name, steps]) => [name, Object.fromEntries(Object.entries(steps).map(([step, value]) => [step, { $value: value }]))])),
    text: Object.fromEntries(Object.entries(QUILL_SIZES).map(([name, value]) => [name, { $value: value }])),
    highlight: Object.fromEntries(Object.entries(highlight).map(([name, value]) => [name, { $value: value }])),
  };
  const highlightThemes = Object.fromEntries(HIGHLIGHT_THEMES.map((theme) => [theme, `highlight.${theme.toLowerCase()}`]));
  const colorAliases = Object.fromEntries(Object.entries(config.colorAliases ?? {}).map(([value, token]): [string, string] => [value.toLowerCase(), token]).sort(([a], [b]) => (a < b ? -1 : 1)));
  // Builder's own files that didn't download stay as their addresses (MAP-1), so its CDN is one of the hosts.
  const remoteHosts = [...new Set([...Object.keys(analysis.assets.remoteHosts ?? {}), ...(analysis.assets.referencedUrls > 0 ? ["cdn.builder.io"] : [])])].sort();

  report.needsUnmatched = unmatchedNeeds(ctx);
  const table = Object.entries(report.rules).sort(([a], [b]) => (a < b ? -1 : 1));
  const width = Math.max(0, ...table.map(([rule]) => rule.length));
  const comment = [
    "/*",
    " * The field mapping applied (GEN-3), with how many fields each rule made:",
    " *",
    ...table.map(([rule, n]) => ` *   ${rule.padEnd(width)}  ${n}`),
    ...(report.overrides.length > 0 ? [" *", " * Overrides from import.config.ts:", ...report.overrides.slice().sort().map((line) => ` *   ${line}`)] : []),
    ...(report.needsUnmatched.length > 0 ? [" *", " * Data needs in import.config.ts that match no reference:", ...report.needsUnmatched.map((line) => ` *   ${line}`)] : []),
    " *",
    ` * Built-ins as blocks: ${Object.entries(asBlocks).map(([from, to]) => `${from} → ${to}`).join(", ")}; a box with no component → Box; Symbol → a fragment.`,
    ` * Every other component renders as a placeholder that shows its props.`,
    " */",
  ].join("\n");

  const builtIns = [...[...blocksUsed].filter((name) => name !== "RawHtml").sort().map((name) => raw(`starter.${name}`)), ...(blocksUsed.has("RawHtml") ? [call("rawHtmlBlock")] : [])];
  const starter = call("starterBlocks", lit({ richText: RICH_TEXT, remoteImages: true }));
  if (options.eject) {
    const parts = { exportedAt: analysis.export.generatedAt, starter, builtIns, components: componentDefs, icons: [...icons].sort(), types: [call("fragmentType"), ...typeDefs], pages: pageDefs };
    const files = ejectedFiles({ ...parts, tokens: lit(tokens), highlightThemes: lit(highlightThemes), remoteHosts: lit(remoteHosts), colorAliases: lit(colorAliases) });
    return { files: { ...files, [EJECTED_MAPPING]: `${JSON.stringify(mapping, null, 2)}\n` }, report, mapping };
  }
  const configSource = `${HEADER(analysis.export.generatedAt)}
${comment}
import { rawHtmlBlock, starterBlocks } from "@cms/blocks";
import { f, fragmentType, page, type${ctx.overrides.withNeeds ? ", withNeeds" : ""}${ctx.overrides.used ? ", type AnyField" : ""} } from "@cms/core";
import { component } from "@cms/solid";
${icons.size > 0 ? `import { ${[...icons].sort().join(", ")} } from "@cms/ui/icons";\n` : ""}import { placeholder } from "../placeholder";
${
  ctx.overrides.used
    ? `import { fields as overrides } from "../../import.config";

/** A field import.config.ts gives in place of the generated one (SAFE-11). */
const override = (at: string) => (overrides as Readonly<Record<string, { field?: AnyField }>>)[at]!.field!;
`
    : ""
}
${constant("const starter", starter)}

/** Builder's built-ins that are blocks here (GEN-2), and the raw HTML block for its custom code and embeds. */
${constant("export const builtInBlocks", array(builtIns))}

/** Every other component Builder knew, or the content used: placeholders that show their props. */
${constant("export const imported", array(componentDefs, true))}

export const components = [...builtInBlocks, ...imported];
const componentNames = components.map((each) => each.name);

${constant("export const types", array([call("fragmentType"), ...typeDefs], true))}

${constant("export const pages", array(pageDefs, true))}

${constant("export const tokens", lit(tokens))}

/** Builder's highlight themes, each drawn with a highlight token (RT-5). */
${constant("export const highlightThemes", lit(highlightThemes))}

/** The hosts the content's images by address are on: the only ones an editor may add more from (MEDIA-3). */
${constant("export const remoteHosts", lit(remoteHosts))}

/** A retired palette's colors and the tokens that replaced them, from import.config.ts (OWN-4). */
${constant("export const colorAliases: Record<string, string>", lit(colorAliases))}
`;
  const files = {
    "src/generated/config.ts": configSource,
    "src/generated/mapping.json": `${JSON.stringify(mapping, null, 2)}\n`,
  };
  return { files, report, mapping };
}
