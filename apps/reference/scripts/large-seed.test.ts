import { expect, test } from "bun:test";
import { walkBlocks, type Block } from "@cms/core";
import { instrument } from "@cms/core";
import { migrate } from "@cms/core/migrate";
import { createCms } from "@cms/core/server";
import { createTestDb } from "@cms/core/testing";
import config from "../cms.config";
import migrations from "../migrations";
import { seedLarge } from "../src/seed/large";

test("DATA-7: the large seed builds a published dataset with deep reference chains, and pages still read in one round trip", async () => {
  const raw = await createTestDb();
  await migrate(raw, config, migrations);
  const { db, log } = instrument(raw);
  const cms = createCms({ config, db, migrations });

  // The same generator as the full-scale run, at a size that keeps this test quick.
  const scale = { categories: 4, products: 40, authors: 3, posts: 12, pages: 5, largePageBlocks: 50, fragmentRows: 4 };
  const created = await seedLarge(cms, scale);
  // An asset, the entries, the pages and the large page; then three fragments and the two pages that compare them.
  expect(created).toBe(1 + 4 + 40 + 3 + 12 + 5 + 1 + 3 + 2);
  expect(await cms.count("product")).toBe(40);

  // A chain: each product is related to the next three, all the way along.
  const chain = await cms.find("product", { where: { id: "gen-prod-0" }, select: { related: { name: true, related: { name: true, related: { name: true } } } } });
  const depth3 = (chain[0]?.related as { related: { related: { name: string }[] }[] }[] | undefined)?.[0]?.related[0]?.related[0]?.name;
  expect(depth3).toBe("Product 3");

  log.reset();
  const { page, deps } = await cms.fetchPage("/large");
  expect(log.count).toBe(1);
  expect([...walkBlocks(page?.blocks ?? [])].length).toBe(50);
  expect(deps.length).toBeGreaterThan(20);

  // FRAG-6: the same content as fragments nested three deep and as the same blocks written out. Both read in one
  // round trip, and what a visitor is shown is the same: the fragments leave no block of their own behind.
  const shown = (blocks: readonly Block[]): unknown[] =>
    blocks.flatMap((block) => (block.type === "Fragment" ? shown(block.slots?.content ?? []) : [{ type: block.type, props: block.props, slots: Object.fromEntries(Object.entries(block.slots ?? {}).map(([name, children]) => [name, shown(children)])) }]));
  log.reset();
  const nested = await cms.fetchPage("/fragments-nested");
  const inlined = await cms.fetchPage("/fragments-inlined");
  expect(log.count).toBe(2);
  expect(shown(nested.page!.blocks)).toEqual(shown(inlined.page!.blocks));
  expect(shown(nested.page!.blocks)).toHaveLength(4);
  expect(nested.deps).toEqual(expect.arrayContaining(["gen-frag-row", "gen-frag-card", "gen-frag-badge"]));
  await raw.close();
}, 120_000);
