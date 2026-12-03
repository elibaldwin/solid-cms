import { appendFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

// TEST-7: specs run in parallel against one database, so none may change an entry another spec changes or reads.
// Each test's browser traffic says what it changed (the editor's calls) and what it read (a page's cache tags, and
// the entries the editor opened). After the run, an entry changed by one spec file and changed or read by another,
// in the same project, fails it.

export interface AuditRecord {
  project: string;
  file: string;
  writes: string[];
  reads: string[];
  created: string[];
}

/** Where a call's arguments name the entries it changes, or reads by id. */
const WRITES: Record<string, (args: unknown[]) => unknown[]> = {
  saveDraft: (args) => [args[0]],
  publishEntry: (args) => [args[0]],
  unpublishEntry: (args) => [args[0]],
  deleteEntry: (args) => [args[0]],
  discardDraft: (args) => [args[0]],
  restoreVersion: (args) => [args[0]],
  scheduleChange: (args) => [args[0]],
  updateAsset: (args) => [args[0]],
  deleteAsset: (args) => [args[0]],
  publishEntries: (args) => (Array.isArray(args[0]) ? args[0] : []),
  unpublishEntries: (args) => (Array.isArray(args[0]) ? args[0] : []),
};
const READS: Record<string, (args: unknown[]) => unknown[]> = {
  loadPage: (args) => [args[0]],
  loadEntry: (args) => [args[0]],
  duplicateEntry: (args) => [args[0]],
};
const CREATES = new Set(["createEntry", "createPage", "duplicateEntry"]);

const ids = (values: unknown[]) => values.filter((value): value is string => typeof value === "string" && value !== "");

/** What one editor call changed, read or made, from its request and its answer. */
export function callEffects(call: string, args: unknown[], answer: unknown): { writes: string[]; reads: string[]; created: string[] } {
  const { value, error } = (answer ?? {}) as { value?: { ok?: boolean; id?: string }; error?: string };
  // A refused change (a delete of something in use, say) changed nothing.
  const done = error === undefined && value?.ok !== false;
  const made = CREATES.has(call) && done ? value : undefined;
  return { writes: done ? ids(WRITES[call]?.(args) ?? []) : [], reads: ids(READS[call]?.(args) ?? []), created: made?.id ? [made.id] : [] };
}

/** What a response's tags stand for, from `x-cms-tags` ("name=tag,…"): the names, in its order (PURGE-1). */
export const tagNames = (explained: string | undefined) => (explained ?? "").split(",").filter((each) => each !== "").map((each) => each.slice(0, each.lastIndexOf("=")));

/** A page's dependencies from what its cache tags stand for: entry ids, not the list, global or address tags. */
export const pageReads = (explained: string | undefined) => [...new Set(tagNames(explained).filter((name) => !name.includes(":")).map((name) => name.split("~")[0]!))];

export const auditDir = () => process.env.CMS_E2E_AUDIT;

export function record(entry: AuditRecord): void {
  const dir = auditDir();
  if (!dir || (entry.writes.length === 0 && entry.reads.length === 0)) return;
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, `${process.pid}.jsonl`), `${JSON.stringify(entry)}\n`);
}

/** The entries specs share unsafely: changed by one spec file and changed or read by another, in one project. */
export function conflicts(records: readonly AuditRecord[]): string[] {
  const found: string[] = [];
  for (const project of new Set(records.map((each) => each.project))) {
    const here = records.filter((each) => each.project === project);
    const created = new Set(here.flatMap((each) => each.created));
    const writers = new Map<string, Set<string>>();
    const readers = new Map<string, Set<string>>();
    for (const each of here) {
      for (const id of each.writes) if (!created.has(id)) writers.set(id, (writers.get(id) ?? new Set()).add(each.file));
      for (const id of each.reads) if (!created.has(id)) readers.set(id, (readers.get(id) ?? new Set()).add(each.file));
    }
    for (const [id, files] of writers) {
      const others = [...(readers.get(id) ?? [])].filter((file) => !files.has(file));
      if (files.size > 1) found.push(`[${project}] ${id} is changed by ${[...files].sort().join(" and ")}`);
      else if (others.length > 0) found.push(`[${project}] ${id} is changed by ${[...files][0]} and read by ${others.sort().join(", ")}`);
    }
  }
  return found.sort();
}

export function readRecords(dir: string): AuditRecord[] {
  let files: string[];
  try {
    files = readdirSync(dir);
  } catch {
    return [];
  }
  return files.flatMap((name) =>
    readFileSync(join(dir, name), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as AuditRecord),
  );
}

export const clearAudit = (dir: string) => rmSync(dir, { recursive: true, force: true });
