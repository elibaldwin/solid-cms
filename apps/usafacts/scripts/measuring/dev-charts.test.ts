import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { toolPort } from "../production";

const app = join(import.meta.dir, "../..");
// Whether the app's .env sets the Flourish key: read as a yes or no, never as its value.
const keyInDotenv = existsSync(join(app, ".env")) && /^FLOURISH_API_KEY=\S+/m.test(readFileSync(join(app, ".env"), "utf8"));

// CHART-1: the dev server, started as the owner starts it (the key in .env, not in the shell), hands its charts the
// key, as the production server does.
test.skipIf(!keyInDotenv)("CHART-1: a page rendered by the dev server has every chart keyed when the key is in .env", async () => {
  const port = toolPort(4690);
  const env = { ...process.env };
  delete env.FLOURISH_API_KEY;
  const server = Bun.spawn(["bun", "--bun", "vite", "--port", String(port), "--strictPort"], { cwd: app, env, stdout: "ignore", stderr: "ignore" });
  try {
    let html = "";
    for (let tries = 0; tries < 60 && !html; tries++) {
      html = await fetch(`http://localhost:${port}/economy/taxes`).then((response) => (response.ok ? response.text() : ""), () => "");
      if (!html) await Bun.sleep(1000);
    }
    const charts = (html.match(/class="uf-flourish uf-chart-box"/g) ?? []).length;
    const keyed = (html.match(/data-flourish-key=/g) ?? []).length;
    expect(charts).toBeGreaterThan(0);
    expect(keyed).toBe(charts);
  } finally {
    server.kill();
    await server.exited;
  }
}, 120_000);
