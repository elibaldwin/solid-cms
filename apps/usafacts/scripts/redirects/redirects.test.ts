import { expect, test } from "bun:test";
import { join } from "node:path";
import { parseRedirectFile, redirectPath } from "@cms/core/server";

test("REDIR-5: redirects.csv holds a line for each redirect the live site was found to make, each from a path to the end of its chain", async () => {
  const { lines, problems } = parseRedirectFile(await Bun.file(join(import.meta.dir, "../..", "redirects.csv")).text());
  expect(problems).toEqual([]);
  // Appendix A's 34, the 138 REDIR-6 found (2026-11-25), and the three old category addresses that lead to LIST-1's listings.
  expect(lines).toHaveLength(175);
  const froms = new Set(lines.map((line) => redirectPath(line.from)));
  expect(froms.size).toBe(lines.length);
  for (const line of lines) {
    expect(redirectPath(line.from), line.from).toBe(line.from);
    expect(redirectPath(line.to), line.to).toBe(line.to);
    expect(froms.has(line.to), `${line.to} is redirected too`).toBe(false);
  }
});
