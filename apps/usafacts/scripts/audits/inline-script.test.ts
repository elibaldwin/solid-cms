import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { inlineScriptProblems } from "./inline-script";

test("TYPED-2: a script element whose content is code fails the check, as text or innerHTML, and data or a file doesn't", async () => {
  const app = await mkdtemp(join(tmpdir(), "inline-script-"));
  try {
    await mkdir(join(app, "src/site"), { recursive: true });
    await writeFile(join(app, "src/site/Slide.tsx"), "const SLIDE = `(function () {})();`;\nexport const Slide = () => <script>{SLIDE}</script>;\n");
    await writeFile(join(app, "src/site/Motion.tsx"), 'export const Motion = () => (\n  <script\n    innerHTML={"go()"}\n  />\n);\n');
    await writeFile(join(app, "src/site/inject.ts"), 'export const inject = () => document.head.append(Object.assign(document.createElement("script"), { textContent: "go()" }));\n');
    await writeFile(join(app, "src/site/Data.tsx"), 'export const Ld = () => <script type="application/ld+json">{"{}"}</script>;\nexport const Island = () => <script type="application/json" id="x">{"[]"}</script>;\nexport const File = () => <script type="module" src="/x.js" />;\n');
    expect(await inlineScriptProblems(app, [])).toEqual([
      "src/site/Motion.tsx:2: a script element whose content is code",
      "src/site/Slide.tsx:2: a script element whose content is code",
      "src/site/inject.ts:1: a script element made in code",
    ]);
    expect(await inlineScriptProblems(app, [{ file: "src/site/Motion.tsx", why: "a test" }])).toHaveLength(2);
  } finally {
    await rm(app, { recursive: true, force: true });
  }
});

test("TYPED-2: the app writes no script as a string", async () => {
  expect(await inlineScriptProblems(resolve(import.meta.dir, "../.."))).toEqual([]);
});
