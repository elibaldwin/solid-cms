import { expect, test } from "bun:test";
import { chromium } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const app = join(import.meta.dir, "..");
const usual = Number(/--port (\d+)/.exec((JSON.parse(readFileSync(join(app, "package.json"), "utf8")) as { scripts: { dev: string } }).scripts.dev)![1]);
const server = process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329";
const modules = join(app, "node_modules");
const free = async (port: number) => !(await fetch(`http://localhost:${port}/`).then(() => true, () => false));
/** Every file of the dev server's dependency cache, with when it was written. */
const cache = () => Object.fromEntries((readdirSync(join(modules, ".vite"), { recursive: true }) as string[]).map((name) => [name, statSync(join(modules, ".vite", name)).mtimeMs]));
const caches = () => readdirSync(modules).filter((name) => name.startsWith(".vite-") && name !== ".vite-temp");

test("DEV-1: a spec run beside the app's dev server on its usual port leaves that server's dependency cache untouched, and a page loaded again draws its interactive parts with nothing refused", async () => {
  for (let tries = 0; !(await free(usual)); tries++) {
    if (tries === 60) throw new Error(`Port ${usual}, the app's usual dev port, is in use: this test starts the dev server there.`);
    await Bun.sleep(2000);
  }
  // As the owner starts it: no run id, the usual port. Its database is its own, so the spec run's reset doesn't touch it.
  const { CMS_RUN_ID: _run, CMS_PORT_OFFSET: _offset, NODE_ENV: _mode, ...env } = process.env;
  const own = { ...env, DATABASE_URL: `${server}/cms_news_e2e_${process.env.CMS_RUN_ID ?? "solo"}_devcache` };
  expect(await Bun.spawn(["bun", "run", "db:reset"], { cwd: app, env: own, stdout: "ignore", stderr: "ignore" }).exited).toBe(0);
  const dev = Bun.spawn(["bun", "--bun", join(modules, "vite/bin/vite.js"), "--port", String(usual), "--strictPort"], { cwd: app, env: own, stdout: "ignore", stderr: "ignore" });
  const browser = await chromium.launch();
  try {
    for (let tries = 0; await free(usual); tries++) {
      if (tries === 120) throw new Error("The dev server didn't start.");
      await Bun.sleep(500);
    }
    const load = async () => {
      const page = await browser.newPage({ baseURL: `http://localhost:${usual}` });
      const refused: string[] = [];
      page.on("response", (response) => {
        if (response.status() >= 400) refused.push(`${response.status()} ${new URL(response.url()).pathname}`);
      });
      try {
        await page.goto("/", { waitUntil: "networkidle" });
        const form = page.locator("form.ledger-newsletter");
        await form.getByRole("radio", { name: "Morning briefing" }).check({ timeout: 15_000 });
        await form.getByText("every weekday at 6:30am").waitFor({ timeout: 15_000 });
        return refused;
      } finally {
        await page.close();
      }
    };
    expect(await load()).toEqual([]);
    const [served, kept] = [cache(), caches()];
    // A single spec run in the same app, as one is started by hand: no run id, its own ports. It opens the editor. Its
    // settings differ from the server's (here NODE_ENV, as a test runner sets it), so a cache shared with the server would
    // be built anew under it.
    const spec = Bun.spawn(["bunx", "playwright", "test", "e2e/inline.spec.ts"], { cwd: app, env: { ...env, NODE_ENV: "test", CMS_E2E_SCOPE: "dev", CMS_PORT_OFFSET: "900" }, stdout: "ignore", stderr: "ignore" });
    expect(await spec.exited).toBe(0);
    expect(cache()).toEqual(served);
    expect(caches().filter((name) => !kept.includes(name)).length).toBeLessThanOrEqual(1);
    expect(await load()).toEqual([]);
  } finally {
    await browser.close();
    dev.kill();
    await dev.exited;
  }
}, 300_000);
