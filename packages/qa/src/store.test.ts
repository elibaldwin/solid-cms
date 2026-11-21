import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { InputError, openStore, type Store } from "./store";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const context = { app: "news", url: "http://localhost:4200/admin", title: "Pages", logs: [] };
const lines = (store: Store) => readFileSync(join(store.dir, "comments.ndjson"), "utf8").trim().split("\n").filter(Boolean);

let dir: string;
let store: Store;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "qa-store-"));
  store = openStore(join(dir, "round-1"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("QA-3 and QA-6: comments", () => {
  test("adding appends a line, with its images written beside it", async () => {
    const first = await store.add({ app: "news", flow: "create-page", kind: "bug", severity: "high", text: "It breaks", context, images: [{ type: "image/png", data: PNG }] });
    await store.add({ app: "store", kind: "idea", text: "Maybe", context });
    expect(lines(store)).toHaveLength(2);
    expect(JSON.parse(lines(store)[0]!)).toMatchObject({ id: first.id, app: "news", flow: "create-page", kind: "bug", severity: "high", text: "It breaks", history: [] });
    expect(first.images).toEqual([`${first.id}-0.png`]);
    expect(readFileSync(join(store.dir, "images", first.images[0]!)).toString("base64")).toBe(PNG);
    expect((await store.list()).map((comment) => comment.text)).toEqual(["It breaks", "Maybe"]);
  });

  test("an edit keeps the previous values in its history", async () => {
    const comment = await store.add({ app: "news", kind: "bug", text: "First", context });
    const edited = await store.edit(comment.id, { text: "Second", kind: "ux", severity: "low", flow: "search" });
    expect(edited).toMatchObject({ text: "Second", kind: "ux", severity: "low", flow: "search", createdAt: comment.createdAt });
    expect(edited.history).toEqual([{ at: expect.any(String), text: "First", kind: "bug", flow: null }]);
    await store.edit(comment.id, { severity: null });
    const [stored] = await store.list();
    expect(stored!.severity).toBeUndefined();
    expect(stored!.history.map((revision) => revision.text)).toEqual(["First", "Second"]);
    expect(lines(store)).toHaveLength(1);
  });

  test("a delete removes the line and its images", async () => {
    const kept = await store.add({ app: "news", kind: "bug", text: "Kept", context });
    const gone = await store.add({ app: "news", kind: "bug", text: "Gone", context, images: [{ type: "image/png", data: PNG }, { type: "image/png", data: PNG }] });
    await store.remove(gone.id);
    expect((await store.list()).map((comment) => comment.id)).toEqual([kept.id]);
    for (const name of gone.images) expect(existsSync(join(store.dir, "images", name))).toBe(false);
    await expect(store.remove(gone.id)).rejects.toThrow(InputError);
  });

  test("writes made at once all land", async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => store.add({ app: "news", kind: "idea", text: `Note ${i}`, context })));
    const first = (await store.list())[0]!;
    await Promise.all([store.edit(first.id, { text: "Edited" }), store.add({ app: "news", kind: "idea", text: "Late", context })]);
    expect(await store.list()).toHaveLength(21);
  });

  test("bad input is refused", async () => {
    await expect(store.add({ app: "news", kind: "rant", text: "x", context })).rejects.toThrow(InputError);
    await expect(store.add({ app: "news", kind: "bug", severity: "fatal", text: "x", context })).rejects.toThrow(InputError);
    await expect(store.add({ app: "news", kind: "bug", text: 4, context })).rejects.toThrow(InputError);
    await expect(store.add({ app: "news", kind: "bug", text: "x", context: "none" })).rejects.toThrow(InputError);
    expect(await store.list()).toEqual([]);
  });
});

describe("QA-3 and QA-6: images", () => {
  test("only png, jpeg, gif and webp are taken", async () => {
    const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>").toString("base64");
    await expect(store.add({ app: "news", kind: "bug", text: "x", context, images: [{ type: "image/svg+xml", data: svg }] })).rejects.toThrow(InputError);
    // A file that says it is a PNG must be one.
    await expect(store.add({ app: "news", kind: "bug", text: "x", context, images: [{ type: "image/png", data: svg }] })).rejects.toThrow(InputError);
    const gif = Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;", "latin1").toString("base64");
    expect((await store.add({ app: "news", kind: "bug", text: "x", context, images: [{ type: "image/gif", data: gif }] })).images[0]).toEndWith("-0.gif");
  });

  test("an image over the size cap is refused", async () => {
    const small = openStore(join(dir, "round-2"), { imageBytes: 100 });
    const big = Buffer.concat([Buffer.from(PNG, "base64"), Buffer.alloc(200)]).toString("base64");
    await expect(small.add({ app: "news", kind: "bug", text: "x", context, images: [{ type: "image/png", data: big }] })).rejects.toThrow(/too large/);
    expect(existsSync(join(small.dir, "images"))).toBe(false);
  });
});

describe("QA-3: paths", () => {
  test("ids and names with path parts are refused", async () => {
    for (const id of ["../round-2", "a/b", "..", "x\\y", ""]) {
      await expect(store.edit(id, { text: "x" })).rejects.toThrow(InputError);
      await expect(store.remove(id)).rejects.toThrow(InputError);
    }
    for (const name of ["../comments.ndjson", "a/b.png", "..", "x.svg"]) expect(() => store.imagePath(name)).toThrow(InputError);
    await expect(store.mark("../x", true)).rejects.toThrow(InputError);
    await expect(store.add({ app: "../news", kind: "bug", text: "x", context })).rejects.toThrow(InputError);
    await expect(store.add({ app: "news", flow: "a/b", kind: "bug", text: "x", context })).rejects.toThrow(InputError);
  });
});

describe("QA-4: flow marks", () => {
  test("are saved in the round", async () => {
    await store.mark("create-page", true);
    await store.mark("search", true);
    await store.mark("search", false);
    expect(await store.marks()).toEqual({ "create-page": true });
    expect(JSON.parse(readFileSync(join(store.dir, "flows-done.json"), "utf8"))).toEqual({ "create-page": true });
  });
});
