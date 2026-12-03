import type { Lifetimes } from "./lifetimes";
import type { AnyField } from "./fields";
import type { LooseFindOptions } from "../fetch/find";

/** What a code page's head says: its title and SEO values (ROUTE-1). */
export interface CodePageHead {
  title: string;
  description?: string | undefined;
  /** An image's address, for sharing. */
  image?: string | undefined;
  noindex?: boolean | undefined;
}

/** A code page's own values, made from its address, and what its queries found. */
export interface CodePageContext {
  fields: Readonly<Record<string, unknown>>;
  queries: Readonly<Record<string, unknown>>;
}

/**
 * A page declared in code (ROUTE-1): an address or a pattern of one, its queries, its head, and nothing stored. The
 * app's page view draws it by its name, as it draws a page type. It is never in the editor.
 */
export interface CodePageDef<Name extends string = string> {
  readonly name: Name;
  /** What a link field offers it as, when its address is fixed. */
  readonly label: string;
  /** "/search", or a pattern whose ":name" parts each take one segment: "/:category/index". */
  readonly address: string;
  /** The page's values, from the address's parts; its queries read them as `{ page: "name" }`. The parts themselves when left out. */
  readonly fields?: (parts: Readonly<Record<string, string>>) => Record<string, string | number | boolean | null>;
  readonly queries?: Readonly<Record<string, AnyField>>;
  /** A query that must find something for the page to be there; otherwise the address is another page's, or none. */
  readonly found?: string;
  readonly head: (context: CodePageContext) => CodePageHead;
  /** The layout regions drawn around it: every one when left out. */
  readonly regions?: readonly string[];
  /** How long it may be kept, over the site's (FRESH-1). */
  readonly cache?: Lifetimes;
  /** For a pattern: the addresses the sitemap lists, from published content. */
  readonly paths?: (cms: { find(type: string, options?: LooseFindOptions): Promise<Record<string, unknown>[]> }) => Promise<readonly string[]>;
}

export function codePage<const Name extends string>(name: Name, def: Omit<CodePageDef<Name>, "name">): CodePageDef<Name> {
  return { name, ...def };
}

/** Whether an address has parts that vary. */
export const isPattern = (address: string) => address.split("/").some((part) => part.startsWith(":"));

/** The parts of a path that fits an address, or nothing. */
export function addressParts(address: string, path: string): Record<string, string> | undefined {
  const want = address.split("/");
  const have = path.split("/");
  if (want.length !== have.length) return undefined;
  const parts: Record<string, string> = {};
  for (const [index, part] of want.entries()) {
    const given = have[index]!;
    if (part.startsWith(":")) {
      if (given === "") return undefined;
      try {
        parts[part.slice(1)] = decodeURIComponent(given);
      } catch {
        return undefined;
      }
    } else if (part !== given) return undefined;
  }
  return parts;
}

/** The code page an address would be, fixed addresses first, with its values; nothing when none fits. */
export function codePageFor(codePages: ReadonlyMap<string, CodePageDef> | undefined, path: string): { def: CodePageDef; fields: Record<string, unknown> } | undefined {
  const all = [...(codePages?.values() ?? [])];
  for (const def of [...all.filter((each) => !isPattern(each.address)), ...all.filter((each) => isPattern(each.address))]) {
    const parts = addressParts(def.address, path);
    if (parts) return { def, fields: def.fields ? def.fields(parts) : parts };
  }
  return undefined;
}
