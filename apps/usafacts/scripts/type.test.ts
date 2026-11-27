import { expect, test } from "bun:test";
import { Glob } from "bun";
import { join } from "node:path";
import { typeCss } from "../src/design/css";
import { tokens } from "../src/schema/tokens";

// SHARE-6: one stylesheet owns the type styles. The type tokens are read in the type stylesheet (src/design/css.ts,
// with what it lists in type-uses.ts) and nowhere else: a part takes a style by its class.
const SRC = join(import.meta.dir, "../src");
const OWNERS = new Set(["design/css.ts", "design/type-uses.ts", "schema/tokens.ts"]);

test("SHARE-6: no stylesheet or component but the type stylesheet reads a type token", async () => {
  const reading: string[] = [];
  for await (const path of new Glob("**/*.{css,ts,tsx}").scan(SRC)) {
    if (OWNERS.has(path)) continue;
    const text = (await Bun.file(join(SRC, path)).text()).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const match of text.matchAll(/var\(--type-[\w-]+\)/g)) reading.push(`${path}: ${match[0]}`);
  }
  expect(reading).toEqual([]);
});

test("SHARE-1: each type style is one class named as live's, carrying the whole style, and a class for each width it changes at", () => {
  for (const [style, properties] of Object.entries(tokens.type as Record<string, Record<string, unknown>>)) {
    const whole = Object.keys(properties).map((property) => `${property}:var(--type-${style}-${property})`).join(";");
    expect(typeCss).toMatch(new RegExp(`[,}]\\.${style}\\{${whole.replace(/[()]/g, "\\$&")}\\}`));
    for (const width of ["md", "lg"]) expect(typeCss).toContain(`.${width}\\:${style}{${whole}}`);
  }
});

test("SHARE-5: the list link (live's list-item-link) is one class, declared once, that the lists' rows take", async () => {
  let declared = 0;
  for await (const path of new Glob("**/*.css").scan(SRC)) declared += ((await Bun.file(join(SRC, path)).text()).match(/^\.uf-list-link \{/gm) ?? []).length;
  expect(declared).toBe(1);
  let rows = 0;
  for await (const path of new Glob("**/*.tsx").scan(SRC)) if ((await Bun.file(join(SRC, path)).text()).includes("uf-list-link")) rows++;
  expect(rows).toBeGreaterThanOrEqual(3);
});
