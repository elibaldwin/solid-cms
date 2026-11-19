import { defineConfig, devices } from "@playwright/test";

const DEV_PORT = 4100;
const PROD_PORT = 4101;

export default defineConfig({
  testDir: "./e2e",
  snapshotPathTemplate: "{testDir}/__snapshots__/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: true,
  reporter: [["list"]],
  projects: [
    {
      name: "dev",
      testIgnore: /\.prod\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${DEV_PORT}` },
    },
    { name: "prod", use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PROD_PORT}` } },
  ],
  webServer: [
    { command: `bun run dev --port ${DEV_PORT} --strictPort`, port: DEV_PORT, reuseExistingServer: false },
    {
      command: "bun run build && bun run start",
      env: { PORT: String(PROD_PORT) },
      port: PROD_PORT,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
