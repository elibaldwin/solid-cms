import { defineConfig, devices } from "@playwright/test";

// SCALE-3: the editor on the full import (run "bun run import:full" first). Not part of verify.
//   bunx playwright test -c playwright.measure.config.ts
const PORT = 4641;

export default defineConfig({
  testDir: "./scripts",
  testMatch: /measure-editor\.ts$/,
  reporter: [["list"]],
  timeout: 1_800_000,
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, viewport: { width: 1600, height: 1000 } },
  webServer: {
    // A fresh copy of the imported database, so what the measurements change stays out of the import.
    command: "bun scripts/measuring/measure-copy.ts && bun run build && bun run start",
    env: { PORT: String(PORT), DATABASE_URL: "postgres://cms:cms@localhost:54329/cms_usafacts_measure" },
    port: PORT,
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
