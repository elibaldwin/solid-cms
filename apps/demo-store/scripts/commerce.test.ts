import { expect, test } from "bun:test";
import { instrument } from "@cms/core";
import { migrate } from "@cms/core/migrate";
import { createCms } from "@cms/core/server";
import { createTestDb, PAGE_READ_STEPS } from "@cms/core/testing";
import config from "../cms.config";
import { startCommerce } from "../commerce/server";
import migrations from "../migrations";
import { seedStore } from "../src/seed";
import { mediaLibrary } from "@cms/host/site";

// DEMO-STORE-3: the round-trip harness counts the commerce platform's calls too. Every page reads in the same number of database round trips
// and at most one call to the platform, however many products it shows, in grids, queries, fragments or text.
test("DEMO-STORE-1 and DEMO-STORE-3: the catalog, and the same database round trips and one commerce call per page", async () => {
  const commerce = startCommerce(0);
  process.env.COMMERCE_URL = `http://localhost:${commerce.port}`;
  const { commerceSource } = await import("../src/server/commerce");
  const raw = await createTestDb();
  await migrate(raw, config, migrations);
  const { db, log } = instrument(raw);
  const cms = createCms({ config, db, migrations, sources: { commerce: commerceSource } });
  await seedStore(cms, mediaLibrary(cms, `.data/media/test-${process.pid}`));
  // DEMO-STORE-1: around sixty products in eight collections, each with an offer on the platform.
  const all = (await cms.find("product", { select: { title: true, offer: true, collection: { title: true } }, limit: 500 })) as unknown as { offer: unknown; collection: { title: string } }[];
  expect(all.length).toBeGreaterThanOrEqual(55);
  expect(new Set(all.map((product) => product.collection.title)).size).toBe(8);
  expect(all.every((product) => typeof product.offer === "string")).toBe(true);
  const calls = async () => ((await (await fetch(`${process.env.COMMERCE_URL}/stats`)).json()) as { products: number }).products;
  try {
    for (const path of ["/", "/collections/shelter", "/products/larchfold-2-tent", "/campaigns/autumn-on-the-ridge", "/journal/holloway-tinworks"]) {
      const before = await calls();
      log.reset();
      const { page, deps } = await cms.fetchPage(path, { url: { sort: "lightest" } });
      expect(page, path).not.toBeNull();
      expect(log.count, path).toBe(PAGE_READ_STEPS);
      expect((await calls()) - before, path).toBe(1);
      expect(deps.some((dep) => dep.startsWith("external:commerce:")), path).toBe(true);
    }
    // A page that shows no product makes no call at all.
    const before = await calls();
    await cms.fetchPage("/about");
    expect(await calls()).toBe(before);
  } finally {
    await raw.close();
    await commerce.stop(true);
  }
}, 120_000);
