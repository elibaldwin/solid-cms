import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { f } from "../schema/fields";
import { type } from "../schema/types";
import { setup } from "../test/fixture";

const agency = type("agency", { name: f.text({ required: true }), code: f.text({ unique: true }) });
const badge = type("badge", { name: f.text({ required: true }), number: f.number({ unique: true, required: true }) });
let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(defineConfig({ types: [agency, badge] }));
});
afterAll(async () => {
  await ctx.raw.close();
});

const refused = (work: Promise<unknown>) => work.then(() => undefined, (error: { issues?: unknown[] }) => error.issues ?? error);

test("UNIQUE-1: a value another entry holds, in its draft or published, is refused and the entry is named; empty values and other fields aren't", async () => {
  const census = await ctx.cms.create("agency", { name: "Census Bureau", code: "CB" });
  await ctx.cms.publish(census);
  const taken = [{ path: "code", message: "is already used by “Census Bureau”", entry: { id: census, type: "agency", label: "Census Bureau" } }];
  expect(await refused(ctx.cms.create("agency", { name: "Labor Statistics", code: "CB" }))).toEqual(taken);
  // Compared as written.
  const labor = await ctx.cms.create("agency", { name: "Labor Statistics", code: "cb" });
  // A draft's value is taken too.
  await ctx.cms.save(census, { name: "Census Bureau", code: "USCB" });
  expect(await refused(ctx.cms.save(labor, { name: "Labor Statistics", code: "USCB" }))).toEqual([{ ...taken[0], message: "is already used by “Census Bureau”", path: "code" }]);
  // ...and so is the published one, while the draft holds another.
  expect(await refused(ctx.cms.save(labor, { name: "Labor Statistics", code: "CB" }))).toEqual(taken);
  // Any number may be empty, and an entry keeps its own value.
  await ctx.cms.create("agency", { name: "Energy Information" });
  await ctx.cms.create("agency", { name: "Treasury", code: "  " });
  await ctx.cms.save(census, { name: "Census", code: "USCB" });
});

test("UNIQUE-1: two saves of one value at once can't both pass", async () => {
  const results = await Promise.allSettled([ctx.cms.create("agency", { name: "One", code: "SAME" }), ctx.cms.create("agency", { name: "Two", code: "SAME" })]);
  expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
});

test("UNIQUE-1: a copy is made without the value, or with one given for it, and a restore to a value taken since is refused", async () => {
  const first = await ctx.cms.create("badge", { name: "First", number: 1 });
  const copied = await ctx.cms.create("agency", { name: "Copied", code: "COPY" });
  const copy = await ctx.cms.duplicate(copied);
  expect((await ctx.cms.get(copy))?.data.code).toBeUndefined();
  // A required one is given its own, or the copy isn't made.
  expect(await refused(ctx.cms.duplicate(first))).toEqual([{ path: "number", message: "is required" }]);
  const second = await ctx.cms.duplicate(first, { values: { number: 2 } });
  expect((await ctx.cms.get(second))?.data.number).toBe(2);
  expect(await refused(ctx.cms.duplicate(first, { values: { number: 2 } }))).toMatchObject([{ path: "number", entry: { id: second } }]);

  await ctx.cms.publish(copied);
  await ctx.cms.save(copied, { name: "Copied", code: "MOVED" });
  await ctx.cms.publish(copied);
  await ctx.cms.save(copy, { name: "Copied (copy)", code: "COPY" });
  const version = (await ctx.cms.versions(copied)).find((each) => each.version === 1)!.version;
  expect(await refused(ctx.cms.restore(copied, version))).toMatchObject([{ path: "code", entry: { id: copy } }]);
});

test("UNIQUE-1: only a text, number or date field can be marked", () => {
  expect(() => defineConfig({ types: [type("place", { name: f.text(), tags: f.array(f.text(), { unique: true }) })] })).toThrow('Field "tags" of type "place" is marked unique, which only a text, number or date field can be.');
});
