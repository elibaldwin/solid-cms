import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { tokens } from "../../src/schema/tokens";

// MATCH-1: a rule that sets a type style's size takes the whole style, as the live site's classes do: its weight, line
// height, letter spacing, case and family, unless the rule sets that property itself. Text that took a style's size
// and not its weight fell back to the body's 400 where the live site draws 500.
//   bun scripts/audits/type-use.ts          lists the rules that take part of a style
//   bun scripts/audits/type-use.ts --write  adds what each lacks

const styles = tokens.type as Record<string, Record<string, unknown>>;
const RULE = /([^{}]+)\{([^{}]*)\}/g;

export interface Partial {
  file: string;
  selector: string;
  style: string;
  lacks: string[];
}

/** The properties a rule's type style defines that the rule neither takes from it nor sets itself. */
export function partialUses(css: string): { index: number; end: number; style: string; lacks: string[]; selector: string }[] {
  const out: { index: number; end: number; style: string; lacks: string[]; selector: string }[] = [];
  for (const match of css.matchAll(RULE)) {
    const body = match[2]!;
    const sized = [...body.matchAll(/var\(--type-([a-z0-9-]+?)-font-size\)/g)].map((each) => each[1]!);
    if (sized.length !== 1) continue;
    const style = sized[0]!;
    const declared = new Set([...body.matchAll(/(?:^|[;{\s])([a-z-]+)\s*:/g)].map((each) => each[1]!));
    const lacks = Object.keys(styles[style] ?? {}).filter((property) => property !== "font-size" && !declared.has(property));
    if (lacks.length) out.push({ index: match.index!, end: match.index! + match[0].length, style, lacks, selector: match[1]!.trim().split("\n").at(-1)!.trim() });
  }
  return out;
}

/** The rule with what it lacks added after its size, in the style's own tokens. */
export function completed(css: string): string {
  let out = css;
  for (const use of partialUses(css).reverse()) {
    const rule = out.slice(use.index, use.end);
    const line = rule.match(/\n([ \t]*)font-size:\s*var\(--type-[a-z0-9-]+?-font-size\);/);
    const indent = line?.[1] ?? "  ";
    const added = use.lacks.map((property) => `\n${indent}${property}: var(--type-${use.style}-${property});`).join("");
    const next = line ? rule.replace(line[0], line[0] + added) : rule.replace(/\}$/, `${added.replace(/^\n/, "\n")}\n}`);
    out = out.slice(0, use.index) + next + out.slice(use.end);
  }
  return out;
}

export function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? cssFiles(path) : path.endsWith(".css") ? [path] : [];
  });
}

if (import.meta.main) {
  const files = cssFiles(join(import.meta.dir, "../../src"));
  let count = 0;
  for (const file of files) {
    const css = readFileSync(file, "utf8");
    const uses = partialUses(css);
    count += uses.length;
    for (const use of uses) console.log(`${file.split("/src/")[1]}: ${use.selector} (${use.style}) lacks ${use.lacks.join(", ")}`);
    if (process.argv.includes("--write") && uses.length) await Bun.write(file, completed(css));
  }
  console.log(`${count} rules take part of a type style.`);
}
