import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { region } from "../schema/config";
import { f } from "../schema/fields";
import { fragmentType, type } from "../schema/types";
import { ensureRegions } from "../server";
import { refillRegions } from "../regions-refill";
import { comp, setup } from "../test/fixture";

// SHELL-1: a site that brings its header as content fills the header region from it, once, when the region is made.
const menu = type("menu", { heading: f.text({ required: true }), items: f.array(f.object({ title: f.text(), url: f.text() })) });
const bar = comp("Bar", { heading: f.text({ default: "Untitled" }), items: f.array(f.object({ title: f.text(), url: f.text() }), { default: [] }) });
const config = defineConfig({
  types: [fragmentType(), menu],
  components: [bar],
  layout: {
    regions: {
      header: region({
        label: "Site header",
        component: "Bar",
        initial: async (read) => {
          const [found] = await read.find("menu", { select: { heading: true, items: true }, limit: 1 });
          return found ? { heading: found.heading, items: found.items } : {};
        },
      }),
    },
  },
});

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
});
afterAll(() => ctx.raw.close());

test("SHELL-1: a component region is filled from the site's content when it is first made, and kept after", async () => {
  const { cms } = ctx;
  const made = await cms.create("menu", { heading: "Topics", items: [{ title: "Economy", url: "/economy" }] });
  await cms.publish(made);
  expect(await ensureRegions(cms, config)).toEqual(["region-header"]);
  expect((await cms.get("region-header", "published"))?.data.blocks).toEqual([{ id: "header", type: "Bar", props: { heading: "Topics", items: [{ title: "Economy", url: "/economy" }] } }]);

  // Made once: a later change to the content doesn't rewrite the region, which is edited for itself.
  await cms.save(made, { heading: "Changed", items: [] });
  await cms.publish(made);
  expect(await ensureRegions(cms, config)).toEqual([]);
  expect((await cms.get("region-header", "published"))?.data.blocks).toMatchObject([{ props: { heading: "Topics" } }]);

  // After an import into a reset database, the regions are filled from the content again.
  expect(await refillRegions(cms, config)).toEqual(["region-header"]);
  expect((await cms.get("region-header", "published"))?.data.blocks).toEqual([{ id: "header", type: "Bar", props: { heading: "Changed", items: [] } }]);
});
