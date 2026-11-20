import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Block } from "../schema/blocks";
import type { Db } from "../db/types";
import type { ComponentDef } from "../schema/component";
import { defineConfig } from "../config/define";
import { page, type CmsConfig } from "../schema/config";
import { f, type FieldMap } from "../schema/fields";
import { type } from "../schema/types";
import { createCms, RestoreError } from "../server";
import { createTestDb } from "../test/db";
import { comp } from "../test/fixture";
import { generateMigration } from "./generate";
import { check, migrate, type Migration } from "./index";

/**
 * MIGRATE-8. One database lives through eight structural changes. After each one, `cms migrate` runs,
 * `cms check` must be clean and the content must still be there. At the end an old version is restored.
 */
function configAt(step: number): CmsConfig {
  const at = (n: number) => step >= n;
  const person = type("person", {
    ...(at(4) ? { firstName: f.text({ required: true }), lastName: f.text({ required: true }) } : { name: f.text({ required: true }) }),
    age: at(3) ? f.number() : f.text(),
    ...(at(2) ? { about: f.text({ renamedFrom: "bio" }) } : { bio: f.text() }),
    ...(at(1) ? { status: f.select(["active", "inactive"], { required: true, default: "active" }) } : {}),
  });

  const card: ComponentDef<string, FieldMap> = {
    ...comp("Card", {
      heading: f.text({ required: true }),
      ...(at(6) ? { showPrice: f.boolean({ default: true }) } : { hidePrice: f.boolean() }),
      tone: f.token("color"),
      person: f.ref("person", { select: at(4) ? { firstName: true } : { name: true } }),
    }),
    ...(at(6) ? { version: 2, migrations: { 2: ({ hidePrice, ...rest }) => ({ ...rest, showPrice: !hidePrice }) } } : {}),
  };
  const notice: ComponentDef<string, FieldMap> = at(5)
    ? { ...comp("Notice", { text: f.text({ required: true }) }), renamedFrom: ["Banner"] }
    : comp("Banner", { text: f.text({ required: true }) });
  const columns: ComponentDef<string, FieldMap> = at(7)
    ? {
        ...comp("Columns", {}, { items: { max: 2 }, overflow: {} }),
        version: 2,
        migrations: { 2: (props, slots) => ({ props, slots: { items: (slots.items ?? []).slice(0, 2), overflow: (slots.items ?? []).slice(2) } }) },
      }
    : comp("Columns", {}, { items: {} });
  const components = [card, notice, columns];

  return defineConfig({
    types: [person],
    components,
    pages: [page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }), accent: f.token("color") }, allow: components })],
    tokens: { color: at(8) ? { brand: { $value: "#00f" } } : { primary: { $value: "#00f" } } },
    tokenAliases: at(8) ? { "color.primary": "color.brand" } : {},
  });
}

const steps: { name: string; allowDestructive?: boolean; transform?: Migration["transform"] }[] = [
  { name: "initial schema" },
  { name: "add a required field with a default" },
  { name: "rename a field" },
  { name: "change a field's type with a transform", allowDestructive: true, transform: { person: (data) => ({ ...data, age: Number(data.age) }) } },
  {
    name: "split one field into two",
    allowDestructive: true,
    transform: {
      person: ({ name, ...rest }) => {
        const [firstName, ...others] = String(name).split(" ");
        return { ...rest, firstName, lastName: others.join(" ") };
      },
    },
  },
  { name: "rename a component" },
  { name: "change a prop's shape" },
  { name: "tighten a slot constraint" },
  { name: "rename a token" },
];

let db: Db;
const migrations: Migration[] = [];
beforeAll(async () => {
  db = await createTestDb();
});
afterAll(() => db.close());

async function advance(step: number) {
  const config = configAt(step);
  const { name, allowDestructive, transform } = steps[step]!;
  const generated = await generateMigration(config, migrations, { name, allowDestructive });
  if (!generated) throw new Error(`Step ${step} produced no migration.`);
  migrations.push({ id: generated.id, ...generated.plan, transform });
  await migrate(db, config, migrations);
  return { config, cms: createCms({ config, db, migrations }), plan: generated.plan };
}

const banner = (id: string, text: string): Block => ({ id, type: "Banner", props: { text } });
const blocks = (): Block[] => [
  { id: "card", type: "Card", props: { heading: "Hi", hidePrice: true, tone: { token: "color.primary" }, person: "ada" } },
  banner("note", "Read me"),
  { id: "cols", type: "Columns", props: {}, slots: { items: [banner("a", "A"), banner("b", "B"), banner("c", "C")] } },
];

