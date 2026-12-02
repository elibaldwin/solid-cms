import { expect, test } from "bun:test";
import { f, regionFragmentId, type Block, type CmsConfig } from "@cms/core";
import { applyMigration, appliedSnapshot, type Migration } from "@cms/core/migrate";
import { createCms } from "@cms/core/server";
import { createTestDb } from "@cms/core/testing";
import { join } from "node:path";

const apps = join(import.meta.dir, "..", "..", "..", "apps");

for (const app of ["demo-news", "demo-store", "demo-restaurant"]) {
  test(`LAYOUT-2: ${app}'s header and footer fragments become its regions, with drafts and history, and the settings lose both fields`, async () => {
    const config = ((await import(join(apps, app, "cms.config.ts"))) as { default: CmsConfig }).default;
    const migrations = ((await import(join(apps, app, "migrations", "index.ts"))) as { default: Migration[] }).default;
    const at = migrations.findIndex((migration) => migration.id.endsWith("_layout_regions"));
    expect(at).toBeGreaterThan(0);
    // The config as it was before the regions: the settings pointed at two fragments.
    const settings = config.types.get("siteSettings")!;
    const before: CmsConfig = { ...config, regions: new Map(), types: new Map(config.types).set("siteSettings", { ...settings, fields: { ...settings.fields, header: f.ref("fragment", { select: { name: true } }), footer: f.ref("fragment", { select: { name: true } }) } }) };
    // A block any of the demos can hold: a component with nothing required and no slots, told apart by its id.
    const simple = [...config.components.values()].find((def) => def.name !== "Fragment" && Object.keys(def.slots).length === 0 && Object.values(def.props).every((field) => !field.options.required))!;
    const text = (id: string) => ({ id, type: simple.name, props: {} });
    const db = await createTestDb();
    try {
      for (const migration of migrations.slice(0, at)) await applyMigration(db, migration, { config: before });
      // Today's store keeps an entry's time from before its draft, a column system 14 adds (CHANGED-6).
      await db.query("alter table cms_entries add column if not exists draft_base timestamptz");
      const old = createCms({ config: before, db });
      const header = await old.create("fragment", { name: "Header", blocks: [text("h1")], params: [] });
      await old.publish(header);
      await old.save(header, { name: "Header", blocks: [text("h2")], params: [] });
      const footer = await old.create("fragment", { name: "Footer", blocks: [text("f1")], params: [] });
      await old.publish(footer);
      await old.publish(await old.create("siteSettings", { siteName: "Site", header, footer }));
      const versions = async (id: string) => (await db.query<{ n: number }>("select count(*)::int as n from cms_versions where entry_id = $1", [id])).rows[0]!.n;
      const history = await versions(header);

      await applyMigration(db, migrations[at]!, { config });
      // Today's config, narrowed to the fields the database has at this migration: later ones add fields (SEO-2's).
      const snapshot = await appliedSnapshot(db);
      const narrow = <Def extends { name: string; fields: Record<string, unknown> }>(defs: ReadonlyMap<string, Def>) => new Map([...defs].map(([name, def]) => [name, snapshot.types[name] ? { ...def, fields: Object.fromEntries(Object.entries(def.fields).filter(([field]) => field in snapshot.types[name]!.fields)) } : def]));
      const cms = createCms({ config: { ...config, types: narrow(config.types), pages: narrow(config.pages) } as CmsConfig, db });
      expect(await cms.get(header)).toBeNull();
      expect((await cms.get(regionFragmentId("header"), "published"))!.data.blocks).toEqual([text("h1")]);
      expect((await cms.get(regionFragmentId("header"), "draft"))!.data.blocks).toEqual([text("h2")]);
      expect(await versions(regionFragmentId("header"))).toBe(history);
      expect((await cms.get(regionFragmentId("footer"), "published"))!.data.blocks).toEqual([text("f1")]);
      const columns = await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_name = 'cms_t_site_settings'");
      expect(columns.rows.map((row) => row.column_name)).not.toContain("header");
      expect((await cms.fetchPage("/")).regions.header?.[0]?.id).toBe(`${regionFragmentId("header")}__h1`);
    } finally {
      await db.close();
    }
  });
}

