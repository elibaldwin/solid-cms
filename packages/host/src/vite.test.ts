import { afterAll, expect, test } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import { depsCacheDir, serverEnv, unwatchedData } from "./vite";

const dirs: string[] = [];
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true });
  delete process.env.CMS_TEST_FROM_DOTENV;
  delete process.env.CMS_TEST_FROM_SHELL;
});

test("the dev server's render reads the app's .env as the production server does, under what the shell set", async () => {
  const dir = await mkdtemp(join(tmpdir(), "host-env-"));
  dirs.push(dir);
  await writeFile(join(dir, ".env"), "CMS_TEST_FROM_DOTENV=from-file\nCMS_TEST_FROM_SHELL=from-file\n");
  process.env.CMS_TEST_FROM_SHELL = "from-shell";
  const plugin = serverEnv();
  expect(plugin.apply).toBe("serve");
  (plugin.config as (user: { root: string }, env: { mode: string; command: string }) => void)({ root: dir }, { mode: "development", command: "serve" });
  expect(process.env.CMS_TEST_FROM_DOTENV).toBe("from-file");
  expect(process.env.CMS_TEST_FROM_SHELL).toBe("from-shell");
});

test("MEM-2: a file written under the app's .data doesn't reach the dev server's watcher; one under src does", async () => {
  const dir = await mkdtemp(join(tmpdir(), "host-watch-"));
  dirs.push(dir);
  await mkdir(join(dir, ".data/fidelity"), { recursive: true });
  await mkdir(join(dir, "src"), { recursive: true });
  const server = await createServer({ root: dir, configFile: false, logLevel: "silent", plugins: [unwatchedData()], server: { middlewareMode: true, ws: false } });
  try {
    const seen: string[] = [];
    server.watcher.on("all", (_event, path) => seen.push(path));
    // The watcher scans the folder before it reports changes.
    await new Promise((done) => setTimeout(done, 500));
    await writeFile(join(dir, ".data/fidelity/sheet.html"), "<p>sheet</p>");
    await writeFile(join(dir, "src/page.ts"), "export const page = 1;");
    await expect.poll(() => seen.some((path) => path.endsWith("page.ts")), { timeout: 5000 }).toBe(true);
    expect(seen.filter((path) => path.includes(".data"))).toEqual([]);
  } finally {
    await server.close();
  }
});

test("DEV-1: only the dev server on the app's usual port caches dependencies in Vite's own folder; a run, another server and a build each have one of their own, the same each time", () => {
  const usual = 4600;
  expect(depsCacheDir({ command: "serve", port: 4600, usual })).toBeUndefined();
  expect(depsCacheDir({ command: "serve", port: 4698, usual })).toBe("node_modules/.vite-4698");
  expect(depsCacheDir({ command: "serve", port: 4620, usual })).toBe("node_modules/.vite-4620");
  expect(depsCacheDir({ command: "serve", usual })).toBe("node_modules/.vite-5173");
  expect(depsCacheDir({ command: "serve", usual: 5173 })).toBeUndefined();
  expect(depsCacheDir({ id: "r0", command: "serve", port: 4620, usual })).toBe("node_modules/.vite-r0");
  expect(depsCacheDir({ command: "build", usual })).toBe("node_modules/.vite-build");
});
