import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Db } from "../db/types";
import type { ComponentDef } from "../schema/component";
import { defineConfig } from "../config/define";
import { page, type CmsConfig } from "../schema/config";
import { f, type FieldMap } from "../schema/fields";
import { type } from "../schema/types";
import { createCms } from "../server";
import { createTestDb } from "../test/db";
import { comp } from "../test/fixture";
import { generateMigration } from "./generate";
import { migrate, type Migration } from "./index";

// SAFE-6: a migration's data transform that changes references leaves the reference index, where-used and
// projections as the rewritten content has them.
function configAt(step: number): CmsConfig {
  const person = type("person", { name: f.text({ required: true }) });
  const post = type("post", {
    title: f.text({ required: true }),
    author: f.ref("person", { select: { name: true } }),
    ...(step >= 1 ? { reviewer: f.ref("person", { select: { name: true } }), readers: f.refs("person", { select: { name: true } }) } : {}),
  });
  const teaser: ComponentDef<string, FieldMap> = comp("Teaser", { post: f.ref("post", { select: { title: true, author: { name: true } } }) });
  return defineConfig({ types: [person, post], components: [teaser], pages: [page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: [teaser] })] });
}

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
});
afterAll(() => db.close());

test("SAFE-6: a transform that moves a reference rebuilds where-used and what pages project, in batches", async () => {
  const migrations: Migration[] = [];
  const first = await generateMigration(configAt(0), migrations, { name: "initial" });
  migrations.push({ id: first!.id, ...first!.plan });
  await migrate(db, configAt(0), migrations);
  const before = createCms({ config: configAt(0), db });
  for (const [id, name] of [["ada", "Ada"], ["grace", "Grace"]] as const) {
    await before.create("person", { name }, { id });
    await before.publish(id);
  }
  // More posts than a batch, so the transform's pass reads several.
  for (let index = 0; index < 300; index++) {
    await before.create("post", { title: `Post ${index}`, author: "ada" }, { id: `post-${String(index).padStart(3, "0")}` });
    await before.publish(`post-${String(index).padStart(3, "0")}`);
  }
  await before.create("landingPage", { title: "Home", path: "/", blocks: [{ id: "t", type: "Teaser", props: { post: "post-000" } }] }, { id: "home" });
  await before.publish("home");

  // Grace becomes every post's author; Ada reviews, and reads.
  const second = await generateMigration(configAt(1), migrations, { name: "reviewers" });
  migrations.push({ id: second!.id, ...second!.plan, transform: { post: (data) => ({ ...data, author: "grace", reviewer: data.author, readers: [data.author] }) } });
  await migrate(db, configAt(1), migrations);
  const after = createCms({ config: configAt(1), db });

  const usages = async (id: string) => (await after.whereUsed(id)).filter((usage) => usage.id === "post-299").map((usage) => `${usage.stage} ${usage.path}`);
  expect(await usages("grace")).toEqual(["published author"]);
  expect((await usages("ada")).toSorted()).toEqual(["published readers", "published reviewer"]);
  expect((await after.whereUsed("grace")).filter((usage) => usage.path === "author")).toHaveLength(300);
  const home = await after.fetchPage("/");
  expect(home.page?.blocks[0]?.props.post).toMatchObject({ title: "Post 0", author: { name: "Grace" } });
  // Nothing references Ada as an author any more, so she can't be deleted only because she reviews.
  expect((await after.whereUsed("ada")).some((usage) => usage.path === "author")).toBe(false);
});
