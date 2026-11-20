import { sharedSpecs } from "@cms/e2e";
import { defineConfig, devices } from "@playwright/test";

const DEV_PORT = 4620;
const PROD_PORT = 4621;
// Each server gets a database of its own, dropped and seeded again at the start of every run.
const database = (name: string) => `${process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329"}/cms_usafacts_e2e_${name}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: true,
  reporter: [["list"]],
  projects: [
    { name: "dev", use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${DEV_PORT}` } },
    { name: "prod", use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PROD_PORT}` } },
    // The checks every app runs (ACCESS-2), against the production build.
    { name: "shared", testDir: sharedSpecs, use: { baseURL: `http://localhost:${PROD_PORT}` } },
  ],
  webServer: [
    { command: `bun run db:reset && bun --bun vite --port ${DEV_PORT} --strictPort`, env: { DATABASE_URL: database("dev") }, port: DEV_PORT, reuseExistingServer: false, timeout: 180_000 },
    { command: "bun run db:reset && bun run build && bun run start", env: { PORT: String(PROD_PORT), DATABASE_URL: database("prod") }, port: PROD_PORT, reuseExistingServer: false, timeout: 180_000 },
  ],
});
