import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Several runs of verify may go at once, so the proxy gets a free port, found here once and inherited by the web
// server and the workers, which load this file again.
const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
process.env.QA_E2E_PORT ??= String(await freePort());
process.env.QA_E2E_DIR ??= mkdtempSync(join(tmpdir(), "qa-e2e-"));
const url = `http://localhost:${process.env.QA_E2E_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: true,
  reporter: [["list"]],
  use: { baseURL: url },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: { command: "bun e2e/server.ts", url: `${url}/__qa/apps`, reuseExistingServer: false, timeout: 30_000 },
});
