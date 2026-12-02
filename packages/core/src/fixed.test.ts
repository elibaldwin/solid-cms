import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "./config/define";
import { page } from "./schema/config";
import { f } from "./schema/fields";
import { type } from "./schema/types";
import type { Cms } from "./server";
import { setup } from "./test/fixture";

// LOCK-1, LOCK-2, LOCK-3: a set-once field is given when an entry is made and a system field never by a person; after,
// no write on a person's behalf changes either. The import and the site's own code write them as before.
const dataset = type("dataset", { title: f.text({ required: true }), outsideId: f.text({ required: true, once: true }), slugs: f.array(f.text(), { system: true }) });
const landing = page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }), code: f.text({ once: true }) }, allow: [] });
const config = defineConfig({ types: [dataset], pages: [landing], components: [] });

let cms: Cms;
let close: () => Promise<void>;
const ada = () => cms.as({ id: "ada" });
beforeAll(async () => {
  const made = await setup(config as Parameters<typeof setup>[0]);
  cms = made.cms;
  close = () => made.raw.close();
});
afterAll(() => close());

const refused = async (write: Promise<unknown>) => {
  try {
    await write;
  } catch (error) {
    return (error as { issues?: { path: string; message: string }[] }).issues;
  }
  return "written";
};

test("LOCK-1: a set-once field is given when the entry is made, and a person's save, publish of a change or restore can't change it", async () => {
  const id = await ada().create("dataset", { title: "Rainfall", outsideId: "P-1" });
  expect(await refused(ada().save(id, { title: "Rainfall", outsideId: "P-2" }))).toEqual([{ path: "outsideId", message: "can't be changed after the entry is made" }]);
  expect(await refused(ada().save(id, { title: "Rainfall" }))).toEqual([{ path: "outsideId", message: "can't be changed after the entry is made" }]);
  // Other fields still save, with the set-once value as it is.
  await ada().save(id, { title: "Rain", outsideId: "P-1" });
  await ada().publish(id);
  expect((await cms.get(id, "published"))?.data).toMatchObject({ title: "Rain", outsideId: "P-1" });
  // The site's own code writes it as before; a restore of the version before keeps today's value.
  await cms.save(id, { title: "Rain", outsideId: "P-9" });
  await cms.publish(id);
  const versions = await cms.versions(id);
  await ada().restore(id, versions[0]!.version);
  expect((await cms.get(id, "draft"))?.data).toMatchObject({ title: "Rain", outsideId: "P-9" });
});

test("LOCK-2: a system field isn't a person's to give, nor to change; the import and the site's code write it", async () => {
  expect(await refused(ada().create("dataset", { title: "Snow", outsideId: "P-3", slugs: ["snow"] }))).toEqual([{ path: "slugs", message: "is filled in by the site" }]);
  const id = await cms.create("dataset", { title: "Snow", outsideId: "P-3", slugs: ["snow"] });
  expect(await refused(ada().save(id, { title: "Snow", outsideId: "P-3", slugs: ["sleet"] }))).toEqual([{ path: "slugs", message: "can't be changed after the entry is made" }]);
  expect(await refused(ada().save(id, { title: "Snowfall", outsideId: "P-3", slugs: ["snow"] }))).toBe("written");
  await cms.save(id, { title: "Snowfall", outsideId: "P-3", slugs: ["snow", "sleet"] });
  expect((await cms.get(id, "draft"))?.data.slugs).toEqual(["snow", "sleet"]);
});

test("LOCK-3: a copy's set-once field is empty, or given for the copy, and fixed from its first save", async () => {
  const id = await ada().create("landingPage", { title: "Spring", path: "/spring", code: "C-1", blocks: [] });
  const copy = await ada().duplicate(id);
  expect((await cms.get(copy, "draft"))?.data.code ?? null).toBeNull();
  const given = await ada().duplicate(id, { values: { code: "C-2" } });
  expect((await cms.get(given, "draft"))?.data.code).toBe("C-2");
  // A required set-once field can't be left empty on a copy.
  const required = await ada().create("dataset", { title: "Hail", outsideId: "P-4" });
  expect(await refused(ada().duplicate(required))).toEqual([{ path: "outsideId", message: "is required" }]);
  expect((await cms.get(await ada().duplicate(required, { values: { outsideId: "P-5" } }), "draft"))?.data.outsideId).toBe("P-5");
});
