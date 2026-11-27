import { expect, test } from "bun:test";
import { Glob } from "bun";
import { join } from "node:path";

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
