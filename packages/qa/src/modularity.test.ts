import { expect, test } from "bun:test";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

// The tool is fully modular (QA, section 3.7): nothing else knows it, and it knows nothing of the rest but HTTP.
const PACKAGE = resolve(import.meta.dir, "..");
const ROOT = resolve(PACKAGE, "../..");
const ours = (path: string) => path.startsWith("packages/qa/") || path.startsWith("qa/");

test("QA-6: no file outside packages/qa and qa/ mentions the tool", async () => {
  // Tracked files and untracked ones that aren't ignored, as git ls-files --cached --others --exclude-standard lists them.
  const found = await Bun.$`git grep --untracked -I -l -F -e ${"@cms/qa"} -e ${"packages/qa"}`.cwd(ROOT).quiet().nothrow();
  expect(found.exitCode).toBeLessThan(2);
  const lines = found.stdout.toString().split("\n");
  // The search finds mentions at all: the tool's own files have some.
  expect(lines).toContain("packages/qa/package.json");
  expect(lines.filter((path) => path && !ours(path) && path !== "bun.lock" && !/^(docs\/)?[^/]+\.md$/.test(path))).toEqual([]);
});

const SPECIFIER = /\b(?:import|export)\s[^"'`;]*?\bfrom\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']|\bimport\s+["']([^"']+)["']|\brequire\s*\(\s*["']([^"']+)["']/g;

test("QA-6: the tool imports nothing from apps/, from another package, or from outside its folder", async () => {
  const listed = await Bun.$`git ls-files --cached --others --exclude-standard packages/qa`.cwd(ROOT).quiet().text();
  const sources = listed.split("\n").filter((path) => /\.(ts|tsx|js|mjs)$/.test(path) && existsSync(join(ROOT, path)) && statSync(join(ROOT, path)).isFile());
  const imports = sources.flatMap((path) =>
    [...readFileSync(join(ROOT, path), "utf8").matchAll(SPECIFIER)].map((match) => ({ path, specifier: (match[1] ?? match[2] ?? match[3] ?? match[4])! })),
  );
  // The check reads imports at all: the proxy's of the store is one.
  expect(imports).toContainEqual({ path: "packages/qa/proxy/proxy.ts", specifier: "../src/store" });
  const leaving = imports.filter(({ path, specifier }) => {
    if (specifier.startsWith("@cms/") || /(^|\/)apps\//.test(specifier)) return true;
    return specifier.startsWith(".") && relative(PACKAGE, resolve(dirname(join(ROOT, path)), specifier)).startsWith("..");
  });
  expect(leaving).toEqual([]);
  const manifest = JSON.parse(readFileSync(join(PACKAGE, "package.json"), "utf8")) as Record<string, Record<string, string> | undefined>;
  const dependencies = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies });
  expect(dependencies.filter((name) => name.startsWith("@cms/"))).toEqual([]);
});

// QUAL-2's scan covers the CMS's packages' src folders. The proxy, whose job is network calls, sits outside it, in
// proxy/, so the same guarantee is checked here for the whole tool.
test("QUAL-2 for the tool: no tracking, network calls only to the app it fronts and its own API", async () => {
  const listed = await Bun.$`git ls-files --cached --others --exclude-standard packages/qa`.cwd(ROOT).quiet().text();
  const files = listed.split("\n").filter((path) => /\.(ts|tsx)$/.test(path) && !/\.test\.|\.spec\.|\/e2e\//.test(path) && existsSync(join(ROOT, path)));
  const text = (path: string) => readFileSync(join(ROOT, path), "utf8");
  const forbidden = /sendBeacon|gtag\(|google-analytics|googletagmanager|mixpanel|segment\.(com|io)|telemetry|new Image\(\)|<img[^>]+(pixel|track)/i;
  expect(files.filter((path) => forbidden.test(text(path)))).toEqual([]);
  const network = /\bfetch\b|XMLHttpRequest|WebSocket|EventSource|sendBeacon/;
  expect(files.filter((path) => network.test(text(path))).toSorted()).toEqual(["packages/qa/proxy/proxy.ts", "packages/qa/src/cli.ts", "packages/qa/src/overlay/api.ts"].filter((path) => network.test(text(path))));
  // The overlay calls only its own origin's /__qa/ API.
  expect([...text("packages/qa/src/overlay/api.ts").matchAll(/nativeFetch\(([^,]+),/g)].map((match) => match[1])).toEqual(["`/__qa/${path}`"]);
});
