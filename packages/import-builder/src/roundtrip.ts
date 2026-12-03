import type { CmsConfig } from "@cms/core";
import { parseFragment } from "parse5";
import { BUILT_IN_PROPS, blockId, type SymbolParams } from "./blocks";
import { ASSET_URL, WHOLE_ASSET_URL, isElement, isRecord, isReference, LOCALIZED, type BuilderElement, type BuilderEntry } from "./builder";
import type { GeneratedMapping } from "./generate";
import { colorKey } from "./palette";
import type { SiteLinks } from "./links";

export interface RoundTripContext {
  config: CmsConfig;
  mapping: GeneratedMapping;
  /** Palette tokens by their colors (lowercased). */
  palette: ReadonlyMap<string, string>;
  symbol(id: string): SymbolParams | undefined;
  /** The paths in the entry's source that a note was recorded for. */
  noted: ReadonlySet<string>;
  /** The entries its references wait for, which a note says. */
  waiting: ReadonlySet<string>;
  /** LINK-1: the site's own hosts, whose addresses are stored as its paths or entries. */
  site?: SiteLinks;
}

export interface RoundTrip {
  leaves: number;
  carried: number;
  covered: number;
  /** Each as "path: source ≠ stored". */
  differences: string[];
}

interface HtmlNode {
  nodeName: string;
  value?: string;
  childNodes?: HtmlNode[];
}
const empty = (value: unknown) => value === undefined || value === null || value === "";
const squeeze = (text: string) => text.replace(/\s+/g, "");
const htmlText = (node: HtmlNode): string => (node.nodeName === "#text" ? (node.value ?? "") : (node.childNodes ?? []).map(htmlText).join(""));
const docText = (node: unknown): string => (!isRecord(node) ? "" : typeof node.text === "string" ? node.text : Array.isArray(node.content) ? node.content.map(docText).join("") : "");
const MEDIA = new Set(["asset", "url", "alt", "width", "height"]);
const isMedia = (value: unknown): value is Record<string, unknown> => isRecord(value) && ("asset" in value || "url" in value) && Object.keys(value).every((key) => MEDIA.has(key));
const show = (value: unknown) => (value === undefined ? "nothing" : (JSON.stringify(value)?.slice(0, 60) ?? String(value)));

/** Whether a stored image or file value is the asset or the address a source value names. */
function names(source: unknown, stored: Record<string, unknown>): boolean {
  const picked = isRecord(source) ? source : undefined;
  const url = typeof source === "string" ? source.trim() : typeof picked?.url === "string" ? picked.url.trim() : "";
  if (typeof stored.asset === "string") {
    const svg = typeof picked?.svgContent === "string" ? `svg-${Bun.hash(picked.svgContent).toString(16)}` : undefined;
    return [new RegExp(ASSET_URL.source).exec(url)?.[1], picked?.id, svg].includes(stored.asset);
  }
  return url !== "" && stored.url === url;
}

/**
 * Whether a stored value is a source leaf, allowing the converter's lossless changes: a reference to its id, a number
 * or yes-or-no as text, a date as ISO, an asset's address to the image or file that names it, HTML to a document with
 * the same text, a color to its token, and an address to a link.
 */
