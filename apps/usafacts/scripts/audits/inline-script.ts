import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

// TYPED-2: the app writes no script as a string. A script element in its source carries data (JSON-LD, an island's
// data) or names a file; code is TypeScript that the typecheck and the lint read (TYPED-1). Run by `bun run check`
// whatever changed, and by the app's tests.
//   bun apps/usafacts/scripts/audits/inline-script.ts

/** What may stay, each with why, by file. None today. */
export const ALLOWED: readonly { file: string; why: string }[] = [];

const DATA = /\btype=["'](application\/ld\+json|application\/json)["']/;

/** Each script written as a string in the app's source, as "file:line: what"; an empty list passes. */
export async function inlineScriptProblems(app: string, allowed = ALLOWED): Promise<string[]> {
  const root = join(app, "src");
  const problems: string[] = [];
  for (const entry of await readdir(root, { recursive: true })) {
    if (!/\.(tsx|jsx|ts|js)$/.test(entry) || /\.test\.tsx?$/.test(entry)) continue;
    const path = join(root, entry);
    const file = relative(app, path).replaceAll("\\", "/");
    if (allowed.some((each) => each.file === file)) continue;
    const text = await readFile(path, "utf8");
    const lineOf = (at: number) => text.slice(0, at).split("\n").length;
    // A script element, in JSX or in markup written as a string: its opening tag, however many lines it takes.
    for (const match of text.matchAll(/<script\b([^>]*)>/gi)) {
      const attributes = match[1] ?? "";
      if (DATA.test(attributes) || /\bsrc=/.test(attributes)) continue;
      problems.push(`${file}:${lineOf(match.index)}: a script element whose content is code`);
    }
    for (const match of text.matchAll(/createElement\(\s*["']script["']/g)) problems.push(`${file}:${lineOf(match.index)}: a script element made in code`);
  }
  return problems.sort();
}

if (import.meta.main) {
  const problems = await inlineScriptProblems(resolve(import.meta.dir, "../.."));
  for (const problem of problems) console.error(`A script written as a string, where typed code should do it (TYPED-2): ${problem}`);
  process.exit(problems.length > 0 ? 1 : 0);
}
