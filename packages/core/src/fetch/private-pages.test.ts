import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { comp, setup } from "../test/fixture";

const text = comp("Text", { text: f.text() });
const article = page("article", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: ["Text"] });
const template = page("template", { route: "/templates/*path", fields: { title: f.text({ required: true }) }, allow: ["Text"], public: false });
const config = defineConfig({ pages: [article, template], components: [text] });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
});
afterAll(() => ctx.raw.close());

test("BASE-2: a page type that isn't public is never served, and is still read as a draft by the editor's preview", async () => {
  const { cms } = ctx;
  const made = await cms.create("template", { title: "A template", path: "/templates/one", blocks: [{ id: "t", type: "Text", props: { text: "Hi" } }] });
  await cms.publish(made);
  const shown = await cms.create("article", { title: "An article", path: "/one", blocks: [] });
  await cms.publish(shown);

  expect((await cms.fetchPage("/templates/one")).page).toBeNull();
  expect((await cms.fetchPage("/one")).page?.fields.title).toBe("An article");
  expect((await cms.fetchPage("/templates/one", { stage: "draft" })).page?.fields.title).toBe("A template");
});
