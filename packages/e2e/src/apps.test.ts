import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { Glob } from "bun";
import { runs } from "./runs";

const apps = join(import.meta.dir, "..", "..", "..", "apps");
/** What a command writes, which apps share by construction: migrations and generated schemas. */
const GENERATED = /(^|\/)(migrations|src\/generated|node_modules|dist|test-results|\.data|\.import)\//;

async function sources(): Promise<string[]> {
  const found: string[] = [];
  for await (const path of new Glob("*/**/*.{ts,tsx,css}").scan({ cwd: apps })) if (!GENERATED.test(path)) found.push(path);
  return found.sort();
}

test("ONE-2: no source file is the same, byte for byte, in two apps: what they share is in the packages", async () => {
  const byText = new Map<string, string[]>();
  for (const path of await sources()) {
    const text = readFileSync(join(apps, path), "utf8");
    byText.set(text, [...(byText.get(text) ?? []), path]);
  }
  const shared = [...byText.values()].filter((paths) => new Set(paths.map((path) => path.split("/")[0])).size > 1);
  expect(shared).toEqual([]);
});

test("ONE-2 and ONE-3: no app reaches into the repository's scripts or another app", async () => {
  const reaching: string[] = [];
  for (const path of await sources()) {
    const text = readFileSync(join(apps, path), "utf8");
    const app = join(apps, path.split("/")[0]!);
    for (const match of text.matchAll(/(?:from |import\()\s*"(\.\.?\/[^"]+)"/g)) {
      const target = resolve(join(apps, dirname(path)), match[1]!);
      if (target !== app && !target.startsWith(app + sep)) reaching.push(`${path}: ${match[1]}`);
    }
  }
  for (const name of new Glob("*/package.json").scanSync({ cwd: apps })) {
    const scripts = (JSON.parse(readFileSync(join(apps, name), "utf8")) as { scripts?: Record<string, string> }).scripts ?? {};
    for (const [script, command] of Object.entries(scripts)) if (command.includes("../../")) reaching.push(`${name} ${script}: ${command}`);
  }
  expect(reaching).toEqual([]);
});

test("TEST-3: verify checks every app's migrations: each app with a config has a migrations:check script for it to find", () => {
  const missing: string[] = [];
  for (const name of new Glob("*/cms.config.ts").scanSync({ cwd: apps })) {
    const app = name.split("/")[0]!;
    const scripts = (JSON.parse(readFileSync(join(apps, app, "package.json"), "utf8")) as { scripts?: Record<string, string> }).scripts ?? {};
    if (!scripts["migrations:check"]) missing.push(app);
  }
  expect(missing).toEqual([]);
  // verify is started through the guard, which holds its command (GUARD-1).
  expect((JSON.parse(readFileSync(join(apps, "..", "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts.verify).toBe("bun packages/e2e/src/guard-cli.ts verify");
  expect(runs.verify!.cmd.join(" ")).toContain("--filter './apps/*' migrations:check");
});

// What a component may import from the CMS: the helper that marks text as editable in place, the image helper (PLAT-3)
// and the rich text renderer (PLAT-4). All are plain functions of their props, so a component using them runs anywhere.
const PURE = ["@cms/solid/edit", "@cms/solid/image", "@cms/solid/richtext"];

test("RENDER-1 (TEST-4): no app's component source imports anything from the CMS but the editing, image and rich text helpers", () => {
  const files = [...new Glob("*/src/components/**/*.tsx").scanSync({ cwd: apps })].filter((path) => !path.endsWith(".test.tsx"));
  // Every app that writes components of its own: the reference app, the three demos and the USAFacts prototype.
  expect(new Set(files.map((path) => path.split("/")[0]))).toEqual(new Set(["reference", "demo-news", "demo-store", "demo-restaurant", "usafacts"]));
  const imports = files.flatMap((path) => [...readFileSync(join(apps, path), "utf8").matchAll(/from\s+["'](@cms\/[^"']+)["']/g)].map((match) => `${path}: ${match[1]}`));
  expect(imports.filter((entry) => !PURE.some((allowed) => entry.endsWith(`: ${allowed}`)))).toEqual([]);
});
