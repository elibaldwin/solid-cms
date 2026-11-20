import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "./config/define";
import { page } from "./schema/config";
import { f } from "./schema/fields";
import { type } from "./schema/types";
import { AccessDeniedError, type Cms } from "./server";

type CmsApi = ReturnType<Cms["as"]>;
import { comp, setup } from "./test/fixture";

// ACCESS-1: every read on behalf of a user checks the rules. Lists, searches, finds and counts hold only the entries
// whose own data the rule allows; a page, a draft and content being resolved are refused whole.
const note = type("note", { title: f.text({ required: true }), owner: f.text() });
const shelf = comp("Shelf", { notes: f.query(note, { select: { title: true }, orderBy: { title: "asc" }, limit: 10 }) });
const landing = page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }), members: f.boolean() }, allow: [shelf] });
const config = defineConfig({
  types: [note],
  pages: [landing],
  components: [shelf],
  access: {
    note: { read: ({ user, data }) => user !== null || data?.owner === "public" },
    landingPage: { read: ({ user, data }) => user !== null || data?.members !== true, update: ({ user }) => user !== null },
  },
});

let cms: Cms;
let close: () => Promise<void>;
let anonymous: CmsApi;
beforeAll(async () => {
  const made = await setup(config);
  cms = made.cms;
  close = () => made.raw.close();
  anonymous = cms.as(null);
  for (const [id, owner] of [["n1", "public"], ["n2", "ada"], ["n3", "public"], ["n4", "ada"], ["n5", "public"]] as const) {
    await cms.create("note", { title: `Note ${id}`, owner }, { id });
    await cms.publish(id);
  }
  await cms.create("landingPage", { title: "Open", path: "/open", blocks: [] }, { id: "open" });
  await cms.publish("open");
  await cms.create("landingPage", { title: "Members", path: "/members", members: true, blocks: [] }, { id: "members" });
  await cms.publish("members");
});
afterAll(() => close());

const ids = (rows: readonly { id: string }[]) => rows.map((row) => row.id);

test("ACCESS-1: an anonymous get, list, search and status see only what the rule allows", async () => {
  await expect(anonymous.get("n2")).rejects.toBeInstanceOf(AccessDeniedError);
  expect(ids(await anonymous.list("note"))).toEqual(["n1", "n3", "n5"]);
  expect(ids(await anonymous.list("note", ["title"]))).toEqual(["n1", "n3", "n5"]);
  expect(ids(await anonymous.search("note", "note", 2))).toEqual(["n1", "n3"]);
  expect(Object.keys(await anonymous.status("note", ["n1", "n2"]))).toEqual(["n1"]);
  // Signed in, everything.
  expect(ids(await cms.as({ id: "ada" }).list("note"))).toHaveLength(5);
});

test("ACCESS-1: find and count filter by the rule before paging, so pages are full and totals are right", async () => {
  const titles = async (options: Parameters<CmsApi["find"]>[1]) => (await anonymous.find("note", options)).map((row) => row.title);
  expect(await titles({ orderBy: { title: "asc" } })).toEqual(["Note n1", "Note n3", "Note n5"]);
  expect(await titles({ orderBy: { title: "asc" }, limit: 1, offset: 1 })).toEqual(["Note n3"]);
  expect(await titles({ where: { owner: "ada" } })).toEqual([]);
  expect(await anonymous.count("note")).toBe(3);
  expect(await cms.as({ id: "ada" }).count("note")).toBe(5);
});

test("ACCESS-1: a page the rule refuses, and any draft read without the right to edit, are refused whole", async () => {
  expect((await anonymous.fetchPage("/open")).page?.fields.title).toBe("Open");
  await expect(anonymous.fetchPage("/members")).rejects.toBeInstanceOf(AccessDeniedError);
  await expect(anonymous.fetchPage("/open", { stage: "draft" })).rejects.toThrow("Not allowed to update landingPage");
  expect((await cms.as({ id: "ada" }).fetchPage("/members", { stage: "draft" })).page?.id).toBe("members");
});

test("ACCESS-1: content resolved for a preview is refused when the rule refuses it", async () => {
  await expect(anonymous.resolveContent("note", { title: "Secret", owner: "ada" }, { id: "n2" })).rejects.toBeInstanceOf(AccessDeniedError);
  await expect(anonymous.resolveRefs("note", { title: "Secret", owner: "ada" }, { id: "n2" })).rejects.toBeInstanceOf(AccessDeniedError);
  await expect(anonymous.resolveContent("landingPage", { title: "Open", path: "/open", blocks: [] }, { id: "open", stage: "draft" })).rejects.toBeInstanceOf(AccessDeniedError);
  expect(await anonymous.resolveRefs("note", { title: "Public", owner: "public" })).toEqual({});
});
