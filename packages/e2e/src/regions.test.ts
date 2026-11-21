import { expect, test } from "bun:test";
import { f, regionFragmentId, type CmsConfig } from "@cms/core";
import { applyMigration, type Migration } from "@cms/core/migrate";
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
      const cms = createCms({ config, db });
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
