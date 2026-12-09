import { Glob } from "bun";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// DOCS-1: which test checks each requirement, read from the test titles, which carry the ids. PROGRESS.md lists what
// is open, what is checked another way, the visual polish that the gallery and QA judge instead of a test (GATE-5),
// and what is archived: done once, kept as a record, and no longer held by a test (docs/REQUIREMENTS-AUDIT.md).
// Everything else is done, and needs a test whose title names it.
//   bun scripts/requirements.ts          checks, and says what is missing
//   bun scripts/requirements.ts --write  writes docs/REQUIREMENT-TESTS.md

const root = join(import.meta.dir, "..");
const DOCS = ["REQUIREMENTS.md", "REQUIREMENTS-v2.md", "REQUIREMENTS-v3.md", "REQUIREMENTS-v4.md", "REQUIREMENTS-v5.md", "REQUIREMENTS-v6.md", "REQUIREMENTS-v7.md", "REQUIREMENTS-v8.md", "REQUIREMENTS-v9.md", "REQUIREMENTS-v10.md"];
const TESTS = ["packages/*/src/**/*.test.{ts,tsx}", "packages/e2e/specs/**/*.spec.ts", "apps/*/scripts/**/*.test.ts", "apps/*/src/**/*.test.{ts,tsx}", "apps/*/e2e/**/*.spec.ts", "infra/src/**/*.test.ts"];
export const TABLE = "docs/REQUIREMENT-TESTS.md";
const ID = /\b([A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*)-(\d+)\b/g;

export interface Requirement {
  id: string;
  level: "MUST" | "SHOULD" | "COULD" | "FUTURE";
  doc: string;
}

export function requirements(): Requirement[] {
  return DOCS.flatMap((doc) =>
    [...readFileSync(join(root, "docs", doc), "utf8").matchAll(/\*\*([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+) \((MUST|SHOULD|COULD|FUTURE)(?:, [^)]*)?\)(?:\*\*|:)/g)].map((match) => ({ id: match[1]!, level: match[2] as Requirement["level"], doc })),
  );
}

/** The ids a title names: "EDIT-5 and EDIT-8", and the short forms "CACHE-2 to 4", "RT-1 to RT-3" and "DEMO-STORE-2 and 4". */
export function idsIn(title: string): string[] {
  const ids: string[] = [];
  for (const match of title.matchAll(new RegExp(`${ID.source}((?:(?:,| and| to) (?:\\1-)?\\d+)*)`, "g"))) {
    const [, prefix, first, rest] = match;
    ids.push(`${prefix}-${first}`);
    let last = Number(first);
    for (const part of rest!.matchAll(/(,| and| to) (?:[A-Z][A-Z0-9-]*-)?(\d+)/g)) {
      const n = Number(part[2]);
      if (part[1] === " to") for (let step = last + 1; step < n; step++) ids.push(`${prefix}-${step}`);
      ids.push(`${prefix}-${n}`);
      last = n;
    }
  }
  return ids;
}

/** Every test's title, by file. */
export function titles(): { file: string; title: string }[] {
  const found: { file: string; title: string }[] = [];
  for (const pattern of TESTS) {
    for (const file of new Glob(pattern).scanSync({ cwd: root })) {
      if (file.includes("node_modules")) continue;
      for (const match of readFileSync(join(root, file), "utf8").matchAll(/\b(?:test|describe)(?:\.\w+)?\(\s*([`"])((?:(?!\1)[^\n])*)\1/g)) found.push({ file, title: match[2]! });
    }
  }
  return found;
}

/** A PROGRESS.md section's list: "- ID, ID: why". */
function listed(section: string): Map<string, string> {
  const progress = readFileSync(join(root, "docs/PROGRESS.md"), "utf8");
  const start = progress.indexOf(`## ${section}`);
  const out = new Map<string, string>();
  if (start < 0) return out;
  const end = progress.indexOf("\n## ", start + 3);
  for (const line of progress.slice(start, end < 0 ? undefined : end).split("\n")) {
    const match = /^- ([A-Z0-9, -]+?): (.*)$/.exec(line);
    if (match) for (const id of match[1]!.split(",").map((each) => each.trim()).filter(Boolean)) out.set(id, match[2]!);
  }
  return out;
}

export function check(): { problems: string[]; table: string } {
  const all = requirements();
  const known = new Set(all.map((each) => each.id));
  const open = listed("Open");
  const other = listed("Checked another way");
  for (const [id, why] of listed("Gallery and QA")) other.set(id, `gallery and QA: ${why}`);
  for (const [id, why] of listed("Archived")) other.set(id, `archived: ${why}`);
  const tests = new Map<string, Set<string>>();
  for (const { file, title } of titles()) for (const id of idsIn(title)) (tests.get(id) ?? tests.set(id, new Set()).get(id)!).add(file.split("/").pop()!);
  const problems = [
    ...all.filter((each) => (each.level === "MUST" || each.level === "SHOULD") && !open.has(each.id) && !other.has(each.id) && !tests.has(each.id)).map((each) => `${each.id} (${each.level}) is marked done, and no test title names it`),
    ...[...open.keys(), ...other.keys()].filter((id) => !known.has(id)).map((id) => `PROGRESS.md lists ${id}, which no requirement doc has`),
  ];
  const rows = (doc: string) =>
    all
      .filter((each) => each.doc === doc)
      .map((each) => `| ${each.id} | ${each.level} | ${open.has(each.id) ? `open: ${open.get(each.id)}` : other.has(each.id) ? other.get(each.id) : tests.has(each.id) ? [...tests.get(each.id)!].sort().join(", ") : "—"} |`);
  const table = [
    "# Requirements and their tests",
    "",
    "Generated by `bun scripts/requirements.ts --write` from the test titles, which carry the ids (DOCS-1). Don't edit it by hand: `verify` fails when it is out of date, or when a requirement marked done has no test.",
    "",
    ...DOCS.flatMap((doc) => [`## ${doc}`, "", "| Id | Level | Checked by |", "|---|---|---|", ...rows(doc), ""]),
  ].join("\n");
  return { problems, table };
}

if (import.meta.main) {
  const { problems, table } = check();
  if (process.argv.includes("--write")) writeFileSync(join(root, TABLE), table);
  else if (!existsSync(join(root, TABLE)) || readFileSync(join(root, TABLE), "utf8") !== table) problems.push(`${TABLE} is out of date: run bun scripts/requirements.ts --write`);
  for (const problem of problems) console.log(problem);
  process.exit(problems.length > 0 ? 1 : 0);
}
