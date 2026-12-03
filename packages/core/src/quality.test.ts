import { expect, test } from "bun:test";
import { Glob } from "bun";
import { join } from "node:path";

const packages = join(import.meta.dir, "..", "..");
const sources = async () => {
  const files: { path: string; text: string }[] = [];
  for await (const path of new Glob("*/src/**/*.{ts,tsx}").scan(packages)) {
    if (/\.test\.|\/test\//.test(path)) continue;
    files.push({ path, text: await Bun.file(join(packages, path)).text() });
  }
  return files;
};

test("QUAL-2: the packages contain no tracking, pixels or telemetry", async () => {
  const files = await sources();
  expect(files.length).toBeGreaterThan(40);
  const forbidden = /sendBeacon|gtag\(|google-analytics|googletagmanager|mixpanel|segment\.(com|io)|telemetry|new Image\(\)|<img[^>]+(pixel|track)/i;
  expect(files.filter((file) => forbidden.test(file.text)).map((file) => file.path)).toEqual([]);

  // The only network calls the packages can make: the purges sent to the CDN a site configures (PURGE-1; a fetch passed
  // in, defaulting to the global one), a site's remote JSON source, on the server and only to the hosts the site lists
  // (CHART-8), and in the browser the editor's calls to its own site's routes, nothing else.
  const fetching = files.filter((file) => /\bfetch\b\s*[(,)]|XMLHttpRequest|WebSocket|EventSource/.test(file.text)).map((file) => file.path);
  expect(fetching.toSorted()).toEqual(["core/src/cache/purge.ts", "editor/src/calls.ts", "host/src/remote.ts"]);
  const editorCalls = files.find((file) => file.path === "editor/src/calls.ts")!.text;
  expect([...editorCalls.matchAll(/\bfetch\((\w+)\(basePath/g)].map((match) => match[1])).toEqual(["editorCallPath", "uploadPath"]);
});

test("QUAL-3: the only uses of `any` are the two generic constraints that need it", async () => {
  const uses = (await sources()).flatMap((file) =>
    file.text
      .split("\n")
      .filter((line) => /(<|,\s*|:\s*|\(|\|\s*)any\b/.test(line) && !line.trim().startsWith("//") && !line.trim().startsWith("*"))
      .map((line) => `${file.path}: ${line.trim()}`),
  );
  expect(uses.sort()).toEqual([
    "core/src/schema/fields.ts: export type AnyField = Field<string, any, any, any>;",
    "solid/src/component.ts: export type AnyComponent = Component<any>;",
  ]);
});
