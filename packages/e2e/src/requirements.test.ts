import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { decisions } from "../../../scripts/decisions";
import { check, TABLE } from "../../../scripts/requirements";

test("DOCS-1: every requirement marked done has a test whose title names it, or a check PROGRESS.md names, and the table is current", () => {
  const { problems, table } = check();
  expect(problems).toEqual([]);
  expect(readFileSync(join(import.meta.dir, "..", "..", "..", TABLE), "utf8")).toBe(table);
});

test("DOCS-2: every decision has a status line, and DECISIONS.md's index lists them all as they are", () => {
  expect(decisions().problems).toEqual([]);
});
