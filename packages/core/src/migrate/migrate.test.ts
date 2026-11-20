import { describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page, type CmsConfigInput } from "../schema/config";
import { f } from "../schema/fields";
import { type } from "../schema/types";
import { createCms } from "../server";
import { createTestDb } from "../test/db";
import { comp } from "../test/fixture";
import { DestructiveChangeError, generateMigration } from "./generate";
import { MigrationError, OutOfSyncError, assertInSync, check, migrate, migrationStatus, type Migration } from "./index";

const pages = [page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: ["Text"] })];
const components = [comp("Text", { body: f.text({ required: true }) })];
const make = (fields: Parameters<typeof type>[1], extra: Partial<CmsConfigInput<null>> = {}) =>
  defineConfig({ types: [type("note", fields)], pages, components, ...extra });

const v1 = make({ title: f.text({ required: true }), body: f.text() });

async function start() {
  const db = await createTestDb();
  const migrations: Migration[] = [];
  const step = async (config: ReturnType<typeof make>, name: string, options: { allowDestructive?: boolean; transform?: Migration["transform"] } = {}) => {
    const generated = await generateMigration(config, migrations, { name, allowDestructive: options.allowDestructive });
    if (generated) migrations.push({ id: generated.id, ...generated.plan, transform: options.transform });
    return generated;
  };
  return { db, migrations, step };
}

describe("MIGRATE-1: migrations are generated from the config and applied in order", () => {
  test("generate, apply, and report status", async () => {
    const { db, migrations, step } = await start();
    const first = await step(v1, "Initial schema");
    expect(first?.id).toBe("0001_initial_schema");
    expect(first?.source).toContain('import { defineMigration } from "@cms/core/migrate"');
    expect(first?.plan.sql.join("\n")).toContain('CREATE TABLE "cms_t_note"');
    expect(await step(v1, "nothing")).toBeUndefined();

    expect(await migrationStatus(db, v1, migrations)).toEqual({ applied: [], pending: ["0001_initial_schema"], inSync: false, needsGenerate: false });
    await expect(assertInSync(db, v1, migrations)).rejects.toThrow(/Pending migrations: 0001_initial_schema/);

    expect((await migrate(db, v1, migrations)).applied).toEqual(["0001_initial_schema"]);
    expect((await migrate(db, v1, migrations)).applied).toEqual([]);
    await assertInSync(db, v1, migrations);

    const v2 = make({ title: f.text({ required: true }), body: f.text(), pinned: f.boolean({ default: false }) });
    expect(await migrationStatus(db, v2, migrations)).toMatchObject({ pending: [], inSync: false, needsGenerate: true });
    await expect(assertInSync(db, v2, migrations)).rejects.toBeInstanceOf(OutOfSyncError);
    await expect(migrate(db, v2, migrations)).rejects.toThrow(/no migration covers/);
    await db.close();
  });
});

describe("MIGRATE-2: no silent data loss", () => {
  test("a declared rename is a rename, and its data survives", async () => {
    const { db, migrations, step } = await start();
    await step(v1, "init");
    await migrate(db, v1, migrations);
    const id = await createCms({ config: v1, db }).create("note", { title: "Keep", body: "me" });

    const renamed = make({ title: f.text({ required: true }), text: f.text({ renamedFrom: "body" }) });
    const generated = await step(renamed, "rename body");
    expect(generated?.plan.sql).toEqual(expect.arrayContaining(['ALTER TABLE "cms_t_note" RENAME COLUMN "body" TO "text"']));
    expect(generated?.plan.sql.join("\n")).not.toMatch(/DROP/);
    expect(generated?.plan.destructive).toEqual([]);
    await migrate(db, renamed, migrations);
    expect((await createCms({ config: renamed, db }).get(id))?.data).toEqual({ title: "Keep", text: "me" });
    await db.close();
  });

  test("dropping a field or a type, or changing a column's type, needs acknowledgement", async () => {
    const { step } = await start();
    await step(v1, "init");
    const dropped = make({ title: f.text({ required: true }) });
    const attempt = await step(dropped, "drop body").catch((error: unknown) => error);
    expect(attempt).toBeInstanceOf(DestructiveChangeError);
    expect((attempt as DestructiveChangeError).changes).toEqual(['field "note.body" is removed']);

    const retyped = make({ title: f.text({ required: true }), body: f.number() });
    await expect(step(retyped, "retype")).rejects.toThrow(/changes storage from text to float8/);
    await expect(step(defineConfig({ pages, components }), "drop type")).rejects.toThrow(/type "note" is removed/);

    const acknowledged = await step(dropped, "drop body", { allowDestructive: true });
    expect(acknowledged?.source).toContain('// This migration loses data: field "note.body" is removed.');
  });

  test("a change that existing rows can't satisfy must come with a transform", async () => {
    const { db, migrations, step } = await start();
    await step(v1, "init");
    await migrate(db, v1, migrations);
    await createCms({ config: v1, db }).create("note", { title: "One" });

    const stricter = make({ title: f.text({ required: true }), body: f.text(), owner: f.text({ required: true }) });
    const generated = await step(stricter, "add owner");
    expect(generated?.plan.needsTransform).toEqual({ note: ['new required field "owner" has no default'] });
    expect(generated?.source).toContain('throw new Error("Write the data transform for \\"note\\" in 0002_add_owner.ts")');
    await expect(migrate(db, stricter, migrations)).rejects.toBeInstanceOf(MigrationError);

    migrations[1] = { ...migrations[1]!, transform: { note: (data) => ({ ...data, owner: "nobody" }) } };
    await migrate(db, stricter, migrations);
    expect(await check(db, stricter, migrations)).toEqual([]);
    await db.close();
  });
});

describe("MIGRATE-3: transforms run in the migration's transaction", () => {
  test("a failing transform rolls the SQL back", async () => {
    const { db, migrations, step } = await start();
    await step(v1, "init");
    await migrate(db, v1, migrations);
    await createCms({ config: v1, db }).create("note", { title: "One", body: "x" });

    const next = make({ title: f.text({ required: true }), body: f.text(), score: f.number() });
    await step(next, "add score", {
      transform: {
        note: () => {
          throw new Error("transform failed");
        },
      },
    });
    await expect(migrate(db, next, migrations)).rejects.toThrow("transform failed");
    const { rows } = await db.query("select column_name from information_schema.columns where table_name = 'cms_t_note' and column_name = 'score'");
    expect(rows).toEqual([]);
    expect((await migrationStatus(db, next, migrations)).pending).toEqual(["0002_add_score"]);
    await db.close();
  });
});

describe("MIGRATE-7: cms check", () => {
  test("reports every entry and block that fails the schema, with entry, place and error", async () => {
    const { db, migrations, step } = await start();
    await step(v1, "init");
    await migrate(db, v1, migrations);
    const cms = createCms({ config: v1, db });
    const note = await cms.create("note", { title: "Fine" });
    const home = await cms.create("landingPage", { title: "Home", path: "/", blocks: [{ id: "t1", type: "Text", props: { body: "hi" } }] });
    expect(await check(db, v1, migrations)).toEqual([]);

    await db.query("update cms_t_note set title = null where entry_id = $1", [note]);
    await db.query(`update cms_t_landing_page set blocks = '[{"id":"t1","type":"Gone","props":{}}]'::jsonb where entry_id = $1`, [home]);
    expect(await check(db, v1, migrations)).toEqual([
      { entry: note, type: "note", where: "draft", path: "title", message: "is required" },
      { entry: home, type: "landingPage", where: "draft", path: "blocks/t1", message: 'uses unknown component "Gone"' },
    ]);
    await db.close();
  });
});
