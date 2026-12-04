import { expect, test } from "bun:test";
import { applyMigration } from "@cms/core/migrate";
import { createTestDb } from "@cms/core/testing";
import config from "../../cms.config";
import migrations from "../../migrations/index";

const SEO = migrations.findIndex((migration) => migration.id === "0016_seo_fields");

test("SEO-1, SEO-3, SEO-4: the migration moves the SEO metadata, the share fields, a guide's browser title and indexable into the SEO plugin's fields, the SEO value first, and drops the empty type", async () => {
  const db = await createTestDb();
  try {
    for (const migration of migrations.slice(0, SEO)) await applyMigration(db, migration);
    const row = async (id: string, type: string, cols: Record<string, unknown>) => {
      await db.query("insert into cms_entries (id, type) values ($1, $2)", [id, type]);
      const names = Object.keys(cols);
      await db.query(`insert into "cms_t_${type}" (entry_id, stage, ${names.map((name) => `"${name}"`).join(", ")}) values ($1, 'published', ${names.map((_, i) => `$${i + 2}`).join(", ")})`, [id, ...names.map((name) => (typeof cols[name] === "object" && cols[name] !== null ? JSON.stringify(cols[name]) : cols[name]))]);
    };
    await row("p1", "basic-page", { path: "/p1", title: "P1", indexable: false, share_description: "From share", share_image: { url: "/share.png" }, seo_metadata: { title: "SEO title", description: "SEO description", image: { url: "/seo.png" }, canonicalUrl: "/canon", ldSchema: [{ ldSchemaItem: { "@type": "Dataset" } }, { ldSchemaItem: null }] } });
    await row("p2", "basic-page", { path: "/p2", title: "P2", share_description: "Only share", share_image: { url: "/only.png" } });
    await row("g1", "guide-page", { path: "/g1", title: "G1", browser_title: "Browser title", seo_metadata: { title: "" } });
    await applyMigration(db, migrations[SEO]!, { config });
    const { rows } = await db.query(`select entry_id, seo_title, seo_description, seo_image, seo_canonical, seo_json_ld, seo_noindex from "cms_t_basic-page" union all select entry_id, seo_title, seo_description, seo_image, seo_canonical, seo_json_ld, seo_noindex from "cms_t_guide-page" order by entry_id`);
    expect(rows).toEqual([
      { entry_id: "g1", seo_title: "Browser title", seo_description: null, seo_image: null, seo_canonical: null, seo_json_ld: null, seo_noindex: false },
      { entry_id: "p1", seo_title: "SEO title", seo_description: "SEO description", seo_image: { url: "/seo.png" }, seo_canonical: "/canon", seo_json_ld: [{ "@type": "Dataset" }], seo_noindex: true },
      { entry_id: "p2", seo_title: null, seo_description: "Only share", seo_image: { url: "/only.png" }, seo_canonical: null, seo_json_ld: null, seo_noindex: false },
    ]);
    expect((await db.query(`select to_regclass('"cms_t_seo-metadata"') as t`)).rows[0]).toEqual({ t: null });
  } finally {
    await db.close();
  }
});
