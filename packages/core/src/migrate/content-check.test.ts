import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { comp, setup } from "../test/fixture";
import { checkContent } from "./check";

const components = [comp("Prose", { body: f.richText({ colors: "palette" }) })];
const article = page("article", { route: "/*path", fields: { title: f.text(), intro: f.richText({ colors: "palette" }) }, allow: components });
const config = defineConfig({ pages: [article], components, tokens: { palette: { purple: { $value: "#6d28d9" } } } });
const colored = (color: { token?: string; legacy?: string }, text = "x") => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text, marks: [{ type: "textColor", attrs: color }] }] }] });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
});
afterAll(() => ctx.raw.close());

test("RT-2: `cms check --content` counts legacy values by entry, in fields and in blocks, and the count drops when one is snapped to a token", async () => {
  const { cms } = ctx;
  const id = await cms.create("article", {
    title: "Two old colors",
    path: "/old",
    intro: colored({ legacy: "#e11d48" }),
    blocks: [{ id: "p1", type: "Prose", props: { body: colored({ legacy: "#e11d48" }) } }, { id: "p2", type: "Prose", props: { body: colored({ legacy: "#0ea5e9" }) } }],
  });
  await cms.create("article", { title: "Tokens only", path: "/new", intro: colored({ token: "palette.purple" }), blocks: [] });
  expect(await checkContent(ctx.db, config)).toEqual([{ entry: id, type: "article", where: "draft", count: 3, values: { "#e11d48": 2, "#0ea5e9": 1 } }]);
  await cms.save(id, { title: "Two old colors", path: "/old", intro: colored({ token: "palette.purple" }), blocks: [{ id: "p2", type: "Prose", props: { body: colored({ legacy: "#0ea5e9" }) } }] });
  expect((await checkContent(ctx.db, config))[0]).toMatchObject({ count: 1, values: { "#0ea5e9": 1 } });
});
