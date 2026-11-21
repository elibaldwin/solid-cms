import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page, region } from "../schema/config";
import { f } from "../schema/fields";
import { fragmentType, menuType } from "../schema/types";
import { comp, setup } from "../test/fixture";
import { blockProp, groupsOf, hasBlock, linksOf, menuItems, regionComponentSql } from "./regions";

// A site as v5 left it: the header and footer composed from blocks, their links in menu entries.
const components = [
  comp("Masthead", { tagline: f.text() }),
  comp("SiteMenu", { menu: f.ref("menu", { required: true, select: { name: true } }) }),
  comp("Switch", {}),
  comp("Text", { text: f.text() }),
  comp("Columns", {}, { children: {} }),
  comp("Header", { tagline: f.text({ default: "Ours" }), links: f.array(f.object({ label: f.text(), to: f.link() })), switch: f.boolean() }),
  comp("Footer", { groups: f.array(f.object({ heading: f.text(), to: f.link(), links: f.array(f.object({ label: f.text(), to: f.link() })) })), note: f.text() }),
];
const config = defineConfig({ types: [fragmentType(), menuType()], pages: [page("landing", { route: "/*path", fields: { title: f.text() }, allow: ["Text"] })], components, layout: { regions: { header: region({ label: "Site header", blocks: {} }), footer: region({ label: "Site footer", blocks: {} }) } } });
const to = (ref: string) => ({ type: "internal", ref });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  await cms.create("landing", { title: "About", path: "/about", blocks: [] }, { id: "about" });
  await cms.publish("about");
  await cms.create("menu", { name: "main", items: [{ label: "About", to: to("about"), children: [{ label: "Hidden", to: to("about") }] }, { label: "Out", to: { type: "external", url: "https://example.com/" } }] }, { id: "menu-main" });
  await cms.publish("menu-main");
  await cms.create("menu", { name: "footer", items: [{ label: "Paper", to: to("about"), children: [{ label: "About us", to: to("about") }] }] }, { id: "menu-footer" });
  await cms.create("fragment", { name: "Site header", blocks: [{ id: "m", type: "Masthead", props: { tagline: "Since 1871" } }, { id: "s", type: "SiteMenu", props: { menu: "menu-main" } }, { id: "t", type: "Switch", props: {} }], params: [] }, { id: "region-header" });
  await cms.publish("region-header");
  await cms.save("region-header", { name: "Site header", blocks: [{ id: "m", type: "Masthead", props: { tagline: "Since 1872" } }, { id: "s", type: "SiteMenu", props: { menu: "menu-main" } }], params: [] });
  await cms.create("fragment", { name: "Site footer", blocks: [{ id: "c", type: "Columns", props: {}, slots: { children: [{ id: "s", type: "SiteMenu", props: { menu: "menu-footer" } }, { id: "x", type: "Text", props: { text: "Fictional." } }] } }], params: [] }, { id: "region-footer" });
});
afterAll(() => ctx.db.close());

test("REGION-5: a region's blocks become its component's fields, in every stage, its links read from the menu its blocks pointed at", async () => {
  const { cms, db } = ctx;
  await db.transaction(async (tx) => {
    await tx.query(regionComponentSql({ name: "header", component: "Header" }, { tagline: blockProp("Masthead", "tagline"), links: linksOf(menuItems(blockProp("SiteMenu", "menu"))), switch: hasBlock("Switch") }));
    await tx.query(regionComponentSql({ name: "footer", component: "Footer" }, { groups: groupsOf(menuItems(blockProp("SiteMenu", "menu"))), note: blockProp("Text", "text"), missing: blockProp("Nothing", "here") }));
  });
  const links = [{ label: "About", to: to("about") }, { label: "Out", to: { type: "external", url: "https://example.com/" } }];
  expect((await cms.get("region-header", "published"))!.data.blocks).toEqual([{ id: "header", type: "Header", props: { tagline: "Since 1871", links, switch: true } }]);
  expect((await cms.get("region-header", "draft"))!.data.blocks).toEqual([{ id: "header", type: "Header", props: { tagline: "Since 1872", links, switch: false } }]);
  // A menu that was never published is read as drafted; a prop with nothing to read is left to its default.
  expect((await cms.get("region-footer", "draft"))!.data.blocks).toEqual([{ id: "footer", type: "Footer", props: { groups: [{ heading: "Paper", to: to("about"), links: [{ label: "About us", to: to("about") }] }], note: "Fictional." } }]);
});
