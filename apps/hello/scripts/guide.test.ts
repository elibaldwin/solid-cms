import { expect, test } from "bun:test";
import { Glob } from "bun";
import { join } from "node:path";

// REVIEW-5: the guides show this app file for file. A guide's last block for a file is the file as it is; an earlier
// block for the same file is a step on the way, so its lines appear in the file, in order.
const app = join(import.meta.dir, "..");
const docs = join(app, "..", "..", "docs");
const GUIDES = ["GETTING-STARTED.md", "PLUGINS.md"];
// What the guides don't show: what a command writes, and the app's own tests.
const UNSHOWN = /^(migrations\/|e2e\/|scripts\/guide\.test\.ts$|playwright\.config\.ts$)/;

async function blocks() {
  const found: { guide: string; path: string; code: string }[] = [];
  for (const guide of GUIDES) {
    const text = await Bun.file(join(docs, guide)).text();
    for (const match of text.matchAll(/^```\w* title="([^"]+)"\n([\s\S]*?)\n```$/gm)) found.push({ guide, path: match[1]!, code: match[2]! });
  }
  return found;
}

const isSubsequence = (lines: string[], of: string[]) => {
  let at = 0;
  for (const line of of) if (line === lines[at]) at++;
  return at === lines.length;
};

test("QUAL-4 and REVIEW-5: the getting-started and plugin guides show every file of apps/hello as it is", async () => {
  const shown = await blocks();
  const files: string[] = [];
  for await (const path of new Glob("**/*.{ts,tsx,css,json}").scan({ cwd: app })) {
    if (!path.startsWith("node_modules/") && !path.startsWith("dist/") && !path.startsWith("test-results/") && !UNSHOWN.test(path)) files.push(path);
  }
  // The scan found the app (it is small on purpose, ONE-2).
  expect(files.length).toBeGreaterThan(5);
  expect(files.filter((path) => !shown.some((block) => block.path === path)).sort()).toEqual([]);
  for (const path of new Set(shown.map((block) => block.path))) {
    const actual = (await Bun.file(join(app, path)).text()).trimEnd();
    const versions = shown.filter((block) => block.path === path);
    expect(`${path}:\n${versions.at(-1)!.code}`).toBe(`${path}:\n${actual}`);
    for (const earlier of versions.slice(0, -1)) expect(isSubsequence(earlier.code.split("\n"), actual.split("\n")), `${earlier.guide} shows a ${path} that isn't a step towards the file`).toBe(true);
  }
});
