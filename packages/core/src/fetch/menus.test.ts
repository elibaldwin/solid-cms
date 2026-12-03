import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { menuType, type, type MenuItem } from "../schema/types";
import { ReferencedError, type GlobalSelect } from "../server";
import { type InvalidationEvent } from "../cache/invalidation";
import { comp, entriesOf, reaches, setup } from "../test/fixture";
import { PAGE_READ_STEPS } from "../db/instrument";

const menu = menuType();
const product = type("product", { name: f.text({ required: true }) });
const promo = type("promo", {
  title: f.text({ required: true }),
  cta: f.link(),
  picks: f.array(f.object({ note: f.text(), product: f.ref(product, { select: { name: true } }) })),
});
const landing = page("landing", { route: "/*path", fields: { title: f.text({ required: true }), promo: f.ref(promo, { select: { title: true, cta: true, picks: true } }) }, allow: ["Text"] });
const config = defineConfig({ types: [menu, product, promo], pages: [landing], components: [comp("Text", { body: f.text() })] });

let ctx: Awaited<ReturnType<typeof setup>>;
const ids = { home: "", about: "", team: "", hidden: "", main: "", footer: "" };
const to = (ref: string) => ({ type: "internal" as const, ref });
const globals: Record<string, GlobalSelect> = { nav: { type: "menu", select: { items: true }, where: { name: "main" } }, footer: { type: "menu", select: { name: true, items: true }, where: { name: "footer" } } };

beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  const make = (path: string) => cms.create("landing", { title: path, path, blocks: [] });
  ids.home = await make("/");
  ids.about = await make("/about");
  ids.team = await make("/about/team");
  ids.hidden = await make("/hidden");
  for (const id of [ids.home, ids.about, ids.team]) await cms.publish(id);
  ids.main = await cms.create("menu", {
    name: "main",
    items: [
      { label: "Home", to: to(ids.home) },
      { label: "About", to: to(ids.about), children: [{ label: "Team", to: to(ids.team), children: [{ label: "Elsewhere", to: { type: "external", url: "https://example.com" } }] }] },
      { label: "Soon", to: to(ids.hidden) },
    ],
  });
  ids.footer = await cms.create("menu", { name: "footer", items: [{ label: "About", to: to(ids.about) }] });
});
afterAll(() => ctx.raw.close());

