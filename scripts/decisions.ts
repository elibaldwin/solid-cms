import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// DOCS-2: DECISIONS.md's index, made from its entries, each with its status line.
//   bun scripts/decisions.ts          checks
//   bun scripts/decisions.ts --write  writes the index

const file = join(import.meta.dir, "..", "docs/DECISIONS.md");
const START = "<!-- index -->";
const END = "<!-- /index -->";

/** GitHub's anchor for a heading. */
const anchor = (heading: string) => heading.toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-");

export function decisions(text = readFileSync(file, "utf8")): { problems: string[]; written: string } {
  const entries = [...text.matchAll(/^## (\d{4}) — (.*)\n\n\*\*Status:\*\* ([^\n]*)|^## (\d{4}) — (.*)$/gm)].map((match) => ({
    number: match[1] ?? match[4]!,
    title: match[2] ?? match[5]!,
    status: match[3],
  }));
  const problems = entries.filter((entry) => !entry.status).map((entry) => `${entry.number} has no status line`);
  const index = [START, "", "| Decision | Status |", "|---|---|", ...entries.map((entry) => `| [${entry.number} — ${entry.title}](#${anchor(`${entry.number} — ${entry.title}`)}) | ${(entry.status ?? "").replace(/\.$/, "")} |`), "", END].join("\n");
  const at = text.indexOf(START);
  const written = at < 0 ? text.replace(/\n## 0001/, `\n${index}\n\n## 0001`) : text.slice(0, at) + index + text.slice(text.indexOf(END) + END.length);
  if (written !== text) problems.push("the index is out of date: run bun scripts/decisions.ts --write");
  return { problems, written };
}

if (import.meta.main) {
  const { problems, written } = decisions();
  if (process.argv.includes("--write")) writeFileSync(file, written);
  const left = process.argv.includes("--write") ? problems.filter((problem) => !problem.startsWith("the index")) : problems;
  for (const problem of left) console.log(problem);
  process.exit(left.length > 0 ? 1 : 0);
}
