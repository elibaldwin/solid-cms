import { expect, test } from "bun:test";
import { walkBlocks } from "@cms/core";
import { instrument } from "@cms/core";
import { migrate } from "@cms/core/migrate";
import { createPgliteDb } from "@cms/core/pglite";
import { createCms } from "@cms/core/server";
import config from "../cms.config";
import migrations from "../migrations";
import { seedLarge } from "../src/seed/large";

test("DATA-7: the large seed builds a published dataset with deep reference chains, and pages still read in one round trip", async () => {
  const raw = await createPgliteDb();
  await migrate(raw, config, migrations);
  const { db, log } = instrument(raw);
  const cms = createCms({ config, db, migrations });

  // The same generator as the full-scale run, at a size that keeps this test quick.
  const scale = { categories: 4, products: 40, authors: 3, posts: 12, pages: 5, largePageBlocks: 50 };
  const created = await seedLarge(cms, scale);
  expect(created).toBe(1 + 4 + 40 + 3 + 12 + 5 + 1);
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
  await raw.close();
}, 120_000);