type Link = { label: string; to: unknown };
type Seeded = { header: Block; footer: Block };
const block = (type: string, props: Record<string, unknown> = {}, id = type.toLowerCase()): Block => ({ id, type, props });
/** Each demo's header as v5 composed it from blocks, its links in the menu entry "menu-a". */
const v5Header: Record<string, (fields: Record<string, unknown>) => Block[]> = {
  "demo-news": (fields) => [block("Masthead", { tagline: fields.tagline }), block("SiteMenu", { menu: "menu-a", look: "bar" }), ...(fields.schemeSwitch ? [block("SchemeToggle", {}, "scheme-toggle")] : [])],
  "demo-store": (fields) => [block("Brand", { tagline: fields.tagline }), block("SiteMenu", { menu: "menu-a", look: "bar" }), block("CartDrawer"), ...(fields.schemeSwitch ? [block("SchemeToggle", {}, "scheme-toggle")] : [])],
  "demo-restaurant": (fields) => {
    const booking = fields.booking as { label: string; to: unknown };
    return [block("Brand", { tagline: fields.tagline }), block("SiteMenu", { menu: "menu-a", look: "bar" }), block("Button", { label: booking.label, to: booking.to, variant: "primary" }), ...(fields.schemeSwitch ? [block("SchemeToggle", {}, "scheme-toggle")] : [])];
  },
};

for (const app of Object.keys(v5Header)) {
  test(`REGION-5: ${app}'s header and footer as v5 left them, migrated, are its Header and Footer as a fresh seed makes them, and its menus are gone`, async () => {
    const config = ((await import(join(apps, app, "cms.config.ts"))) as { default: CmsConfig }).default;
    const migrations = ((await import(join(apps, app, "migrations", "index.ts"))) as { default: Migration[] }).default;
    const at = migrations.findIndex((migration) => migration.id.endsWith("_regions_as_components"));
    expect(at).toBeGreaterThan(0);
    const { header, footer } = ((await import(join(apps, app, "src", "seed", "index.ts"))) as { layout: () => Seeded }).layout();
    const db = await createTestDb();
    try {
      for (const migration of migrations.slice(0, at)) await applyMigration(db, migration, { config });
      // v5's rows, as its store wrote them: the links in menu entries, the regions' blocks pointing at them.
      const put = async (id: string, type: string, table: string, values: Record<string, unknown>) => {
        await db.query("insert into cms_entries (id, type, published_at) values ($1, $2, now())", [id, type]);
        const names = Object.keys(values);
        await db.query(`insert into ${table} (entry_id, stage, ${names.map((name) => `"${name}"`).join(", ")}) values ($1, 'published', ${names.map((_, index) => `$${index + 2}`).join(", ")})`, [id, ...Object.values(values)]);
      };
      const links = header.props.links as Link[];
      const groups = footer.props.groups as { heading: string; to: unknown; links: Link[] }[];
      await put("menu-a", "menu", "cms_t_menu", { name: "main", items: JSON.stringify(links) });
      await put("menu-b", "menu", "cms_t_menu", { name: "footer", items: JSON.stringify(groups.map((group) => ({ label: group.heading, to: group.to, children: group.links }))) });
      await put(regionFragmentId("header"), "fragment", "cms_t_fragment", { name: "Site header", blocks: JSON.stringify(v5Header[app]!(header.props)), params: "[]" });
      const columns = { ...block("Columns", { columns: 2 }), slots: { children: [block("SiteMenu", { menu: "menu-b", look: "columns" }), block("Text", { text: footer.props.note })] } };
      await put(regionFragmentId("footer"), "fragment", "cms_t_fragment", { name: "Site footer", blocks: JSON.stringify([columns]), params: "[]" });

      // The pages the links go to: only that they exist matters here.
      const targets = [...new Set(JSON.stringify([header, footer]).match(/"ref":"[^"]+"/g)!.map((match) => match.slice(7, -1)))];
      for (const id of targets) await db.query("insert into cms_entries (id, type) values ($1, 'landing')", [id]);
      await db.query("insert into cms_refs (source_id, stage, site, path, position, target_id) values ($1, 'published', 'x', 'blocks', 0, 'menu-a')", [regionFragmentId("header")]);

      await applyMigration(db, migrations[at]!, { config });
      const cms = createCms({ config, db });
      expect((await cms.get(regionFragmentId("header"), "published"))!.data.blocks).toEqual([header]);
      // The links are the regions' own references now: a page they go to is used by them.
      expect((await cms.whereUsed(targets[0]!)).map((usage) => usage.id)).toContain(regionFragmentId("header"));
      expect((await cms.get(regionFragmentId("footer"), "published"))!.data.blocks).toEqual([footer]);
      expect((await db.query("select id from cms_entries where type = 'menu'")).rows).toEqual([]);
      expect((await db.query("select 1 from information_schema.tables where table_name = 'cms_t_menu'")).rows).toEqual([]);
    } finally {
      await db.close();
    }
  });
}