export function same(source: unknown, stored: unknown, palette: ReadonlyMap<string, string>, site?: SiteLinks): boolean {
  if (isReference(source)) return typeof source.id === "string" && (stored === source.id || (isRecord(stored) && stored.id === source.id));
  if (source === stored) return true;
  // LINK-1: an address on the site's own hosts is stored as its path, or as a link to its page's entry; HTML with its links' hrefs so.
  if (site && typeof source === "string") {
    const expected = site.expected(source);
    if (expected && (stored === expected.path || (isRecord(stored) && ((stored.type === "external" && stored.url === expected.path) || (stored.type === "internal" && stored.ref === expected.ref))))) return true;
    if (typeof stored === "string" && source.includes("<a") && site.expectedHtml(source) === stored) return true;
  }
  if (typeof source !== "string" && typeof source !== "number") return typeof source === "boolean" && String(source) === stored;
  // FILES-3: a Builder file's address kept as text, or as a link, is stored as the file's address in the library.
  if (typeof source === "string") {
    const asset = WHOLE_ASSET_URL.exec(source.trim())?.[1];
    const kept = typeof stored === "string" ? stored : isRecord(stored) && stored.type === "external" && typeof stored.url === "string" ? stored.url : undefined;
    if (asset && kept?.startsWith("/") && kept.split("/").includes(asset)) return true;
  }
  if (typeof stored === "string" || typeof stored === "number" || typeof stored === "boolean") {
    if (String(source) === String(stored) || (typeof stored === "number" && String(source).trim() !== "" && Number(source) === stored)) return true;
    const date = new Date(source);
    if (typeof stored !== "string" || Number.isNaN(date.getTime()) || !/^\d{4}-\d\d-\d\d/.test(stored)) return false;
    // A day is the instant's ISO day; a time is the same instant in any of its written forms ("+00:00" or "Z").
    return date.toISOString().startsWith(stored) || (stored.includes("T") && new Date(stored).getTime() === date.getTime());
  }
  if (typeof source !== "string" || !isRecord(stored)) return false;
  if (stored.type === "doc") return squeeze(htmlText(parseFragment(source) as unknown as HtmlNode)) === squeeze(docText(stored));
  if (stored.type === "external") return stored.url === source;
  if ("token" in stored || "raw" in stored) return stored.raw === source.trim() || (typeof stored.token === "string" && palette.get(colorKey(source)) === stored.token);
  return isMedia(stored) && names(source, stored);
}

/**
 * TEST-5: one source entry, leaf by leaf, against what storage holds for it. A model key is at its field, a block by
 * its id anywhere in the stored tree, and an option at its prop or in the Legacy prop. A leaf that isn't carried must
 * be covered by a note for its path, or one around it.
 */
