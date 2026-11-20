import { defineConfig, devices } from "@playwright/test";

// REVIEW-1: photographs every editor screen for the review gallery. Not part of verify.
// Run from the repo root:   bun run screenshots <milestone>
const PORT = 4435;

export default defineConfig({
  testDir: "./scripts",
  testMatch: /screenshots\.ts$/,
  reporter: [["list"]],
  workers: 1,
  timeout: 180_000,
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, deviceScaleFactor: 1, contextOptions: { reducedMotion: "reduce" } },
  webServer: {
    command: "bun run db:reset && bun run build && bun run start",
    env: { RESERVATIONS_PORT: "4496", PORT: String(PORT), DATABASE_URL: "postgres://cms:cms@localhost:54329/cms_restaurant_gallery" },
    port: PORT,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
