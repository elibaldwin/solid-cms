import { afterAll, beforeAll, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { fileStorage } from "@cms/core/assets";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { azureBlobStorage, blobSettings, storageFromEnv } from "./index";
import { AZURITE, scratchContainer } from "./testing";

let scratch: Awaited<ReturnType<typeof scratchContainer>>;
let folder: string;
beforeAll(async () => {
  scratch = await scratchContainer("adapter");
  folder = await mkdtemp(join(tmpdir(), "cms-blob-"));
});
afterAll(async () => {
  await scratch?.drop();
  if (folder) await rm(folder, { recursive: true, force: true });
});

const bytes = (text: string) => new TextEncoder().encode(text);
const settings = { connectionString: AZURITE.connectionString };

test("BLOB-1: a Blob container keeps, reads, lists and removes files as the folder does", async () => {
  const blob = azureBlobStorage({ container: scratch.name, settings });
  const disk = fileStorage({ dir: folder });
  for (const store of [disk, blob]) {
    await store.put("a1/photo.jpg", bytes("one"));
    await store.put("a1/notes.pdf", bytes("two"));
    await store.put("_v/a1/photo.jpg/320.webp", bytes("three"));
    await store.put("b2/other.png", bytes("four"));
    await store.put("a1/notes.pdf", bytes("two, again"));
  }
  for (const store of [disk, blob]) {
    expect(new TextDecoder().decode((await store.get("a1/notes.pdf"))!)).toBe("two, again");
    expect(await store.get("a1/none.jpg")).toBeNull();
    expect(await store.has("a1/photo.jpg")).toBe(true);
    expect(await store.has("a1/none.jpg")).toBe(false);
    expect(await store.list("a1")).toEqual(["a1/notes.pdf", "a1/photo.jpg"]);
    expect(store.url("a1/photo.jpg")).toBe("/media/a1/photo.jpg");
    await store.delete("a1/photo.jpg");
    await store.delete("a1/photo.jpg");
    await store.deleteAll("_v/a1");
    expect(await store.list("a1")).toEqual(["a1/notes.pdf"]);
    expect(await store.list("_v")).toEqual([]);
    expect(await store.list("b2")).toEqual(["b2/other.png"]);
    await expect(store.put("../escape", bytes("x"))).rejects.toThrow("Invalid storage key");
  }
});

test("BLOB-1: what it stores is served by the store, with its type and how long to keep it", async () => {
  const blob = azureBlobStorage({ container: scratch.name, settings, prefix: "site" });
  const data = bytes("body{color:red}");
  await blob.put("_cms/site.abc.css", data, { contentType: "text/css; charset=utf-8", cacheControl: "public, max-age=31536000, immutable" });
  const served = await fetch(`${scratch.url}/site/_cms/site.abc.css`);
  expect(served.status).toBe(200);
  expect(served.headers.get("content-type")).toBe("text/css; charset=utf-8");
  expect(served.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  expect(createHash("sha1").update(new Uint8Array(await served.arrayBuffer())).digest("hex")).toBe(createHash("sha1").update(data).digest("hex"));
  expect(await blob.list("_cms")).toEqual(["_cms/site.abc.css"]);
});

test("BLOB-1: a container that isn't there yet is made on the first file", async () => {
  const name = `made-${Date.now().toString(36)}`;
  const blob = azureBlobStorage({ container: name, settings });
  expect(await blob.get("a/b.txt")).toBeNull();
  expect(await blob.list("a")).toEqual([]);
  await blob.put("a/b.txt", bytes("first"));
  expect(new TextDecoder().decode((await blob.get("a/b.txt"))!)).toBe("first");
  await (await import("./index")).blobService(settings).getContainerClient(name).delete();
});

test("BLOB-1: it signs in with a connection string where one is set, and with the managed identity in Azure", () => {
  expect(blobSettings({})).toBeUndefined();
  expect(blobSettings({ CMS_BLOB_CONNECTION_STRING: "c", CMS_BLOB_ACCOUNT_URL: "https://a.example" })).toEqual({ connectionString: "c" });
  expect(blobSettings({ CMS_BLOB_ACCOUNT_URL: "https://a.example", AZURE_CLIENT_ID: "id" })).toEqual({ accountUrl: "https://a.example", clientId: "id" });
  expect(storageFromEnv("media", {}, {})).toBeUndefined();
  expect(storageFromEnv("media", {}, { CMS_BLOB_ACCOUNT_URL: "https://a.example" })?.baseUrl).toBe("/media");
});
