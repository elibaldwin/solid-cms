// CSSMOVE-2: a block's stylesheet styles only that block's own classes, and the pages' sheets come after the blocks'.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { parseSheet } from "./css-order";

/** The classes a component's views write: whole names, and the starts of names they finish at run time. */
export interface Owned {
  names: Set<string>;
  prefixes: string[];
}

export function classesIn(source: string): Owned {
  const names = new Set<string>();
  const prefixes: string[] = [];
  for (const match of source.matchAll(/\buf-[\w-]*/g)) {
    const name = match[0];
    if (name.endsWith("-") && source[match.index + name.length] === "$") prefixes.push(name);
    else if (!name.endsWith("-")) names.add(name);
  }
  return { names, prefixes };
}

const owns = (owned: Owned, name: string) => owned.names.has(name) || owned.prefixes.some((prefix) => name.startsWith(prefix));

/** The classes a selector names, in its functions too, attribute values left out. */
export const classesOf = (selector: string) =>
  [...new Set([...selector.replace(/\[[^\]]*\]/g, "").matchAll(/\.((?:\\.|[\w-])+)/g)].map((match) => match[1]!.replace(/\\/g, "")))];

export interface Violation {
  sheet: string;
  rule: string;
  selector: string;
  /** Who the classes it names belong to, when they aren't the block's. */
  names: { page: string[]; block: string[]; none: boolean };
}

/** The classes of a selector's first compound, the element it starts from. */
export const firstClasses = (selector: string) => classesOf(splitCompounds(selector)[0] ?? "");

/** A selector's compounds, split at the combinators outside its functions. */
export function splitCompounds(selector: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const c of selector.trim()) {
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    if (depth === 0 && /[\s>+~]/.test(c)) {
      if (current) parts.push(current);
      current = "";
    } else current += c;
  }
  if (current) parts.push(current);
  return parts;
}

/**
 * The rules of a block's sheet that aren't the block's. A rule is the sheet's of the component its selector starts
 * from, so a block may style what it draws inside itself. A selector that names a class only pages write places the
 * block on a page type and belongs in the page's sheet; one that starts from a class only one other block writes
 * belongs in that block's. A class several components write is shared, and one no view here writes comes from a
 * package the block draws.
 */
export function violations(sheet: string, text: string, own: Owned, owners: ReadonlyMap<string, Owned>): Violation[] {
  const found: Violation[] = [];
  for (const unit of parseSheet(text)) {
    if (unit.kind !== "rule") continue;
    for (const selector of unit.selectors) {
      const classes = classesOf(selector).filter((name) => name.startsWith("uf-"));
      const mine = classes.filter((name) => owns(own, name));
      const first = firstClasses(selector);
      const page: string[] = [];
      const block: string[] = [];
      for (const name of classes) {
        if (mine.includes(name)) continue;
        const holders = [...owners].filter(([, owned]) => owns(owned, name)).map(([key]) => key);
        if (holders.length && holders.every((key) => key.startsWith("src/pages/"))) page.push(name);
        else if (holders.length === 1 && holders[0]!.startsWith("src/blocks/") && first.includes(name) && !first.some((each) => mine.includes(each))) block.push(name);
      }
      if (page.length || block.length) found.push({ sheet, rule: unit.key, selector, names: { page, block, none: mine.length === 0 } });
    }
  }
  return found;
}

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]));

/** Each owner's views: a component's folder, a family's loose files, a page type's folder, and the rest of src. */
export function ownersIn(src: string): Map<string, Owned> {
  const views = files(src).filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path));
  const owners = new Map<string, Owned>();
  for (const path of views) {
    const key = relative(join(src, ".."), dirname(path));
    const owned = classesIn(readFileSync(path, "utf8"));
    const into = owners.get(key) ?? { names: new Set<string>(), prefixes: [] };
    for (const name of owned.names) into.names.add(name);
    into.prefixes.push(...owned.prefixes);
    owners.set(key, into);
  }
  return owners;
}

/** Where css.ts joins each group: the blocks' sheets before the pages', the type styles last. */
export function joinOrder(cssTs: string): string[] {
  const problems: string[] = [];
  const join = /siteCss = \(\) =>[\s\S]*?\[([^\]]*)\]\.join\(""\) \+ typeCss, config\)/.exec(cssTs);
  if (!join) return ["css.ts doesn't join its lists with the type styles last"];
  const parts = join[1]!.split(",").map((part) => part.trim());
  if (parts.indexOf("...blocks") < 0 || parts.indexOf("...pages") < parts.indexOf("...blocks")) problems.push("the pages' sheets aren't joined after the blocks'");
  const listed = (name: string) => new RegExp(`const ${name} = \\[([^\\]]*)\\]`).exec(cssTs)?.[1] ?? "";
  for (const match of cssTs.matchAll(/import (\w+) from "\.\.\/(blocks|pages)\/[^"]+\.css\?inline";/g)) {
    if (!new RegExp(`\\b${match[1]}\\b`).test(listed(match[2]!))) problems.push(`${match[1]} isn't in the ${match[2]} list`);
  }
  return problems;
}

/** Every block sheet's rules that aren't the block's, in the app at `app`. */
export function appViolations(app: string): { sheets: number; found: Violation[] } {
  const src = join(app, "src");
  const owners = ownersIn(src);
  const sheets = files(join(src, "blocks")).filter((path) => path.endsWith(".css"));
  const found = sheets.flatMap((path) =>
    violations(relative(app, path), readFileSync(path, "utf8"), owners.get(relative(app, dirname(path))) ?? { names: new Set(), prefixes: [] }, owners),
  );
  return { sheets: sheets.length, found };
}

export const ALLOWED = join(import.meta.dir, "css-owners.allowed.json");
export const allowedOwners = (): { sheet: string; selector: string; reason: string }[] => JSON.parse(readFileSync(ALLOWED, "utf8"));

if (import.meta.main) {
  const app = join(import.meta.dir, "../..");
  const allowed = allowedOwners();
  const { sheets, found } = appViolations(app);
  const open = found.filter((each) => !allowed.some((entry) => entry.sheet === each.sheet && entry.selector === each.selector));
  const order = joinOrder(readFileSync(join(app, "src/design/css.ts"), "utf8"));
  console.log(`${sheets} block sheets; ${found.length} selectors style what isn't their block's, ${found.length - open.length} with a reason.`);
  for (const each of open) {
    const why = [each.names.page.length && "a page's " + each.names.page.join(", "), each.names.block.length && "another block's " + each.names.block.join(", "), each.names.none && "none of its own"].filter(Boolean).join("; ");
    console.log(`${each.sheet}: ${each.selector} (${why})`);
  }
  for (const problem of order) console.log(problem);
  if (open.length || order.length) process.exit(1);
}
