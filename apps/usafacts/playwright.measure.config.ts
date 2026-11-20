import { defineConfig, devices } from "@playwright/test";

// SCALE-3: the editor on the full import (run "bun run import:full" first). Not part of verify.
//   bunx playwright test -c playwright.measure.config.ts
const PORT = 4641;

export default defineConfig({
  testDir: "./scripts",
  testMatch: /measure-editor\.ts$/,
  reporter: [["list"]],
  timeout: 600_000,
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, viewport: { width: 1600, height: 1000 } },
  webServer: {
    // The imported database as it is: built and started, never reset.
    command: "bun run build && bun run start",
    env: { PORT: String(PORT), DATABASE_URL: "postgres://cms:cms@localhost:54329/cms_usafacts" },
    port: PORT,
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
