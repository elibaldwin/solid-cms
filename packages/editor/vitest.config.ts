import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid()],
  test: { pool: "threads", testTimeout: 20_000, hookTimeout: 30_000, environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"] },
});
