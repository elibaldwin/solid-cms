import { describe, expect, setDefaultTimeout, test } from "bun:test";
import { ConfigError, page, type CmsConfigInput, type CmsPlugin } from "./schema/config";
import { defineConfig } from "./config/define";
import { f } from "./schema/fields";
import { menuType, type } from "./schema/types";
import { AccessDeniedError, createCms } from "./server";
import { snapshotOf } from "./migrate/snapshot";
import { syncSchema } from "./migrate/sync";
import { createTestDb } from "./test/db";
import { comp } from "./test/fixture";

// Each test here makes a database and syncs a schema of its own inside the test, which on a busy machine can take
// longer than the default five seconds while other files are creating theirs.
setDefaultTimeout(20_000);

const note = type("note", { title: f.text({ required: true }), slug: f.text(), owner: f.text() });
const landing = page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: ["Text"] });
const base = { types: [note], pages: [landing], components: [comp("Text", { body: f.text() })] } satisfies CmsConfigInput<null>;

async function start(input: CmsConfigInput<null>) {
  const config = defineConfig(input);
  // A template per schema, copied for each test: building the schema afresh in every test was slow on a busy server.
  const db = await createTestDb({ template: { key: JSON.stringify(snapshotOf(config)), build: async (raw) => void (await syncSchema(raw, config)) } });
  return { cms: createCms({ config, db }), config, db };
}

describe("EXT-3: lifecycle hooks", () => {
  test("hooks run in order around a write, may replace the data, and see who is acting", async () => {
    const calls: string[] = [];
    const { cms, db } = await start({
      ...base,
      hooks: {
        "*": { afterSave: ({ type, id }) => void calls.push(`*:afterSave ${type} ${id}`) },
        note: {
          beforeValidate: ({ data, id, user }) => {
            calls.push(`beforeValidate id=${id} user=${user?.id}`);
            return { ...data, slug: String(data.title).toLowerCase().replace(/ /g, "-") };
          },
          beforeSave: ({ data, user }) => ({ ...data, owner: user?.id ?? "system" }),
          afterSave: ({ id, data }) => void calls.push(`afterSave ${id} ${data.title}`),
          afterPublish: ({ id }) => void calls.push(`afterPublish ${id}`),
          afterUnpublish: ({ id }) => void calls.push(`afterUnpublish ${id}`),
        },
      },
    });

    const id = await cms.as({ id: "ada" }).create("note", { title: "Hello World" }, { id: "n1" });
    expect((await cms.get(id))?.data).toEqual({ title: "Hello World", slug: "hello-world", owner: "ada" });
    await cms.save(id, { title: "Second Title" });
    expect((await cms.get(id))?.data).toEqual({ title: "Second Title", slug: "second-title", owner: "system" });
    await cms.publish(id);
    await cms.publish(id);
    await cms.unpublish(id);
    expect(calls).toEqual([
      "beforeValidate id=undefined user=ada",
      "*:afterSave note n1",
      "afterSave n1 Hello World",
      "beforeValidate id=n1 user=undefined",
      "*:afterSave note n1",
      "afterSave n1 Second Title",
      "afterPublish n1",
      "afterUnpublish n1",
    ]);

    // A hook can't smuggle invalid data past validation: beforeValidate runs before it.
    await expect(cms.create("note", { slug: "x" })).rejects.toThrow("title: is required");
    await db.close();
  });
});

describe("EXT-4: access control as code", () => {
  test("rules decide read, create, update and publish from the user and the entry", async () => {
    const signedIn = ({ user }: { user: { id: string } | null }) => user !== null;
    const { cms, db } = await start({
      ...base,
      access: {
        "*": { create: signedIn, update: signedIn },
        note: {
          update: ({ user, data }) => user?.role === "admin" || data?.owner === user?.id,
          publish: ({ user }) => user?.role === "admin",
          read: ({ user, data }) => user !== null || data === undefined || data.owner === "public",
        },
      },
    });
    const ada = cms.as({ id: "ada", role: "editor" });
    const bob = cms.as({ id: "bob", role: "editor" });
    const admin = cms.as({ id: "root", role: "admin" });
    const anonymous = cms.as(null);

    await expect(anonymous.create("note", { title: "No" })).rejects.toBeInstanceOf(AccessDeniedError);
    const mine = await ada.create("note", { title: "Mine", owner: "ada" });
    const open = await ada.create("note", { title: "Open", owner: "public" });

    await ada.save(mine, { title: "Mine, edited", owner: "ada" });
    await expect(bob.save(mine, { title: "Bob was here", owner: "bob" })).rejects.toThrow('Not allowed to update note');
    await expect(bob.delete(mine)).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(ada.publish(mine)).rejects.toThrow("Not allowed to publish note");
    expect(await admin.publish(mine)).toBe(true);

    await expect(anonymous.get(mine)).rejects.toBeInstanceOf(AccessDeniedError);
    expect((await anonymous.get(open))?.data.title).toBe("Open");
    expect((await bob.get(mine))?.data.title).toBe("Mine, edited");
    // A list holds only what each entry's own rule allows (ACCESS-1): anonymous readers see the public note alone.
    expect((await anonymous.find("note", { stage: "draft" })).map((row) => row.title)).toEqual(["Open"]);
    expect(await anonymous.count("note", { stage: "draft" })).toBe(1);

    // The object createCms returns acts as the system: the rules don't apply to it.
    await cms.save(mine, { title: "System", owner: "ada" });
    await db.close();
  });
});

