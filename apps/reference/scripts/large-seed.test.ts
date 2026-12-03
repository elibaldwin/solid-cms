import { expect, test } from "bun:test";
import { walkBlocks, type Block } from "@cms/core";
import { instrument } from "@cms/core";
import { migrate } from "@cms/core/migrate";
import { createCms } from "@cms/core/server";
import { createTestDb, PAGE_READ_STEPS } from "@cms/core/testing";
import type { Db } from "@cms/core";
import config from "../cms.config";
import migrations from "../migrations";
import { seedLarge } from "../src/seed/large";

test("DATA-7: the large seed builds a published dataset with deep reference chains, and pages still read in the same round tripss", async () => {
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
  expect(log.count).toBe(PAGE_READ_STEPS);
  expect([...walkBlocks(page?.blocks ?? [])].length).toBe(50);
  expect(deps.length).toBeGreaterThan(20);

  // FRAG-6: the same content as fragments nested three deep and as the same blocks written out. Both read in one
  // round trip, and what a visitor is shown is the same: the fragments leave no block of their own behind.
  const shown = (blocks: readonly Block[]): unknown[] =>
    blocks.flatMap((block) => (block.type === "Fragment" ? shown(block.slots?.content ?? []) : [{ type: block.type, props: block.props, slots: Object.fromEntries(Object.entries(block.slots ?? {}).map(([name, children]) => [name, shown(children)])) }]));
  log.reset();
  const nested = await cms.fetchPage("/fragments-nested");
  const inlined = await cms.fetchPage("/fragments-inlined");
  expect(log.count).toBe(2 * PAGE_READ_STEPS);
  expect(shown(nested.page!.blocks)).toEqual(shown(inlined.page!.blocks));
  expect(shown(nested.page!.blocks)).toHaveLength(4);
  expect(nested.deps).toEqual(expect.arrayContaining(["gen-frag-row", "gen-frag-card", "gen-frag-badge"]));
  await raw.close();
}, 120_000);

test("READ-2: on the large seed, a list of posts filtered on their tags reads them by the tags' index, and a list given no tags reads no post", async () => {
  const raw = await createTestDb();
  await migrate(raw, config, migrations);
  const sent: { sql: string; params: readonly unknown[] }[] = [];
  const db: Db = { ...raw, query: (sql, params, options) => (sent.push({ sql, params: params ?? [] }), raw.query(sql, params, options)) };
  const cms = createCms({ config, db, migrations });
  await seedLarge(cms, { categories: 2, products: 4, authors: 2, posts: 60, pages: 1, largePageBlocks: 5, fragmentRows: 1 });
  await raw.query("analyze cms_t_blog_post");
  type Node = { "Relation Name"?: string; "Index Name"?: string; "Actual Rows"?: number; "Rows Removed by Filter"?: number; Plans?: Node[] };
  const flat = (node: Node): Node[] => [node, ...(node.Plans ?? []).flatMap(flat)];
  const literal = (value: unknown) => (Array.isArray(value) ? `'{${value.map((each) => JSON.stringify(String(each))).join(",")}}'` : value === null ? "null" : `'${String(value).replaceAll("'", "''")}'`);
  // The plan of the statement a find sends, with only scans by an index's bitmap left to it: at this size reading every
  // post, or all of them in order by key, is cheaper, and what is shown is that the filter as written is one an index serves.
  const plan = async (tags: string[]) => {
    sent.length = 0;
    const found = await cms.find("blogPost", { where: { tags: { hasAny: tags } }, select: { title: true } });
    const statement = sent.at(-1)!;
    const nodes = await raw.transaction(async (tx) => {
      await tx.query("set local enable_seqscan = off");
      await tx.query("set local enable_indexscan = off");
      await tx.query("deallocate all");
      await tx.query(`prepare read2 as ${statement.sql}`);
      const { rows } = await tx.query<Record<string, unknown>>(`explain (analyze, format json) execute read2${statement.params.length > 0 ? `(${statement.params.map(literal).join(", ")})` : ""}`);
      await tx.query("deallocate read2");
      return flat((rows[0]!["QUERY PLAN"] as [{ Plan: Node }])[0].Plan);
    });
    return { found, nodes };
  };
  const tagged = await plan(["tag-3"]);
  expect(tagged.found).toHaveLength(5);
  expect(tagged.nodes.map((node) => node["Index Name"])).toContain("cms_t_blog_post_tags_list_idx");
  const none = await plan([]);
  expect(none.found).toEqual([]);
  const read = none.nodes.filter((node) => node["Relation Name"] === "cms_t_blog_post");
  expect(read.reduce((sum, node) => sum + (node["Actual Rows"] ?? 0) + (node["Rows Removed by Filter"] ?? 0), 0)).toBe(0);
  await raw.close();
}, 120_000);
