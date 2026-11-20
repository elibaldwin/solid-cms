import { expect, test } from "bun:test";
import { comp, setup } from "../test/fixture";
import { defineConfig } from "../config/define";
import { page } from "./config";
import { f } from "./fields";
import { type } from "./types";

// SAFE-9: names that would collide once mapped to SQL are refused when the config is defined, each with both names.
const refused = (input: Parameters<typeof defineConfig>[0]) => () => defineConfig(input);

test("SAFE-9: two types in one table, and two fields in one column, are refused, naming both", () => {
  expect(refused({ types: [type("blogPost", { title: f.text() }), type("blog_post", { title: f.text() })] })).toThrow('Types "blogPost" and "blog_post" would both be stored in table "cms_t_blog_post".');
  expect(refused({ types: [type("post", { fooBar: f.text(), foo_bar: f.text() })] })).toThrow('Fields "fooBar" and "foo_bar" of type "post" would both be stored in column "foo_bar".');
  // Postgres keeps 63 bytes of a name.
  const long = "a".repeat(70);
  expect(refused({ types: [type("post", { [`${long}x`]: f.text(), [`${long}y`]: f.text() })] })).toThrow(`Fields "${long}x" and "${long}y" of type "post" would both be stored in column "${"a".repeat(63)}".`);
});

test("SAFE-9: a field stored in a system column is refused, naming the column's role", () => {
  expect(refused({ types: [type("post", { entryId: f.text() })] })).toThrow('Field "entryId" of type "post" would be stored in column "entry_id", which is the CMS\'s own (the entry\'s id).');
  expect(refused({ types: [type("post", { stage: f.text() })] })).toThrow('column "stage", which is the CMS\'s own (draft or published)');
  expect(refused({ types: [type("post", { cmsSearch: f.text() })] })).toThrow('column "cms_search", which is the CMS\'s own (the full-text search column)');
});

test("SAFE-9: a field with a dot, or named like a query key, is refused", () => {
  expect(refused({ types: [type("post", { "author.name": f.text() })] })).toThrow('Field "author.name" of type "post" has a ".", which queries read as a path through a reference.');
  expect(refused({ types: [type("post", { or: f.text() })] })).toThrow('Field "or" of type "post" is named like the query key "or"');
  expect(refused({ types: [type("post", { hasAny: f.text() })] })).toThrow('query key "hasAny"');
  expect(refused({ types: [type("post", { $count: f.number() })] })).toThrow('Field "$count" of type "post" starts with "$"');
  // FIELD-2's names still pass: dashes, spaces and digits.
  expect(() => defineConfig({ types: [type("post", { "my-field": f.text(), "two words": f.text(), "3d": f.text() })] })).not.toThrow();
});

test("SAFE-9: a component whose name has quotes and a backslash still runs its query: the name is escaped in jsonpath", async () => {
  const post = type("post", { title: f.text() });
  const odd = comp('Say "hi" \\ there', { posts: f.query(post, { select: { title: true }, orderBy: { title: "asc" }, limit: 5 }) });
  const config = defineConfig({ types: [post], components: [odd], pages: [page("landingPage", { route: "/*path", fields: { title: f.text() }, allow: [odd] })] });
  const { cms, raw } = await setup(config);
  try {
    await cms.create("post", { title: "Quoted" }, { id: "p" });
    await cms.publish("p");
    await cms.create("landingPage", { title: "Home", path: "/", blocks: [{ id: "b", type: odd.name, props: {} }] }, { id: "home" });
    await cms.publish("home");
    expect((await cms.fetchPage("/")).page?.blocks[0]?.props.posts).toMatchObject({ items: [{ id: "p", title: "Quoted" }] });
  } finally {
    await raw.close();
  }
});