test("MIGRATE-5 and MIGRATE-8: the eight changes, with check clean and content intact after each", async () => {
  // Seed under the initial schema. The page has a published row and a differing draft row.
  const first = await advance(0);
  await first.cms.create("person", { name: "Ada Lovelace", age: "36", bio: "Wrote the first program." }, { id: "ada" });
  await first.cms.create("landingPage", { title: "Home", path: "/", accent: { token: "color.primary" }, blocks: blocks() }, { id: "home" });
  await first.cms.publish("ada");
  await first.cms.publish("home");
  await first.cms.save("home", { title: "Home (draft)", path: "/", accent: { token: "color.primary" }, blocks: blocks() });
  expect(await check(db, first.config, migrations)).toEqual([]);

  const person = async (cms: typeof first.cms) => (await cms.get("ada", "published"))?.data;
  const pageBlocks = async (cms: typeof first.cms, stage: "draft" | "published") => (await cms.get("home", stage))?.data.blocks as Block[];
  const clean = async (config: CmsConfig) => expect(await check(db, config, migrations)).toEqual([]);

  // 1. Add a required field with a default.
  let now = await advance(1);
  await clean(now.config);
  expect(await person(now.cms)).toEqual({ name: "Ada Lovelace", age: "36", bio: "Wrote the first program.", status: "active" });

  // 2. Rename a field.
  now = await advance(2);
  await clean(now.config);
  expect(now.plan.sql.join("\n")).not.toMatch(/DROP/);
  expect(await person(now.cms)).toEqual({ name: "Ada Lovelace", age: "36", about: "Wrote the first program.", status: "active" });

  // 3. Change a field's type with a transform.
  now = await advance(3);
  await clean(now.config);
  expect(await person(now.cms)).toEqual({ name: "Ada Lovelace", age: 36, about: "Wrote the first program.", status: "active" });

  // 4. Split one field into two.
  now = await advance(4);
  await clean(now.config);
  const split = { firstName: "Ada", lastName: "Lovelace", age: 36, about: "Wrote the first program.", status: "active" };
  expect(await person(now.cms)).toEqual(split);

  // 5. Rename a component. The reference index follows the content.
  now = await advance(5);
  await clean(now.config);
  for (const stage of ["draft", "published"] as const) {
    const tree = await pageBlocks(now.cms, stage);
    expect(tree.map((block) => block.type)).toEqual(["Card", "Notice", "Columns"]);
    expect(tree[2]?.slots?.items?.map((block) => block.type)).toEqual(["Notice", "Notice", "Notice"]);
  }
  expect(await now.cms.whereUsed("ada")).toEqual([
    { id: "home", type: "landingPage", stage: "draft", path: "blocks/card/person" },
    { id: "home", type: "landingPage", stage: "published", path: "blocks/card/person" },
  ]);

  // 6. Change a prop's shape.
  now = await advance(6);
  await clean(now.config);
  expect((await pageBlocks(now.cms, "published"))[0]).toEqual({
    id: "card",
    type: "Card",
    v: 2,
    props: { heading: "Hi", showPrice: false, tone: { token: "color.primary" }, person: "ada" },
  });

  // 7. Tighten a slot constraint. The children that no longer fit move; none are dropped.
  now = await advance(7);
  await clean(now.config);
  const columns = (await pageBlocks(now.cms, "published"))[2];
  expect(columns?.slots?.items?.map((block) => block.props.text)).toEqual(["A", "B"]);
  expect(columns?.slots?.overflow?.map((block) => block.props.text)).toEqual(["C"]);

  // 8. Rename a token, in a typed column and inside a block tree.
  now = await advance(8);
  await clean(now.config);
  const live = (await now.cms.get("home", "published"))?.data;
  expect(live?.accent).toEqual({ token: "color.brand" });
  expect((await pageBlocks(now.cms, "published"))[0]?.props.tone).toEqual({ token: "color.brand" });
  expect((await now.cms.get("home", "draft"))?.data.title).toBe("Home (draft)");

  // The page still resolves in one statement, through the renamed component and the split field.
  const fetched = await now.cms.fetchPage("/");
  expect(fetched.page?.blocks[0]?.props.person).toEqual({ id: "ada", type: "person", firstName: "Ada" });

  // An old version restores: version 1 of each entry was written under the initial schema.
  await now.cms.save("ada", { ...split, firstName: "Changed" });
  await now.cms.restore("ada", 1);
  expect((await now.cms.get("ada", "draft"))?.data).toEqual(split);

  await now.cms.restore("home", 1);
  const restored = (await now.cms.get("home", "draft"))?.data;
  expect(restored).toEqual({ ...live, title: "Home" });
  expect(await check(db, now.config, migrations)).toEqual([]);

  // A version that can't be made valid is refused, with the reasons.
  await db.query(`update cms_versions set data = jsonb_set(data, '{age}', '"unknown"') where entry_id = 'ada' and version = 1`);
  const refused = await now.cms.restore("ada", 1).catch((error: unknown) => error);
  expect(refused).toBeInstanceOf(RestoreError);
  expect((refused as RestoreError).issues).toEqual([{ path: "age", message: "must be a number" }]);
  expect(await check(db, now.config, migrations)).toEqual([{ entry: "ada", type: "person", where: "version 1", path: "age", message: "must be a number" }]);
}, 120_000);
