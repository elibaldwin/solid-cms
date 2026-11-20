import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { type } from "../schema/types";
import { comp, setup } from "../test/fixture";
import { migrateContent } from "./content";

// SCALE-4: the content pass reads a page of rows at a time, keeps each row's references as its content has them, and
// is skipped when the content is already at the current components.
const topic = type("topic", { name: f.text({ required: true }) });
const card = (version: number) =>
  version === 1
    ? comp("Card", { size: f.text(), topic: f.ref("topic", { select: { name: true } }) })
    : { ...comp("Card", { spacing: f.text(), topic: f.ref("topic", { select: { name: true } }) }), version: 2, migrations: { 2: ({ size, ...rest }: Record<string, unknown>) => ({ ...rest, ...(size === undefined ? {} : { spacing: size }) }) } };
const configAt = (version: number) => defineConfig({ types: [topic], pages: [page("landing", { route: "/*path", fields: { title: f.text() }, allow: ["Card"] })], components: [card(version)] });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(configAt(1));
  await ctx.cms.create("topic", { name: "Rain" }, { id: "t1" });
  await ctx.cms.publish("t1");
  for (let n = 0; n < 7; n++) {
    await ctx.cms.create("landing", { title: `Page ${n}`, path: `/p${n}`, blocks: [{ id: `c${n}`, type: "Card", props: { size: "XL", topic: "t1" } }] }, { id: `p${n}` });
    if (n % 2 === 0) await ctx.cms.publish(`p${n}`);
  }
});
afterAll(() => ctx.raw.close());

test("SCALE-4: a version upgrade rewrites every row in small batches, references kept; a second pass has nothing to do", async () => {
  const refs = async () => (await ctx.raw.query<{ n: string }>("select count(*)::text as n from cms_refs where target_id = 't1'")).rows[0]!.n;
  const before = await refs();
  // Four published pages and seven drafts' rows... each a row of its own, read two at a time.
  expect(await migrateContent(ctx.raw, configAt(2), { batch: 2 })).toBe(7);
  const { rows } = await ctx.raw.query<{ props: Record<string, unknown> }>("select blocks->0->'props' as props from cms_t_landing order by entry_id, stage");
  expect(rows.every((row) => row.props.spacing === "XL" && !("size" in row.props))).toBe(true);
  expect(await refs()).toBe(before);
  // Already at version 2: skipped, unless forced, which then finds nothing to change.
  expect(await migrateContent(ctx.raw, configAt(2), { batch: 2 })).toBe(0);
  expect(await migrateContent(ctx.raw, configAt(2), { batch: 2, force: true })).toBe(0);
  expect(await refs()).toBe(before);
});
