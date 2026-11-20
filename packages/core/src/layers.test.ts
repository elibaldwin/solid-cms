import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";
import { Glob } from "bun";

// Core's folders, lowest first. A folder's code may import from the folders before it, never after (ONE-5).
// Imports of types only are not counted: they leave nothing in the built code.
const LAYERS = ["db", "schema", "style", "content", "config", "cache", "migrate", "storage", "fetch", "assets", ".", "test"];

const repo = join(import.meta.dir, "..", "..", "..");

const folderOf = (path: string) => (path.includes("/") ? path.split("/")[0]! : ".");

function valueImports(): { from: string; to: string }[] {
  const found: { from: string; to: string }[] = [];
  for (const path of new Glob("**/*.{ts,tsx}").scanSync({ cwd: import.meta.dir })) {
    if (/\.test\.tsx?$/.test(path)) continue;
    const text = readFileSync(join(import.meta.dir, path), "utf8");
    for (const match of text.matchAll(/^(?:import|export)(\s+type)?\s*([^;]*?)\s*from\s+"(\.[^"]+)"/gm)) {
      const names = match[2]!.startsWith("{") ? match[2]!.replace(/[{}\s]/g, "").split(",").filter(Boolean) : [match[2]!];
      if (match[1] || names.every((name) => name.startsWith("type"))) continue;
      found.push({ from: path, to: relative(import.meta.dir, normalize(join(dirname(join(import.meta.dir, path)), match[3]!))) });
    }
  }
  return found;
}

test("ONE-5: core's folders import downward only, so there is no cycle between them", () => {
  const imports = valueImports();
  const folders = new Set(imports.flatMap(({ from, to }) => [folderOf(from), folderOf(to)]));
  expect([...folders].filter((folder) => !LAYERS.includes(folder))).toEqual([]);
  const upward = imports.filter(({ from, to }) => LAYERS.indexOf(folderOf(to)) > LAYERS.indexOf(folderOf(from))).map(({ from, to }) => `${from} -> ${to}`);
  expect(upward).toEqual([]);
});

test("ONE-5: what the editor imports from core holds no SQL", () => {
  // The editor reads the config and the content helpers; the statements are built only on the server.
  const reached = new Set<string>();
  const imports = valueImports();
  const visit = (module: string) => {
    if (reached.has(module)) return;
    reached.add(module);
    for (const { from, to } of imports) if (from.replace(/\.tsx?$/, "") === module) visit(to.replace(/\.tsx?$/, ""));
  };
  visit("index");
  expect([...reached].filter((module) => ["fetch", "migrate", "storage"].includes(folderOf(module)))).toEqual([]);
});

/** The names a module exports, from its export lists and its own exported declarations. */
function exportsOf(path: string): string[] {
  const text = readFileSync(join(import.meta.dir, path), "utf8");
  const listed = [...text.matchAll(/^export (?:type )?\{([^}]*)\}/gm)].flatMap((match) => match[1]!.split(",").map((name) => name.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop()!));
  const declared = [...text.matchAll(/^export (?:declare )?(?:async )?(?:function\*?|const|let|class|interface|type|enum) (\w+)/gm)].map((match) => match[1]!);
  return [...listed, ...declared].filter(Boolean);
}

test("ONE-5: core's entry points export what apps and packages use, what the guides show, and the errors it throws", () => {
  const used = new Map<string, Set<string>>([[".", new Set()], ["/server", new Set()]]);
  const sources = ["apps", "packages"].flatMap((root) => [...new Glob(`${root}/**/*.{ts,tsx}`).scanSync({ cwd: repo })]).filter((path) => !path.startsWith("packages/core/") && !path.includes("node_modules/"));
  for (const path of sources) {
    const text = readFileSync(join(repo, path), "utf8");
    for (const match of text.matchAll(/(?:import|export)\s+(?:type\s+)?\{([^}]*)\}\s*from\s*"@cms\/core(\/server)?"/g)) {
      for (const name of match[1]!.split(",")) used.get(match[2] ?? ".")?.add(name.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0]!);
    }
    for (const match of text.matchAll(/\{([^}]*)\}\s*=\s*await import\("@cms\/core(\/server)?"\)/g)) for (const name of match[1]!.split(",")) used.get(match[2] ?? ".")?.add(name.trim().split(":")[0]!);
    for (const match of text.matchAll(/import\("@cms\/core(\/server)?"\)\.(\w+)/g)) used.get(match[1] ?? ".")?.add(match[2]!);
  }
  const guides = ["GETTING-STARTED.md", "PLUGINS.md"].map((name) => readFileSync(join(repo, "docs", name), "utf8")).join("\n");
  const kept = (name: string, from: string) => used.get(from)!.has(name) || new RegExp(`\\b${name}\\b`).test(guides) || name.endsWith("Error");
  expect(exportsOf("index.ts").filter((name) => !kept(name, "."))).toEqual([]);
  expect(exportsOf("server.ts").filter((name) => !kept(name, "/server"))).toEqual([]);
});
