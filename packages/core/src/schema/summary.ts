import { ASSET_TYPE } from "./fields";
import type { TypeDef } from "./types";

/** Which text field names a type's entries, and which gives their second line (CHOOSE-4). */
export interface SummaryFields {
  label: string;
  detail?: string;
}

const NAMING = ["title", "name", "label", "headline", "question"];
const NEVER = new Set(["url", "mime", "path"]);
// HTML's own elements only, so a title that mentions <tags> is still text (SCHED-8).
const TAG = /<\/?(a|abbr|b|blockquote|br|cite|code|del|div|em|h[1-6]|hr|i|img|ins|li|mark|ol|p|pre|q|s|small|span|strong|sub|sup|table|tbody|td|th|thead|tr|u|ul)(\s[^>]*)?\/?>/i;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export const holdsMarkup = (value: string): boolean => TAG.test(value);

/** Markup's words without its tags. */
export function plainText(value: string): string {
  if (!holdsMarkup(value) && !value.includes("&")) return value;
  return value
    .replace(new RegExp(TAG.source, "gi"), " ")
    .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (whole, code: string) =>
      code.startsWith("#x") || code.startsWith("#X") ? String.fromCodePoint(parseInt(code.slice(2), 16)) : code.startsWith("#") ? String.fromCodePoint(Number(code.slice(1))) : (ENTITIES[code.toLowerCase()] ?? whole),
    )
    .replace(/\s+/g, " ")
    .trim();
}

const isPageType = (def: TypeDef) => "route" in def;
const textFields = (def: TypeDef) => Object.entries(def.fields).filter(([, field]) => field.kind === "text").map(([name]) => name);

/** The field that names a type's entries: the one it declares, or its title, name, label, headline or question, or its first text field. */
export function labelField(def: TypeDef): string | undefined {
  if (def.summary) return def.summary.label;
  const texts = textFields(def);
  return NAMING.find((name) => texts.includes(name)) ?? texts.find((name) => !NEVER.has(name));
}

/**
 * An entry's name and second line, from its type's summary fields (CHOOSE-4). Left to itself, a page's second line is its
 * address, and any other entry's is its next text after the name. A value that holds markup is shown as its words, and
 * never picked when the type doesn't say.
 */
export function summaryOf(def: TypeDef | undefined, data: Readonly<Record<string, unknown>>): { label: string; detail?: string } {
  const text = (name: string | undefined) => {
    const value = name === undefined ? undefined : data[name];
    return typeof value === "string" && value.trim() !== "" ? plainText(value) : undefined;
  };
  const plain = (name: string) => {
    const value = data[name];
    return typeof value === "string" && value.trim() !== "" && !holdsMarkup(value) ? value : undefined;
  };
  if (!def) return { label: "Untitled" };
  if (def.name === ASSET_TYPE) {
    const label = text("filename") ?? text("alt") ?? text("url") ?? "Untitled";
    return { label };
  }
  const texts = textFields(def);
  const declared = def.summary;
  // A field named for naming (a title) names the entry even when it holds markup, shown as its words.
  const titled = NAMING.find((name) => texts.includes(name) && text(name));
  const named = declared ? declared.label : (NAMING.find((name) => texts.includes(name) && plain(name)) ?? titled ?? texts.find((name) => !NEVER.has(name) && plain(name)));
  const label = (declared || named === titled ? text(named) : named && plain(named)) ?? "Untitled";
  const detail = declared?.detail
    ? text(declared.detail)
    : declared
      ? undefined
      : isPageType(def)
        ? text("path")
        : (() => {
            const next = texts.find((name) => name !== named && !NEVER.has(name) && plain(name));
            return next ? plain(next) : undefined;
          })();
  return detail === undefined ? { label } : { label, detail };
}
