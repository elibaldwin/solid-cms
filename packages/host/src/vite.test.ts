import { afterAll, expect, test } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serverEnv } from "./vite";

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
