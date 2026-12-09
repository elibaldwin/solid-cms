import { choicesFromOf, dayAsSiteMidnight, fieldsOf, isFileField, isImageField, isRef, itemOf, type AnyField, type CmsConfig } from "@cms/core";
import type { ImportEntry } from "@cms/core/server";
import { isCssColor } from "@cms/core/color";
import type { SiteLinks } from "./links";
import { ASSET_URL, WHOLE_ASSET_URL, builderOptions, isElement, isRecord, isReference, LOCALIZED, REFERENCE, normalizePath, urlPathOf, type BuilderEntry, type BuilderModel, referencesIn } from "./builder";
import type { GeneratedMapping } from "./generate";
import { colorKey } from "./palette";
import type { IssueKind } from "./report";

/** What the transform can't carry over, counted by kind, with sample ids (IMP-3). */
export interface Notes {
  /** `at` is the entry and the path in its source the note is about, which the round trip counts as explained (TEST-5). */
  add(key: string, kind: IssueKind, about: string, sample: string, at?: NoteAt): void;
}
export interface NoteAt {
  entry: string;
  path: string;
}

/** An image that exists only inside the content: a picker's copy of an asset, with its SVG. It becomes a library asset. */
export interface InlineAsset {
  id: string;
  name: string;
  svg: string;
}

export interface TransformContext {
  /** IMP-7: the entry kept in place of one merged into it. */
  mergedInto?: (id: string) => string | undefined;
  /** SEO-1: models that are only a field group (ImportConfig's fieldGroups). */
  fieldGroups?: readonly string[];
  /** SEO-3, SEO-4: fields filled from others (ImportConfig's fold). */
  fold?: import("./config").ImportConfig["fold"];
  /** DUR-1: what blocks leave empty, filled by the app (ImportConfig's fill). */
  fill?: import("./config").ImportConfig["fill"];
  /** AUDIT-3: renamed choices (ImportConfig's renamedValues). */
  renamedValues?: import("./config").ImportConfig["renamedValues"];
  /** LINK-1: the site's own hosts, whose links become the site's paths, or links to their entries. */
  site?: SiteLinks;
  config: CmsConfig;
  mapping: GeneratedMapping;
  /** Whether an entry can be referenced now: it is loaded, or is in this load. */
  available(id: string): boolean;
  /** Whether the export has the entry at all. One it has that isn't available yet is waited for, not lost. */
  exists(id: string): boolean;
  /** UMODEL-6: whether an entry is of a model the import discards, by its id or the model a reference names. */
  discarded?(id: string, model?: string): boolean;
  /** MAP-7: the imported page at a path, and the model an entry is of, for links that should have been references. */
  pages?: { at(path: string): { id: string; model: string } | undefined; model(id: string): string | undefined };
  /** Builder asset ids that are library assets. */
  assets: ReadonlySet<string>;
  /** Those assets' own addresses in the library, for a Builder file's address kept as text (FILES-3). */
  assetUrls?: ReadonlyMap<string, string>;
  /** Palette colors, by `colorKey`, to their tokens. */
  palette: ReadonlyMap<string, string>;
  dangling: "null" | "stub";
  /** Whether images found inside the content can become assets: there is a library to put them in. */
  inlineAssets: boolean;
  notes: Notes;
  /** MAP-2: elements to blocks. */
  blocks?: (elements: unknown[], scope: Scope) => unknown[];
  /** Rich text, once MAP-4 is in: HTML to a document. */
  richText?: (html: string, field: AnyField, at: { entry: string; model: string; path: string }) => unknown;
  /** Page fields filled from a block of the page, by page type (ImportConfig's fromBlocks). */
  fromBlocks?: Readonly<Record<string, Readonly<Record<string, import("./config").FromBlock>>>>;
}

/** Fills blocks, and the blocks in their slots, by component (ImportConfig's fill); says each path it filled. */
export function fillBlocks(blocks: unknown, fill: NonNullable<TransformContext["fill"]>, filled: (component: string, path: string) => void): void {
  for (const block of Array.isArray(blocks) ? blocks : []) {
    if (!isRecord(block)) continue;
    const fn = typeof block.type === "string" ? fill[block.type] : undefined;
    const done = fn && isRecord(block.props) ? fn(block.props, builderOptions.get(block.props) ?? {}) : undefined;
    if (done) {
      block.props = done.props;
      for (const path of done.filled) filled(block.type as string, path);
    }
    for (const children of Object.values(isRecord(block.slots) ? block.slots : {})) fillBlocks(children, fill, filled);
  }
}

