import { sharedSpecs } from "@cms/e2e";
import { defineConfig, devices } from "@playwright/test";

const DEV_PORT = 4100;
const PROD_PORT = 4101;
// Each server gets a database of its own, dropped and seeded again at the start of every run.
const database = (name: string) => `${process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329"}/cms_reference_e2e_${name}`;

export default defineConfig({
  testDir: "./e2e",
  snapshotPathTemplate: "{testDir}/__snapshots__/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: true,
  reporter: [["list"]],
  // CMS_E2E_TRACE=1 keeps a trace of each failing test, to see what a flaky one sent and got back.
  use: { trace: process.env.CMS_E2E_TRACE ? "retain-on-failure" : "off" },
  projects: [
    {
      name: "dev",
      testIgnore: /\.prod\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${DEV_PORT}` },
    },
    { name: "prod", use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PROD_PORT}` } },
    // The checks every app runs (ACCESS-2), against the production build.
    { name: "shared", testDir: sharedSpecs, use: { baseURL: `http://localhost:${PROD_PORT}` } },
  ],
  webServer: [
    {
      command: `bun run db:reset && bun --bun vite --port ${DEV_PORT} --strictPort`,
      // Scheduled publishing looks every second, so a test can see a change happen.
      env: { DATABASE_URL: database("dev"), CMS_SCHEDULER_MS: "1000" },
      port: DEV_PORT,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "bun run db:reset && bun run build && bun run start",
      env: { PORT: String(PROD_PORT), DATABASE_URL: database("prod"), CMS_SCHEDULER_MS: "1000" },
      port: PROD_PORT,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
