import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { instantiateTemplate } from "../content/templates";
import { defineConfig } from "../config/define";
import { page, routeMatches } from "../schema/config";
import { f } from "../schema/fields";
import { type } from "../schema/types";
import { AccessDeniedError } from "../server";
import { comp, setup } from "../test/fixture";

const settings = type("settings", { name: f.text() }, { singleton: true });
const components = [comp("Text", { body: f.text({ required: true }) }), comp("Box", {}, { children: {} }), comp("Link", { to: f.link() })];
const landing = page("landing", {
  route: "/*path",
  fields: { title: f.text({ required: true }) },
  allow: components,
  templates: [
    {
      name: "story",
      label: "A story",
      blocks: [
        { type: "Text", props: { body: "A headline" } },
        { type: "Box", slots: { children: [{ type: "Text", props: { body: "First paragraph." } }, { type: "Text", props: { body: "Second." } }] } },
      ],
    },
  ],
});
const post = page("post", { route: "/blog/:slug", fields: { title: f.text({ required: true }) }, allow: ["Text"] });
const input = { types: [settings], pages: [landing, post], components };
const config = defineConfig({ ...input, access: { landing: { create: ({ user }) => user?.role !== "reader" } } });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
});
afterAll(() => ctx.raw.close());
const make = (path: string, title = path, kind = "landing") => ctx.cms.create(kind, { title, path, blocks: [] });

describe("PLAT-6: page templates", () => {
  test("a template is a block tree in code; each page made from it has ids of its own", async () => {
    const template = config.pages.get("landing")!.templates[0]!;
    const first = instantiateTemplate(template);
    const second = instantiateTemplate(template);
    expect(first.map((block) => block.type)).toEqual(["Text", "Box"]);
    expect(first[1]!.slots!.children!.map((block) => block.props.body)).toEqual(["First paragraph.", "Second."]);
    const ids = (blocks: typeof first) => blocks.flatMap((block) => [block.id, ...(block.slots?.children ?? []).map((child) => child.id)]);
    expect(new Set([...ids(first), ...ids(second)]).size).toBe(8);
    // A page made from it is valid as it stands, and editing it doesn't touch the template.
    const id = await ctx.cms.create("landing", { title: "From a template", path: "/from-template", blocks: first });
    first[0]!.props.body = "Changed";
    expect(template.blocks[0]!.props).toEqual({ body: "A headline" });
    expect((await ctx.cms.get(id))?.data.blocks).toHaveLength(2);
    expect(config.pages.get("post")!.templates).toEqual([]);
    expect(() => defineConfig({ ...input, pages: [page("bad", { route: "/*path", allow: ["Text"], templates: [{ name: "x", blocks: [{ type: "Nope" }] }] })] })).toThrow(/Template "x" of page type "bad" uses unknown component "Nope"/);
  });
});

