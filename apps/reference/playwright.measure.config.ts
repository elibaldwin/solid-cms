import { defineConfig, devices } from "@playwright/test";
import { target } from "./scripts/target";

// Drives the editor against the large dataset to take the QUAL-1 measurements. Not part of verify.
// Run after "bun run seed:large" and "bun run build":   playwright test -c playwright.measure.config.ts
const PORT = 4311;

export default defineConfig({
  testDir: "./scripts",
  testMatch: /measure-editor\.ts$/,
  reporter: [["list"]],
  timeout: 300_000,
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, viewport: { width: 1600, height: 1000 } },
  webServer: { command: "bun dist/server/node.js", env: { PORT: String(PORT), CMS_STOP_GRACE_MS: "0", ...target.env }, port: PORT, reuseExistingServer: false, timeout: 120_000 },
});
