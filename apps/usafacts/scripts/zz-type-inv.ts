import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cssFiles } from "./audits/type-use";
import { tokens } from "../src/schema/tokens";
const styles = tokens.type as Record<string, Record<string, unknown>>;
const src = join(import.meta.dir, "../src");
const rows: unknown[] = [];
for (const file of cssFiles(src)) {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const stack: string[] = [];
  let i = 0, buf = "";
  while (i < css.length) {
    const ch = css[i]!;
    if (ch === "{") {
      const prelude = buf.trim(); buf = "";
      if (prelude.startsWith("@")) { stack.push(prelude); i++; continue; }
      const end = css.indexOf("}", i);
      const body = css.slice(i + 1, end);
      const reads = [...body.matchAll(/([a-z-]+)\s*:\s*([^;]*var\(--type-[^;]*)/g)].map((m) => ({ prop: m[1]!, styles: [...m[2]!.matchAll(/--type-([a-z0-9-]+?)-(font-size|font-weight|line-height|letter-spacing|font-family|text-transform|font-style)\)/g)].map((x) => x[1]!) }));
      if (reads.length) {
        const used = [...new Set(reads.flatMap((r) => r.styles))];
        const props = reads.map((r) => r.prop);
        const whole = used.length === 1 && Object.keys(styles[used[0]!] ?? {}).every((p) => props.includes(p));
        rows.push({ file: file.split("/src/")[1], sel: prelude.replace(/\s+/g, " "), media: stack.join(" > "), styles: used, props, kind: used.length > 1 ? "mixed" : whole ? "whole" : "part", n: reads.length });
      }
      i = end + 1; continue;
    }
    if (ch === "}") { stack.pop(); buf = ""; i++; continue; }
    buf += ch; i++;
  }
}
console.log("ZZ " + JSON.stringify(rows));