describe("EXT-5: plugins", () => {
  const seo: CmsPlugin<null> = {
    name: "seo",
    types: [type("redirect", { from: f.text({ required: true }), to: f.text({ required: true }) })],
    components: [comp("Meta", { text: f.text() })],
    extendType: (_def, { page: isPage }) => (isPage ? { seoTitle: f.text(), seoDescription: f.text() } : undefined),
    hooks: { landingPage: { beforeValidate: ({ data }) => ({ ...data, seoTitle: data.seoTitle ?? data.title }) } },
    access: { redirect: { create: ({ user }) => user?.role === "admin" } },
  };

  test("a plugin contributes types, components, fields on existing types, hooks and access rules", async () => {
    const { cms, config, db } = await start({ ...base, plugins: [() => seo] });
    expect([...config.types.keys()]).toEqual(["asset", "note", "redirect", "landingPage"]);
    expect(config.components.has("Meta")).toBe(true);
    expect(Object.keys(config.pages.get("landingPage")!.fields)).toEqual(["title", "path", "blocks", "seoTitle", "seoDescription"]);
    expect(Object.keys(config.types.get("note")!.fields)).toEqual(["title", "slug", "owner"]);

    const id = await cms.create("landingPage", { title: "Home", path: "/", blocks: [] });
    expect((await cms.get(id))?.data).toMatchObject({ title: "Home", seoTitle: "Home" });
    await expect(cms.as({ id: "ada" }).create("redirect", { from: "/a", to: "/b" })).rejects.toBeInstanceOf(AccessDeniedError);
    await cms.as({ id: "root", role: "admin" }).create("redirect", { from: "/a", to: "/b" });
    await db.close();
  });

  test("a plugin can't silently replace a field or a type", () => {
    const clash: CmsPlugin<null> = { name: "clash", extendType: () => ({ title: f.text() }) };
    expect(() => defineConfig({ ...base, plugins: [clash] })).toThrow(ConfigError);
    expect(() => defineConfig({ ...base, plugins: [{ name: "dupe", types: [note] }] })).toThrow('Type "note" is declared twice');
    // A page type named like a content type, such as the built-in navigation menus' "menu".
    expect(() => defineConfig({ ...base, types: [...(base.types ?? []), menuType()], pages: [...(base.pages ?? []), page("menu", { route: "/menus/:slug", fields: { title: f.text() }, allow: [] })] })).toThrow('Type "menu" is declared twice, as a content type and as a page type ("menu" is the name of the built-in menu type)');
  });
});

describe("STYLEUI-5: style rules are enforced on the server", () => {
  test("an editor limited to tokens can't save a raw value, but can save a page that already has one", async () => {
    const { cms, db } = await start({
      ...base,
      tokens: { color: { brand: { $value: "#00f" } } },
      styleRules: ({ user }) => (user?.role === "admin" ? undefined : { raw: false }),
    });
    const admin = cms.as({ id: "ada", role: "admin" });
    const editor = cms.as({ id: "eve", role: "editor" });
    const page = (styles: Record<string, unknown>, title = "Home") => ({ title, path: "/", blocks: [{ id: "t", type: "Text", props: {}, styles: { "": styles } }] });
    const id = await admin.create("landingPage", page({ color: { raw: "#123456" } }));

    // The admin's raw value is already there: the editor may change the title and add a token.
    await editor.save(id, page({ color: { raw: "#123456" }, "background-color": { token: "color.brand" } }, "Welcome"));
    expect((await cms.get(id))?.data.title).toBe("Welcome");
    // A raw value of the editor's own is refused, and nothing is saved.
    await expect(editor.save(id, page({ color: { raw: "#abcdef" } }, "Changed"))).rejects.toMatchObject({ issues: [{ path: "blocks/t/styles/base/color", message: "must be a design token" }] });
    expect((await cms.get(id))?.data.title).toBe("Welcome");
    await expect(editor.create("landingPage", { ...page({ margin: { raw: "1px" } }), path: "/new" })).rejects.toMatchObject({ issues: [{ message: "must be a design token" }] });
    await admin.save(id, page({ color: { raw: "#abcdef" } }));
    await db.close();
  });
});
