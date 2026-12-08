import { azureBlobStorage } from "@cms/azure-blob";
import { AZURITE, scratchContainer } from "@cms/azure-blob/testing";
import { createDatabase, dropDatabase } from "@cms/core/postgres";
import { attempt, builtDir, e2eDatabase, expect, test } from "@cms/e2e";
import { request as http } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { port, serve, type Served } from "./servers";

// BLOB-1 to BLOB-3, on a production server of the reference app whose media and built files are in Blob storage:
// Azurite's, in containers of the test's own. Never Azure.
const cms = (args: string[], env: Record<string, string>) =>
  new Promise<{ code: number | null; out: string }>((done) => {
    const child = spawn("bunx", ["cms", ...args], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.once("exit", (code) => done({ code, out }));
  });
const status = async (url: string) => (await fetch(url)).status;

test("BLOB-1 to BLOB-3: the media and the build's files are in the store; pages, their scripts and the editor read them there, and an earlier build's files stay", async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  const [media, built] = await Promise.all([scratchContainer("media"), scratchContainer("build")]);
  const database = `${e2eDatabase("reference", "prod")}_blob${attempt(testInfo).replaceAll("-", "_")}`;
  const env = {
    DATABASE_URL: database,
    CMS_BLOB_CONNECTION_STRING: AZURITE.connectionString,
    CMS_BLOB_MEDIA_CONTAINER: media.name,
    CMS_BLOB_BUILD_CONTAINER: built.name,
    CMS_MEDIA_URL: media.url,
    CMS_STATIC_URL: built.url,
  };
  const next = await mkdtemp(join(tmpdir(), "cms-next-build-"));
  let server: Served | undefined;
  try {
    await dropDatabase(database);
    await createDatabase(database);
    // The seed uploads its photo to the store, with its sizes beside it (BLOB-1, BLOB-3).
    const prepared = await cms(["db:prepare"], env);
    expect(prepared.code, prepared.out).toBe(0);
    const store = azureBlobStorage({ container: media.name, settings: { connectionString: AZURITE.connectionString } });
    expect((await store.list("asset-harbor")).length).toBe(1);
    expect((await store.list("_v/asset-harbor")).length).toBeGreaterThan(3);

    const uploaded = await cms(["upload", "--dir", `${builtDir()}/client`], env);
    expect(uploaded.code, uploaded.out).toBe(0);
    expect(uploaded.out).toMatch(/Added [1-9]\d* files, put 0 again, and left 0 that were there/);
    const sample = await cms(["media", "sizes", "--sample", "1"], env);
    expect(sample.code, sample.out).toBe(0);
    expect(sample.out).toContain("would take about");
    const sized = await cms(["media", "sizes"], env);
    expect(sized.code, sized.out).toBe(0);
    expect(sized.out).toContain("Every image has its sizes stored");

    server = await serve(port(4139), env);
    const editor = await http.newContext({ baseURL: server.origin });
    await editor.post("/admin/login", { form: { username: "admin", password: "admin" }, maxRedirects: 0 });
    const call = async (name: string, ...args: unknown[]) => {
      const answer = (await (await editor.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } })).json()) as { value?: Record<string, unknown> & { id?: string; rows?: { url: string }[] }; error?: string };
      if (!answer.value) throw new Error(`${name}: ${answer.error}`);
      return answer.value;
    };
    const path = `/blob-${Date.now().toString(36)}`;
    const made = await call("createEntry", "landingPage", {
      title: "Blob",
      path,
      blocks: [
        { id: "whole", type: "Image", props: { image: "asset-harbor" } },
        { id: "square", type: "Image", props: { image: "asset-harbor", ratio: "1:1" } },
        { id: "more", type: "Disclosure", props: { summary: "More", details: "Read from the store" } },
      ],
    });
    await call("publishEntries", [made.id]);
    // The editor shows the library's files at the store's address.
    const listed = await call("listAssets", { page: 1, pageSize: 50 });
    expect(listed.rows?.find((row) => row.url.includes("asset-harbor"))?.url).toBe(`${media.url}/asset-harbor/harbor.jpg`);

    const reader = await browser.newPage();
    const failed: string[] = [];
    reader.on("requestfailed", (request) => failed.push(request.url()));
    reader.on("console", (message) => void (message.type() === "error" && failed.push(message.text())));
    reader.on("response", (response) => void (response.status() >= 400 && failed.push(`${response.status()} ${response.url()}`)));
    await reader.goto(`${server.origin}${path}`);
    // The stylesheet and the scripts are the store's, and the island they hydrate works.
    const sheet = await reader.locator('link[rel="stylesheet"]').first().getAttribute("href");
    expect(sheet).toMatch(new RegExp(`^${built.url}/_cms/site\\.[0-9a-f]{16}\\.css$`));
    const entry = await reader.locator("script#cms-entry").getAttribute("src");
    expect(entry?.startsWith(`${built.url}/assets/`)).toBe(true);
    await reader.getByRole("button", { name: "More" }).click();
    await expect(reader.getByText("Read from the store")).toBeVisible();
    // An image's stored sizes are read from the store; a crop, not stored, is made by the server once and kept.
    const sources = await reader.locator("img").evaluateAll((images) => images.map((image) => (image as HTMLImageElement).srcset.split(", ").map((each) => each.split(" ")[0]!)));
    const whole = sources.find((each) => each.some((url) => url.includes("/_v/")))!;
    expect(whole.every((url) => url.startsWith(`${media.url}/`))).toBe(true);
    const square = sources.find((each) => each.some((url) => url.includes("ar=1x1")))!;
    expect(square.every((url) => url.startsWith("/media/asset-harbor/"))).toBe(true);
    for (const url of [...whole, square[0]!]) expect(await status(new URL(url, server.origin).href)).toBe(200);
    expect((await store.list("_v/asset-harbor")).some((key) => key.includes("-1x1-"))).toBe(true);
    expect(failed).toEqual([]);
    await reader.close();
    await editor.dispose();

    // The next build's files are added; the files of the build that drew the page are still there.
    await mkdir(join(next, "assets"), { recursive: true });
    await writeFile(join(next, "assets", "entry-client-next0000.js"), "export {};");
    const again = await cms(["upload", "--dir", next], env);
    expect(again.code, again.out).toBe(0);
    expect(again.out).toContain("Added 1 files, put 0 again, and left 0 that were there. Nothing was deleted.");
    for (const url of [sheet!, entry!, `${built.url}/assets/entry-client-next0000.js`]) expect(await status(url)).toBe(200);
    const same = await cms(["upload", "--dir", `${builtDir()}/client`], env);
    expect(same.out).toMatch(/Added 0 files, put \d+ again, and left [1-9]\d* that were there/);
  } finally {
    await server?.stop();
    await rm(next, { recursive: true, force: true });
    await dropDatabase(database);
    await Promise.all([media.drop(), built.drop()]);
  }
});
