import { expect, test } from "bun:test";
import { callEffects, conflicts, pageReads, type AuditRecord } from "./audit";

const rec = (file: string, change: Partial<AuditRecord>, project = "dev"): AuditRecord => ({ project, file, writes: [], reads: [], created: [], ...change });

test("TEST-7: an entry changed by one spec and changed or read by another in the same project is a conflict", () => {
  expect(
    conflicts([
      rec("a.spec.ts", { writes: ["page-x"] }),
      rec("b.spec.ts", { writes: ["page-x"] }),
      rec("c.spec.ts", { writes: ["page-y"] }),
      rec("d.spec.ts", { reads: ["page-y"] }),
      // Changing and reading one's own entry, or reading what nobody changes, is fine.
      rec("e.spec.ts", { writes: ["page-z"], reads: ["page-z", "page-home"] }),
      rec("f.spec.ts", { reads: ["page-home"] }),
      // A spec's own new entry, and another server's database, are its own.
      rec("g.spec.ts", { created: ["new-1"], writes: ["new-1"] }),
      rec("h.spec.ts", { reads: ["new-1"] }),
      rec("a.spec.ts", { reads: ["page-x"] }, "prod"),
    ]),
  ).toEqual(["[dev] page-x is changed by a.spec.ts and b.spec.ts", "[dev] page-y is changed by c.spec.ts and read by d.spec.ts"]);
});

test("TEST-7: what an editor call changed, read or made; a refused change changed nothing", () => {
  expect(callEffects("publishEntry", ["page-a", {}], { value: { ok: true } })).toEqual({ writes: ["page-a"], reads: [], created: [] });
  expect(callEffects("deleteEntry", ["cat-travel"], { value: { ok: false } })).toEqual({ writes: [], reads: [], created: [] });
  expect(callEffects("publishEntries", [["a", "b"]], { value: { ok: true } }).writes).toEqual(["a", "b"]);
  expect(callEffects("createPage", ["landing", {}], { value: { ok: true, id: "new" } }).created).toEqual(["new"]);
  expect(callEffects("loadPage", ["page-home"], { value: null }).reads).toEqual(["page-home"]);
  expect(pageReads("page-home=0000000001,menu-main=0000000002,menu-main~1ab=0000000003,g:menu=0000000004,l:2cd:x=0000000005,a:/about=0000000006")).toEqual(["page-home", "menu-main"]);
});