export function compareWithSource(model: string, entry: BuilderEntry, stored: Record<string, unknown> | undefined, ctx: RoundTripContext): RoundTrip {
  const result: RoundTrip = { leaves: 0, carried: 0, covered: 0, differences: [] };
  const blocks = new Map<string, Record<string, unknown>>();
  const collect = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(collect);
    else if (isRecord(value)) {
      if (typeof value.id === "string" && typeof value.type === "string" && isRecord(value.props)) blocks.set(value.id, value);
      Object.values(value).forEach(collect);
    }
  };
  collect(stored);
  const noted = (path: string) => [...ctx.noted].some((at) => path === at || (path.startsWith(at) && (path[at.length] === "." || path[at.length] === "[")));
  const leaf = (path: string, carried: boolean, covered: boolean, source: unknown, got: unknown) => {
    result.leaves++;
    if (carried) result.carried++;
    else if (covered) result.covered++;
    else result.differences.push(`${path}: ${show(source)} ≠ ${show(got)}`);
  };
  // What storage holds as it was (a Legacy value): every leaf in it is carried.
  const carry = (value: unknown): void => {
    if (empty(value)) return;
    if (Array.isArray(value)) value.forEach(carry);
    else if (isRecord(value) && !isReference(value)) Object.values(value).forEach(carry);
    else {
      result.leaves++;
      result.carried++;
    }
  };
  const compare = (source: unknown, got: unknown, path: string, inherited: boolean): void => {
    if (empty(source)) return;
    if (got !== undefined && Bun.deepEquals(source, got)) return carry(source);
    const covered = inherited || noted(path);
    if (isElement(source)) return block(source, covered);
    if (isRecord(source) && source["@type"] === LOCALIZED) return compare(source.Default, got, path, covered);
    if (Array.isArray(source)) {
      // A list's items by place; a plain value or a reference anywhere in the list, which may have dropped or reordered some.
      for (const [index, item] of source.entries()) {
        const at = Array.isArray(got) ? (isRecord(item) && !isReference(item)) || Array.isArray(item) ? got[index] : (got.find((each) => same(item, each, ctx.palette, ctx.site)) ?? got[index]) : undefined;
        compare(item, at, `${path}[${index}]`, covered);
      }
      return;
    }
    if (isRecord(source) && !isReference(source)) {
      if (isMedia(got) && names(source, got)) return leaf(path, true, covered, source, got);
      for (const [key, inner] of Object.entries(source)) compare(inner, isRecord(got) ? got[key] : undefined, `${path}.${key}`, covered);
      return;
    }
    const reference = isReference(source) ? source.id : undefined;
    leaf(path, same(source, got, ctx.palette, ctx.site), covered || (typeof reference === "string" && ctx.waiting.has(reference)), reference ?? source, got);
  };
  const block = (element: BuilderElement, inherited: boolean): void => {
    const id = blockId(element);
    // Builder's tracking pixel is no content.
    if (id.startsWith("builder-pixel")) return;
    const got = blocks.get(id);
    const covered = inherited || noted(id);
    const name = element.component?.name ?? "";
    leaf(id, got !== undefined, covered, name || "Box", got?.type);
    const options = element.component?.options ?? {};
    const props = isRecord(got?.props) ? got.props : {};
    compare(element.children, undefined, `${id}.children`, covered);
    if (name === "Symbol") {
      const symbol = isRecord(options.symbol) ? options.symbol : {};
      const overrides = props.overrides as Record<string, { props: Record<string, unknown> }> | undefined;
      const bound = typeof symbol.entry === "string" ? ctx.symbol(symbol.entry)?.byState : undefined;
      for (const [key, value] of Object.entries(options)) if (key !== "symbol") compare(value, undefined, `${id}.${key}`, covered);
      for (const [key, value] of Object.entries(symbol)) {
        const path = `${id}.symbol.${key}`;
        if (key === "entry") compare(value, props.fragment ?? props.symbol, path, covered);
        else if (key === "data" && isRecord(value)) {
          for (const [state, given] of Object.entries(value)) compare(given, (bound?.get(state) ?? []).map((param) => overrides?.[param.block]?.props[param.prop]).find((each) => each !== undefined), `${path}.${state}`, covered);
        } else compare(value, undefined, path, covered);
      }
      return;
    }
    // Columns' columns are its boxes, found by their blocks' ids; each column's width is its place in widths, and where
    // the row stacks is stackAt (HOME-2).
    if (name === "Columns" && Array.isArray(options.columns)) {
      const widths = Array.isArray(props.widths) ? props.widths : [];
      for (const [index, column] of (options.columns as Record<string, unknown>[]).entries()) {
        for (const [key, value] of Object.entries(isRecord(column) ? column : {})) compare(value, key === "width" ? widths[index] : undefined, `${id}.columns[${index}].${key}`, covered);
      }
      for (const [key, value] of Object.entries(options)) if (key !== "columns") compare(value, key === "stackColumnsAt" ? props.stackAt : props[key], `${id}.${key}`, covered);
      return;
    }
    const builtIn = ctx.mapping.components[name] === name ? undefined : BUILT_IN_PROPS[name];
    const def = ctx.config.components.get(ctx.mapping.components[name] ?? "");
    for (const [key, value] of Object.entries(options)) {
      const prop = builtIn ? builtIn[key] : (ctx.mapping.renamed[name]?.[key] ?? key);
      // A slot's blocks, and a column's, are found by their ids.
      compare(value, def && prop !== undefined && prop in def.props ? props[prop] : undefined, `${id}.${key}`, covered);
    }
  };
  const renamed = ctx.mapping.renamed[model] ?? {};
  const fragment = ctx.mapping.models[model] === "fragment";
  for (const [key, value] of Object.entries(entry.data ?? {})) compare(value, fragment && key !== "blocks" ? undefined : stored?.[renamed[key] ?? key], key, false);
  return result;
}
