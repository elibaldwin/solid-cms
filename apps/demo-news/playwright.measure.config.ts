import { defineConfig, devices } from "@playwright/test";

// Section 7 of the v2 spec: the editor on the front page, and what resizing an image costs. Not part of verify.
//   bunx playwright test -c playwright.measure.config.ts
const PORT = 4341;

export default defineConfig({
  testDir: "./scripts",
  testMatch: /measure-editor\.ts$/,
  reporter: [["list"]],
  timeout: 300_000,
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, viewport: { width: 1600, height: 1000 } },
  webServer: {
    command: "bun run db:reset && bun run build && bun run start",
    env: { PORT: String(PORT), DATABASE_URL: "postgres://cms:cms@localhost:54329/cms_news_measure" },
    port: PORT,
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