describe("PLAT-7: menus", () => {
  test("a menu's links to pages are references: indexed, protecting what they point at, and blocking publication", async () => {
    const { cms, db } = ctx;
    const { rows } = await db.query<{ path: string; target_id: string }>("select path, target_id from cms_refs where source_id = $1 and stage = 'draft' order by path", [ids.main]);
    expect(rows).toEqual([
      { path: "items.0.to", target_id: ids.home },
      { path: "items.1.children.0.to", target_id: ids.team },
      { path: "items.1.to", target_id: ids.about },
      { path: "items.2.to", target_id: ids.hidden },
    ]);
    expect((await cms.whereUsed(ids.about)).map((usage) => `${usage.type} ${usage.path}`).sort()).toEqual(["menu items.0.to", "menu items.1.to"]);
    await expect(cms.delete(ids.about)).rejects.toThrow(ReferencedError);
    // A menu can't be published while it points at a page that isn't.
    await expect(cms.publish(ids.main)).rejects.toThrow(/items\.2\.to points at unpublished/);
    await expect(cms.create("menu", { name: "bad", items: [{ label: "", to: to(ids.home) }] })).rejects.toThrow(/items\.0\.label: is required/);
    await expect(cms.create("menu", { name: "bad", items: [{ label: "Gone", to: to("no-such-page") }] })).rejects.toThrow(/references missing entry/);
  });

  test("a menu read with a page arrives with every address filled in, at every depth, in the page's same round trips", async () => {
    const { cms, log } = ctx;
    await cms.save(ids.main, { name: "main", items: (await cms.get(ids.main))!.data.items });
    await cms.publish(ids.hidden);
    await cms.publish(ids.main);
    await cms.publish(ids.footer);

    log.reset();
    const result = await cms.fetchPage<{ nav: { items: MenuItem[] }; footer: { name: string; items: MenuItem[] } }>("/about", { globals });
    expect(log.count).toBe(PAGE_READ_STEPS);
    expect(result.globals.nav.items).toEqual([
      { label: "Home", to: { type: "internal", ref: ids.home, href: "/" } },
      {
        label: "About",
        to: { type: "internal", ref: ids.about, href: "/about" },
        children: [{ label: "Team", to: { type: "internal", ref: ids.team, href: "/about/team" }, children: [{ label: "Elsewhere", to: { type: "external", url: "https://example.com", href: "https://example.com" } }] }],
      },
      { label: "Soon", to: { type: "internal", ref: ids.hidden, href: "/hidden" } },
    ]);
    // Each menu is picked by its name.
    expect(result.globals.footer).toMatchObject({ name: "footer", items: [{ label: "About", to: { href: "/about" } }] });
    // The page depends on its menus and on every page they name.
    expect(entriesOf(result.deps)).toEqual(expect.arrayContaining([ids.main, ids.footer, ids.home, ids.about, ids.team, ids.hidden]));
    // A query gets the same.
    expect(((await cms.find(menu, { where: { name: "footer" } }))[0]!.items as MenuItem[])[0]!.to.href).toBe("/about");
  });

  test("a page that moves or goes changes every page that shows the menu", async () => {
    const { cms } = ctx;
    const { deps } = await cms.fetchPage("/", { globals });
    const events: InvalidationEvent[] = [];
    const stop = cms.onInvalidate((event) => void events.push(event));
    await cms.save(ids.team, { title: "Team", path: "/about/people", blocks: [] });
    await cms.publish(ids.team);
    stop();
    // A page that read the menu is purged by the move.
    expect(reaches(deps, events[0]!.tags)).toBe(true);
    const nav = (await cms.fetchPage<{ nav: { items: MenuItem[] } }>("/", { globals })).globals.nav;
    expect(nav.items[1]!.children![0]!.to.href).toBe("/about/people");

    // An unpublished target leaves the item with nowhere to go, in a published read.
    await cms.save(ids.main, { name: "main", items: [{ label: "Home", to: to(ids.home) }] });
    await cms.publish(ids.main);
    await cms.unpublish(ids.hidden);
    await cms.save(ids.main, { name: "main", items: [{ label: "Home", to: to(ids.home) }, { label: "Soon", to: to(ids.hidden) }] });
    // A draft read of a page shows the menu as published (OWN-1): its unpublished draft, and the item, aren't there.
    const draft = (await cms.fetchPage<{ nav: { items: MenuItem[] } }>("/", { globals, stage: "draft" })).globals.nav;
    expect(draft.items.map((item) => item.to.href)).toEqual(["/"]);
    const live = (await cms.fetchPage<{ nav: { items: MenuItem[] } }>("/", { globals })).globals.nav;
    expect(live.items.map((item) => item.label)).toEqual(["Home"]);
    // Once both are published, the item is there and goes somewhere.
    await cms.publish(ids.hidden);
    await cms.publish(ids.main);
    const linked = (await cms.fetchPage<{ nav: { items: MenuItem[] } }>("/", { globals })).globals.nav;
    expect(linked.items.map((item) => item.to.href)).toEqual(["/", "/hidden"]);
  });

  test("any field of a referenced entry with links or references inside it is resolved the same way", async () => {
    const { cms, log } = ctx;
    const mug = await cms.create("product", { name: "Mug" });
    const entry = await cms.create("promo", { title: "Spring", cta: to(ids.about), picks: [{ note: "Best seller", product: mug }, { note: "No product" }] });
    const holder = await cms.create("landing", { title: "Promo", path: "/promo", promo: entry, blocks: [] });
    for (const id of [mug, entry, holder]) await cms.publish(id);
    log.reset();
    const { page: fetched, deps } = await cms.fetchPage("/promo");
    expect(log.count).toBe(PAGE_READ_STEPS);
    expect(fetched!.fields.promo).toEqual({
      id: entry,
      type: "promo",
      title: "Spring",
      cta: { type: "internal", ref: ids.about, href: "/about" },
      picks: [{ note: "Best seller", product: { id: mug, type: "product", name: "Mug" } }, { note: "No product" }],
    });
    expect(entriesOf(deps)).toEqual(expect.arrayContaining([entry, mug, ids.about]));
  });

  test("a global is picked by fields its type has", async () => {
    await expect(ctx.cms.fetchPage("/", { globals: { nav: { type: "menu", select: { items: true }, where: { nope: "x" } } } })).rejects.toThrow(/picks by "nope"/);
    const none = await ctx.cms.fetchPage<{ nav?: unknown }>("/", { globals: { nav: { type: "menu", select: { items: true }, where: { name: "it's not there" } } } });
    expect(none.globals.nav).toBeUndefined();
  });
});