/** The first value of a component's prop among blocks, in reading order: a block's own, then those inside it. */
export function firstPropOf(blocks: unknown, component: string | readonly string[], prop: string): unknown {
  const wanted = typeof component === "string" ? [component] : component;
  for (const block of Array.isArray(blocks) ? blocks : []) {
    if (!isRecord(block)) continue;
    const props = isRecord(block.props) ? block.props : {};
    if (typeof block.type === "string" && wanted.includes(block.type)) {
      if (prop === "$component") return block.type;
      if (props[prop] !== undefined && props[prop] !== null && props[prop] !== "") return props[prop];
    }
    for (const children of Object.values(isRecord(block.slots) ? block.slots : {})) {
      const found = firstPropOf(children, component, prop);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/** The block tree without blocks of the given components, each said as it goes. */
export function withoutBlocks(blocks: unknown, components: ReadonlySet<string>, said: (component: string, styled: boolean, id: string | undefined) => void): unknown {
  if (!Array.isArray(blocks)) return blocks;
  return blocks.flatMap((block) => {
    if (!isRecord(block)) return [block];
    if (typeof block.type === "string" && components.has(block.type)) {
      said(block.type, isRecord(block.styles) && Object.keys(block.styles).length > 0, typeof block.id === "string" ? block.id : undefined);
      return [];
    }
    if (!isRecord(block.slots)) return [block];
    return [{ ...block, slots: Object.fromEntries(Object.entries(block.slots).map(([slot, children]) => [slot, withoutBlocks(children, components, said)])) }];
  });
}

export interface Transformed {
  entry: ImportEntry;
  /** Entries the export has that this one points at and that aren't loaded yet: its references to them wait. */
  waiting: string[];
  /** Entries the export doesn't have, to be made as stubs (`--dangling=stub`). */
  stubs: { id: string; model: string }[];
  /** Images found inside the content, to put in the library first. */
  inlineAssets: InlineAsset[];
}

/** Keys that hold a page's own code, never content (MAP-6). */
const PAGE_CODE = ["cssCode", "jsCode", "tsCode", "httpRequests", "customFonts"];

const unwrap = (value: unknown): unknown => (isRecord(value) && value["@type"] === LOCALIZED ? unwrap(value.Default) : value);
const dateOf = (value: unknown): Date | undefined => {
  const date = typeof value === "number" || (typeof value === "string" && value.trim() !== "") ? new Date(value) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
};

/** JSON as Builder held it, without what it copied into references: a reference is its id and model. */
function cleanJson(value: unknown): unknown {
  const plain = unwrap(value);
  if (isReference(plain)) return { "@type": REFERENCE, id: plain.id, model: plain.model };
  if (Array.isArray(plain)) return plain.map(cleanJson);
  if (isRecord(plain)) return Object.fromEntries(Object.entries(plain).map(([key, inner]) => [key, cleanJson(inner)]));
  return plain;
}

/** What converting one entry gathers besides its values. */
export interface Scope {
  entry: string;
  model: string;
  /** The anchors given so far in this entry: an anchor names one block of a page. */
  anchors?: Set<string>;
  waiting: Set<string>;
  stubs: Transformed["stubs"];
  inlineAssets: InlineAsset[];
}
export const newScope = (entry: string, model: string): Scope => ({ entry, model, waiting: new Set(), stubs: [], inlineAssets: [] });

/**
 * Whether a text field holds an address to rewrite (LINK-1, LINK-2): a field named for a link ("url", "ctaUrl",
 * "linkHref"), not one for an image, a file, a video, an embed or share metadata, and not a page's own address.
 */
export function holdsAddress(path: string): boolean {
  if (path === "url") return false;
  const name = path.split(/[./]/).pop()!.replace(/\[\d+\]$/, "");
  return /(^|[a-z])(url|link|href)$/i.test(name) && !/canonical|^og|share|image|img|thumbnail|logo|icon|src|video|file|asset|embed|remote|json/i.test(name);
}

/** MAP-1's rules for one value, for an entry's fields and a block's props alike. */
export function makeConverter(ctx: TransformContext, scope: Scope) {
  const { waiting, stubs, inlineAssets } = scope;
  const at = (path: string) => `${scope.entry} ${scope.model}.${path}`;
  const where = (path: string): NoteAt => ({ entry: scope.entry, path });
  const lose = (key: string, about: string, path: string) => ctx.notes.add(key, "lossy", about, at(path), where(path));
  const renamed = (value: string, choices: readonly string[], path: string) => {
    const next = ctx.renamedValues?.[value];
    if (next === undefined || choices.includes(value) || !choices.includes(next)) return value;
    ctx.notes.add("value.renamed", "folded", "choices the site has renamed, stored by their new name", at(path), where(path));
    return next;
  };

  /** A link field's address: an internal link to its page's entry, or its path, where it is on the site's hosts (LINK-1). */
  const link = (address: string): unknown => {
    const rewritten = ctx.site?.link(address);
    if (!rewritten) return { type: "external", url: address.trim() };
    if (rewritten.type === "internal" && !ctx.available(rewritten.ref)) {
      // Its page isn't loaded yet: the link waits for it, as a reference does.
      if (ctx.exists(rewritten.ref)) waiting.add(rewritten.ref);
      return undefined;
    }
    return rewritten;
  };
  const value = (field: AnyField, given: unknown, path: string): unknown => {
    const raw = unwrap(given);
    if (raw === undefined || raw === null || raw === "") return undefined;
    if (isRef(field) && field.kind === "ref") {
      let id: string | undefined = isReference(raw) ? (typeof raw.id === "string" ? raw.id : undefined) : typeof raw === "string" ? raw : undefined;
      // MAP-7: a pointer that stands for a reference, a copy of a page's fields, or a page's path, as a reference.
      const pointer = () => ctx.notes.add("reference.from-pointer", "lossy", "pointers, copies and paths that stood for references, now references", at(path), where(path));
      if (!isReference(raw) && isRecord(raw)) {
        if (typeof raw.id === "string" && raw.id !== "") {
          id = raw.id;
          pointer();
        } else if (typeof raw.url === "string") id = raw.url;
      }
      if (typeof id === "string" && id.startsWith("/") && ctx.pages) {
        const page = ctx.pages.at(normalizePath(id));
        if (!page) return void ctx.notes.add("reference.path-unmatched", "dangling", "paths in reference fields that name no imported page, left out", `${at(path)}: ${id}`, where(path));
        id = page.id;
        pointer();
      }
      if (typeof id !== "string" || id === "") return undefined;
      id = ctx.mergedInto?.(id) ?? id;
      if (ctx.discarded?.(id, isReference(raw) && typeof raw.model === "string" ? raw.model : undefined)) return void ctx.notes.add("reference.discarded", "lossy", "references to entries of discarded models, dropped", at(path), where(path));
      const model = ctx.pages?.model(id);
      const targets = (field as unknown as { targets: readonly string[] }).targets;
      if (model && !targets.includes(ctx.mapping.models[model] ?? model)) return void ctx.notes.add("reference.wrong-type", "lossy", "references to an entry of a type the field doesn't take, left out", at(path), where(path));
      if (ctx.available(id)) return id;
      if (ctx.exists(id)) {
        waiting.add(id);
        return undefined;
      }
      ctx.notes.add("reference.dangling", "dangling", ctx.dangling === "stub" ? "references to entries the export doesn't have, pointed at stubs" : "references to entries the export doesn't have, set to nothing", at(path), where(path));
      if (ctx.dangling !== "stub") return undefined;
      stubs.push({ id, model: isReference(raw) && typeof raw.model === "string" ? raw.model : "" });
      return id;
    }
    if (isRef(field) && field.kind === "refs") {
      // A list of references: each as a reference is, the same entry once (SAFE-12's lists of references inside JSON).
      const single = { ...field, kind: "ref" } as AnyField;
      const ids = (Array.isArray(raw) ? raw : [raw]).map((item, index) => value(single, item, `${path}[${index}]`)).filter((id): id is string => typeof id === "string");
      return ids.length > 0 ? [...new Set(ids)] : undefined;
    }
    if (isImageField(field) || isFileField(field)) return media(raw, path);
    switch (field.kind) {
      case "text":
        // FILES-3: a Builder file's address, as the file's address in the library where it came.
        if (typeof raw === "string" && WHOLE_ASSET_URL.test(raw.trim())) return address(raw, path);
        // LINK-1: a text field that holds an address, as the site's path where it is on the site's hosts.
        // A text field that holds HTML (an explainer's methodology) has its links' hrefs so too.
        if (typeof raw === "string") return !ctx.site ? raw : holdsAddress(path) ? ctx.site.path(raw) : /<a\b/i.test(raw) ? ctx.site.html(raw) : raw;
        if (typeof raw === "number" || typeof raw === "boolean") return String(raw);
        return void lose("value.not-text", "values that aren't text in text fields, left out", path);
      case "number": {
        const number = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : Number.NaN;
        return Number.isFinite(number) ? number : void lose("value.not-a-number", "values that aren't numbers in number fields, left out", path);
      }
      case "boolean":
        if (typeof raw === "boolean") return raw;
        if (raw === "true" || raw === "false") return raw === "true";
        return void lose("value.not-boolean", "values that aren't yes or no in yes-or-no fields, left out", path);
      case "date":
      case "datetime": {
        const date = dateOf(raw);
        if (!date) return void lose("value.not-a-date", "values that aren't dates in date fields, left out", path);
        if (field.kind === "date") return date.toISOString().slice(0, 10);
        // TZ-3: a day picked in a mainland US zone is that day's midnight in the site's.
        const moved = dayAsSiteMidnight(date.toISOString(), ctx.config.site.timeZone);
        if (moved !== date.toISOString()) ctx.notes.add("value.datetime-day", "folded", "dates and times that are a day someone picked, stored as midnight in the site's zone (TZ-3)", at(path), where(path));
        return moved;
      }
      case "select": {
        if (choicesFromOf(field)) return typeof raw === "string" && raw.trim() !== "" ? raw.trim() : undefined;
        const choices = (field as unknown as { choices: readonly string[] }).choices;
        if (raw === null || raw === undefined || String(raw).trim() === "") return undefined;
        const chosen = renamed(String(raw), choices, path);
        // AUDIT-3: one not on the list is kept and said, never dropped.
        if (!choices.includes(chosen)) ctx.notes.add("value.not-a-choice-kept", "legacy", "values that aren't one of a field's choices, kept: a save refuses the entry until the field offers them", at(path), where(path));
        return chosen;
      }
      case "multiSelect": {
        // A list, one value, or several in one string ("tech-and-ai, gov-partners"), each once.
        const list = [...new Set((Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(",") : [raw]).map((each) => String(each).trim()).filter(Boolean))];
        // Choices taken from other fields' entries change with them: what is stored is kept as it is (INPUT-1).
        if (choicesFromOf(field)) return list.length > 0 ? list : undefined;
        const choices = (field as unknown as { choices: readonly string[] }).choices;
        const named = [...new Set(list.map((each) => renamed(each, choices, path)))];
        const off = named.filter((each) => !choices.includes(each));
        // One not on the list is kept and said, for someone to add to the field's choices.
        if (off.length > 0) ctx.notes.add("value.not-a-choice-kept", "legacy", "values that aren't one of a field's choices, kept: a save refuses the entry until the field offers them", at(path), where(path));
        const kept = [...choices.filter((choice) => named.includes(choice)), ...off];
        return kept.length > 0 ? kept : undefined;
      }
      case "color": {
        if (typeof raw !== "string") return void lose("value.not-a-color", "values that aren't colors in color fields, left out", path);
        const token = ctx.palette.get(colorKey(raw));
        if (token) return { token };
        return isCssColor(raw.trim()) ? { raw: raw.trim() } : void lose("value.not-a-color", "values that aren't colors in color fields, left out", path);
      }
      case "link":
        // A link Builder kept as its address, as Builder's own button does; a Builder file's, as its library address.
        if (typeof raw === "string") return link(WHOLE_ASSET_URL.test(raw.trim()) ? address(raw, path) : raw);
        if (isRecord(raw) && raw.type === "external" && typeof raw.url === "string") return link(raw.url);
        return isRecord(raw) && raw.type === "internal" ? raw : void lose("value.not-a-link", "values that aren't links in link fields, left out", path);
      case "json":
        return cleanJson(addresses(raw, path));
      case "richText":
        if (typeof raw !== "string") return isRecord(raw) && raw.type === "doc" ? raw : void lose("value.not-rich-text", "rich text that is neither HTML nor a document, left out", path);
        if (!ctx.richText) return void lose("richtext.waiting", "rich text left out until MAP-4 converts Quill's HTML", path);
        return ctx.richText(raw, field, { entry: scope.entry, model: scope.model, path });
      case "blocks":
        if (!Array.isArray(raw)) return undefined;
        if (!ctx.blocks) return raw.some(isElement) ? void lose("blocks.waiting", "blocks left out until MAP-2 converts Builder's elements", path) : undefined;
        return ctx.blocks(raw, scope);
    }
    const item = itemOf(field);
    if (item && field.kind === "array") {
      if (!Array.isArray(raw)) return void lose("value.not-a-list", "values that aren't lists in list fields, left out", path);
      const items = raw.map((each, index) => value(item, each, `${path}[${index}]`)).filter((each) => each !== undefined);
      return items.length > 0 ? items : undefined;
    }
    const nested = fieldsOf(field);
    if (nested) {
      if (!isRecord(raw)) return void lose("value.not-an-object", "values that aren't objects in object fields, left out", path);
      const out: Record<string, unknown> = {};
      for (const [name, inner] of Object.entries(nested)) {
        const next = value(inner, raw[name], `${path}.${name}`);
        if (next !== undefined) out[name] = next;
      }
      for (const key of Object.keys(raw)) if (!(key in nested) && raw[key] !== undefined && raw[key] !== null && raw[key] !== "") ctx.notes.add("field.undeclared-inner", "legacy", "keys inside objects that the schema doesn't declare, left out", at(`${path}.${key}`), where(`${path}.${key}`));
      return Object.keys(out).length > 0 ? out : undefined;
    }
    return cleanJson(raw);
  };

  /** An image or file: a library asset when Builder's file came, an address when it didn't or lives elsewhere, or an SVG made an asset. */
  const media = (raw: unknown, path: string): unknown => {
    const picked = isRecord(raw) ? raw : undefined;
    if (picked && typeof picked.svgContent === "string" && picked.svgContent.trim().startsWith("<svg")) {
      const id = typeof picked.id === "string" && /^[0-9a-f]{32}$/.test(picked.id) ? picked.id : undefined;
      if (id && ctx.assets.has(id)) return { asset: id };
      if (!ctx.inlineAssets) return void lose("asset.inline-skipped", "inline SVG images left out, with no library to put them in", path);
      const made = id ?? `svg-${Bun.hash(picked.svgContent).toString(16)}`;
      inlineAssets.push({ id: made, name: typeof picked.name === "string" && picked.name ? picked.name : `${made}.svg`, svg: picked.svgContent });
      return { asset: made };
    }
    const url = typeof raw === "string" ? raw.trim() : picked && typeof picked.url === "string" ? picked.url.trim() : undefined;
    if (!url) return void lose("value.not-a-file", "values that aren't files in file fields, left out", path);
    const asset = new RegExp(ASSET_URL.source).exec(url)?.[1];
    if (asset && ctx.assets.has(asset)) return { asset };
    if (/^https?:\/\//i.test(url)) {
      if (asset) lose("asset.kept-as-address", "Builder files that didn't download, kept as their addresses", path);
      return { url };
    }
    return void lose("value.not-a-file", "values that aren't files in file fields, left out", path);
  };

  /** Stored HTML with each link's href on the site's hosts as the site's path (LINK-1). */
  const html = (text: string) => (ctx.site ? ctx.site.html(text) : text);
  /**
   * A Builder file's address kept as text, in a JSON value or an option kept as it was: the file's address in the
   * library where it came, and the Builder address where it didn't, counted with the files kept as addresses (FILES-3).
   */
  const address = (text: string, path: string): string => {
    const asset = WHOLE_ASSET_URL.exec(text.trim())?.[1];
    if (!asset) return text;
    const url = ctx.assetUrls?.get(asset);
    if (url) return url;
    lose("asset.kept-as-address", "Builder files that didn't download, kept as their addresses", path);
    return text;
  };
  const addresses = (raw: unknown, path: string): unknown => {
    if (typeof raw === "string") return address(raw, path);
    if (Array.isArray(raw)) return raw.map((each, index) => addresses(each, `${path}[${index}]`));
    if (isRecord(raw)) return Object.fromEntries(Object.entries(raw).map(([key, each]) => [key, addresses(each, `${path}.${key}`)]));
    return raw;
  };
  return { value, media, lose, html, addresses };
}
export type Converter = ReturnType<typeof makeConverter>;

/**
 * MAP-1: one Builder entry as a CMS entry of its generated type. Values are coerced to their fields; references become
 * ids, with nothing Builder copied into them; asset URLs become library assets when the file came, and addresses when
 * it didn't; dates become dates. What doesn't fit is left out, and said.
 */
const holds = (value: unknown) => value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0);
/** A value at a dotted path in an entry's data. */
const valueAt = (data: Record<string, unknown>, path: string) => path.split(".").reduce<unknown>((value, key) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined), data);

export function transformEntry(model: BuilderModel, entry: BuilderEntry, ctx: TransformContext): Transformed | undefined {
  if (ctx.fieldGroups?.includes(model.name)) {
    ctx.notes.add(`model.field-group.${model.name}`, "unmapped", `entries of "${model.name}", a model that is only a field group, not loaded`, entry.id);
    return undefined;
  }
  const type = ctx.mapping.models[model.name];
  const def = type ? ctx.config.types.get(type) : undefined;
  if (!type || !def) {
    ctx.notes.add(`model.unmapped.${model.name}`, "unmapped", `entries of "${model.name}", which the schema has no type for`, entry.id);
    return undefined;
  }
  const scope = newScope(entry.id, model.name);
  const pageAddress = ctx.config.pages.has(type) ? urlPathOf(entry) ?? (typeof entry.data?.url === "string" && entry.data.url.startsWith("/") ? entry.data.url : undefined) : undefined;
  ctx.site?.begin(entry.id, pageAddress === undefined ? undefined : normalizePath(pageAddress));
  const { value } = makeConverter(ctx, scope);
  const { waiting, stubs, inlineAssets } = scope;
  const at = (path: string) => `${entry.id} ${model.name}.${path}`;
  const renamed = Object.fromEntries(Object.entries(ctx.mapping.renamed[model.name] ?? {}).map(([builder, cms]) => [cms, builder]));
  const isPage = ctx.config.pages.has(type);
  const data: Record<string, unknown> = {};
  const source = entry.data ?? {};
  const used = new Set<string>(["blocks"]);
  const fold = ctx.fold?.[model.name];
  for (const [name, field] of Object.entries(def.fields)) {
    if (fold?.fields[name]) continue;
    if (isPage && name === "path") {
      const given = urlPathOf(entry) ?? (typeof source.url === "string" && source.url.startsWith("/") ? source.url : undefined);
      // An address with a trailing slash or an empty part is the same page without them; a page with none gets one of its own.
      const path = given === undefined ? undefined : normalizePath(given);
      if (given !== undefined && path !== given) ctx.notes.add("path.normalized", "path", "paths with a trailing slash or an empty part, written without them", `${entry.id}: ${given} → ${path}`);
      if (path === undefined) ctx.notes.add("path.missing", "path", "pages with no address in the export, given one by their id", entry.id);
      data.path = path ?? `/${model.name}/${entry.id}`;
      continue;
    }
    // A list of the references inside a JSON field is read from that field (SAFE-12).
    const inJson = ctx.mapping.jsonRefs?.[model.name]?.[name];
    const key = inJson ?? renamed[name] ?? name;
    used.add(key);
    const next = value(field, inJson ? referencesIn(source[key]) : source[key], key);
    if (next !== undefined) data[name] = next;
  }
  // SEO-3, SEO-4: a field filled from others, the first source that holds a value; the rest said as the same or not.
  for (const [name, rule] of Object.entries(fold?.fields ?? {})) {
    const field = def.fields[name];
    for (const from of rule.from) used.add(from.split(".")[0]!);
    if (!field) continue;
    const held: { from: string; raw: unknown }[] = [];
    for (const from of rule.from) {
      let raw = valueAt(source, from);
      if (rule.each && Array.isArray(raw)) raw = raw.map((item) => (item && typeof item === "object" ? (item as Record<string, unknown>)[rule.each!] : undefined)).filter(holds);
      if (rule.not && typeof raw === "boolean") raw = !raw;
      if (holds(raw)) held.push({ from, raw });
    }
    const first = held[0];
    if (!first) continue;
    const next = value(field, first.raw, first.from);
    if (next !== undefined) data[name] = next;
    // A switch left at its default is said apart, so the count of values carried is the count set.
    if (typeof first.raw === "boolean" && first.raw === false) ctx.notes.add(`fold.default.${model.name}.${name}.${first.from}`, "folded", `values of "${model.name}.${first.from}" that leave ${name} off`, entry.id, { entry: entry.id, path: first.from });
    else ctx.notes.add(`fold.${model.name}.${name}.${first.from}`, "folded", `values of "${model.name}.${first.from}", stored as ${name}`, entry.id, { entry: entry.id, path: first.from });
    for (const other of held.slice(1)) {
      const same = JSON.stringify(other.raw) === JSON.stringify(first.raw);
      ctx.notes.add(
        `fold.${same ? "same" : "differs"}.${model.name}.${name}.${other.from}`,
        "folded",
        same ? `values of "${model.name}.${other.from}" the same as ${first.from}'s, which ${name} keeps` : `values of "${model.name}.${other.from}" that differ from ${first.from}'s, which ${name} keeps`,
        same ? entry.id : `${entry.id}${pageAddress ? ` ${pageAddress}` : ""}: kept ${JSON.stringify(first.raw).slice(0, 80)} over ${JSON.stringify(other.raw).slice(0, 80)}`,
        { entry: entry.id, path: other.from },
      );
    }
  }
  for (const path of fold?.counted ?? []) {
    if (holds(valueAt(source, path))) ctx.notes.add(`fold.counted.${model.name}.${path}`, "lossy", `values of "${model.name}.${path}", which no field keeps`, entry.id, { entry: entry.id, path });
  }
  // DUR-1: what a block leaves empty, filled by the app from what it keeps of another system.
  if (ctx.fill) fillBlocks(data.blocks, ctx.fill, (component, path) => ctx.notes.add(`filled.${component}.${path}`, "filled", `${component} blocks whose "${path}" was empty, filled by the app`, entry.id));
  // A field the page's lists read, kept in a block of the page: taken from the first such block (fromBlocks).
  const lifted = new Set<string>();
  for (const [name, from] of Object.entries(ctx.fromBlocks?.[type] ?? {})) {
    if (!(name in def.fields)) continue;
    if (from.lift) for (const component of typeof from.component === "string" ? [from.component] : from.component) lifted.add(component);
    if (data[name] !== undefined) continue;
    const found = firstPropOf(data.blocks, from.component, from.prop);
    if (found !== undefined) data[name] = from.values?.[String(found)] ?? found;
  }
  if (lifted.size > 0) {
    data.blocks = withoutBlocks(data.blocks, lifted, (component, styled, id) => {
      ctx.notes.add(`lifted.${component}`, "folded", `${component} blocks, left out: their values are the page's fields`, entry.id, id === undefined ? undefined : { entry: entry.id, path: id });
      if (styled) ctx.notes.add(`lifted.styles.${component}`, "lossy", `${component} blocks left out with stored styles`, entry.id);
    });
  }
  for (const key of PAGE_CODE) if (source[key] !== undefined && source[key] !== null && source[key] !== "" && !(key in def.fields)) ctx.notes.add("page-code.dropped", "lossy", "page-level code (CSS, scripts, requests, fonts), dropped", at(key), { entry: entry.id, path: key });
  // UMODEL-6: a reference to a discarded entry is dropped with the field that held it, and counted as such.
  for (const key of Object.keys(source)) {
    const raw = unwrap(source[key]);
    if (used.has(key) || !isReference(raw) || typeof raw.id !== "string" || !ctx.discarded?.(raw.id, typeof raw.model === "string" ? raw.model : undefined)) continue;
    used.add(key);
    ctx.notes.add("reference.discarded", "lossy", "references to entries of discarded models, dropped", at(key), { entry: entry.id, path: key });
  }
  for (const key of Object.keys(source)) if (!used.has(key) && !PAGE_CODE.includes(key) && source[key] !== undefined && source[key] !== null) ctx.notes.add(`field.dropped.${model.name}.${key}`, "legacy", `values of "${model.name}.${key}", which the schema doesn't keep`, entry.id, { entry: entry.id, path: key });
  if (entry.variations && Object.keys(entry.variations).length > 0) ctx.notes.add("variations.dropped", "lossy", "A/B variations, dropped (the default is imported)", entry.id);
  return {
    entry: {
      id: entry.id,
      type,
      data,
      published: entry.published === "published",
      ...(entry.createdDate !== undefined ? { createdAt: entry.createdDate } : {}),
      // Some entries were never updated: their last change is their creation, which keeps a re-run from rewriting them.
      ...((entry.lastUpdated ?? entry.createdDate) !== undefined ? { updatedAt: (entry.lastUpdated ?? entry.createdDate)! } : {}),
      ...(entry.firstPublished !== undefined ? { publishedAt: entry.firstPublished } : {}),
    },
    waiting: [...waiting].sort(),
    stubs,
    inlineAssets,
  };
}
