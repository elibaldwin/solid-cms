// BASE-3: what may never be tracked: the USAFacts app's licensed fonts, anything named for them, and an environment file.
import { root } from "./docker";

const FONT = /\.(woff2?|ttf|otf|eot)$/i;

/** Why a tracked path mustn't be, or nothing when it may be. */
export function forbidden(path: string): string | undefined {
  const name = path.split("/").at(-1) ?? path;
  if (path.startsWith("apps/usafacts/") && FONT.test(name)) return "a font file in the USAFacts app, whose fonts are licensed";
  if (/aeonik/i.test(name)) return "a file named for Aeonik, a licensed font";
  if (/^\.env(\..+)?$/.test(name) && !name.endsWith(".example")) return "an environment file";
  return undefined;
}

/** The tracked files that mustn't be, each with why: an empty list passes. */
export async function trackedProblems(): Promise<string[]> {
  const files = (await Bun.$`git ls-files -z`.cwd(root).quiet().text()).split("\0").filter(Boolean);
  return files.flatMap((path) => {
    const why = forbidden(path);
    return why ? [`${path}: ${why}`] : [];
  });
}

if (import.meta.main) {
  const problems = await trackedProblems();
  for (const problem of problems) console.error(`Tracked, and mustn't be: ${problem}`);
  process.exit(problems.length > 0 ? 1 : 0);
}