describe("PLAT-6: a page's path", () => {
  test("a path is an address: it has the right shape, fits its type's route, and is no other page's", async () => {
    expect(routeMatches("/*path", "/")).toBe(true);
    expect(routeMatches("/*path", "/a/b/c")).toBe(true);
    expect(routeMatches("/blog/:slug", "/blog/hello")).toBe(true);
    expect(routeMatches("/blog/:slug", "/blog/a/b")).toBe(false);
    expect(routeMatches("/blog/:slug", "/blogs/hello")).toBe(false);
    expect(routeMatches("/docs.v2/:page", "/docsXv2/intro")).toBe(false);

    await expect(make("about")).rejects.toThrow(/path: must start with \//);
    await expect(make("/about us")).rejects.toThrow(/can't contain spaces/);
    await expect(make("/about?x=1")).rejects.toThrow(/can't contain spaces, \? or #/);
    await expect(make("/about/")).rejects.toThrow(/end with \//);
    await expect(make("/a//b")).rejects.toThrow(/empty part/);
    await expect(make("/news/today", "Post", "post")).rejects.toThrow(/doesn't fit this page type's address, \/blog\/<slug>/);

    const first = await make("/taken");
    // No other page, of any type, draft or published, may have it. The page itself may keep it.
    await expect(make("/taken")).rejects.toThrow(/path: is the address of another page/);
    await ctx.cms.save(first, { title: "Still here", path: "/taken", blocks: [] });
    await make("/blog/shared", "A post", "post");
    await expect(make("/blog/shared")).rejects.toThrow(/another page/);
    await ctx.cms.publish(first);
    await ctx.cms.save(first, { title: "Moving", path: "/moved-draft", blocks: [] });
    // Its published address is still its own while the move is only a draft.
    await expect(make("/taken")).rejects.toThrow(/another page/);
    await expect(make("/moved-draft")).rejects.toThrow(/another page/);
  });

  test("page tables are indexed by path, by its words for the editor's lists (FILTER-7), and by its parts for the tree's order (TABLE-9)", async () => {
    const { rows } = await ctx.db.query<{ indexname: string }>("select indexname from pg_indexes where tablename in ('cms_t_landing', 'cms_t_post') and indexname like '%path%' order by 1");
    expect(rows.map((row) => row.indexname)).toEqual(["cms_t_landing_path_idx", "cms_t_landing_path_tree_idx", "cms_t_landing_path_trgm_idx", "cms_t_post_path_idx", "cms_t_post_path_tree_idx", "cms_t_post_path_trgm_idx"]);
  });
});

describe("PLAT-6: redirects", () => {
  test("a published page that moves leaves a redirect that follows it, and a page that arrives replaces one", async () => {
    const { cms } = ctx;
    const id = await make("/old", "Mover");
    const move = async (path: string) => {
      await cms.save(id, { title: "Mover", path, blocks: [] });
      await cms.publish(id);
    };
    await cms.publish(id);
    expect(await cms.redirects.resolve("/old")).toBeNull();

    // A move that is only a draft changes nothing for visitors.
    await cms.save(id, { title: "Mover", path: "/new", blocks: [] });
    expect(await cms.redirects.resolve("/old")).toBeNull();
    await cms.publish(id);
    expect(await cms.redirects.resolve("/old")).toBe("/new");
    expect((await cms.fetchPage("/new")).page?.id).toBe(id);
    expect((await cms.fetchPage("/old")).page).toBeNull();

    // It moves again: both earlier addresses lead to where it is now, in one step.
    await move("/newer");
    expect(await cms.redirects.resolve("/old")).toBe("/newer");
    expect(await cms.redirects.resolve("/new")).toBe("/newer");
    // And back: its own address is no redirect, and the others follow it home.
    await move("/old");
    expect(await cms.redirects.resolve("/old")).toBeNull();
    expect(await cms.redirects.resolve("/newer")).toBe("/old");

    // Another page published where a redirect was takes its place.
    const other = await make("/new", "Newcomer");
    await cms.publish(other);
    expect(await cms.redirects.resolve("/new")).toBeNull();
    expect((await cms.redirects.list()).map((row) => `${row.path} -> ${row.to}`)).toEqual(["/newer -> /old"]);

    // A redirect to a page that isn't published leads nowhere, and goes with the page when it is deleted.
    await cms.unpublish(id);
    expect(await cms.redirects.resolve("/newer")).toBeNull();
    await cms.delete(id);
    expect(await cms.redirects.list()).toEqual([]);
  });
});

describe("PLAT-6: duplicating", () => {
  test("a copy is a draft with the same content, its own block ids, and an address beside the original's", async () => {
    const { cms } = ctx;
    const home = await make("/", "Home");
    const target = await make("/linked", "Linked");
    const blocks = [
      { id: "one", type: "Text", props: { body: "Hello" } },
      { id: "box", type: "Box", props: {}, slots: { children: [{ id: "two", type: "Link", props: { to: { type: "internal", ref: target } } }] } },
    ];
    const original = await cms.create("landing", { title: "Original", path: "/original", blocks });
    await cms.publish(target);
    await cms.publish(original);

    const copy = await cms.duplicate(original);
    const made = (await cms.get(copy))!;
    expect(made).toMatchObject({ type: "landing", published: false, data: { title: "Original (copy)", path: "/original-copy" } });
    const copied = made.data.blocks as typeof blocks;
    expect(copied.map((block) => block.type)).toEqual(["Text", "Box"]);
    expect(copied[1]!.slots!.children![0]!.props).toEqual({ to: { type: "internal", ref: target } });
    expect([copied[0]!.id, copied[1]!.id, copied[1]!.slots!.children![0]!.id].some((id) => ["one", "box", "two"].includes(id))).toBe(false);
    // Its references are its own rows, so what it links to knows about it too.
    expect((await cms.whereUsed(target)).map((usage) => usage.id).sort()).toEqual([copy, original].sort());

    expect(((await cms.get(await cms.duplicate(original)))!.data as { path: string }).path).toBe("/original-copy-2");
    expect(((await cms.get(await cms.duplicate(home)))!.data as { path: string }).path).toBe("/home-copy");
    // The original is untouched.
    expect((await cms.get(original, "published"))?.data).toMatchObject({ title: "Original", path: "/original" });

    const only = await cms.create("settings", { name: "Site" });
    await expect(cms.duplicate(only)).rejects.toThrow(/only ever one settings/);
    // Making a copy is making an entry: whoever may not create may not duplicate.
    await expect(cms.as({ id: "r", role: "reader" }).duplicate(original)).rejects.toThrow(AccessDeniedError);
    expect(await cms.as({ id: "e", role: "editor" }).duplicate(original)).toBeString();
  });
});
