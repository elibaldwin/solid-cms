import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid()],
  test: { pool: "threads", environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"], passWithNoTests: true },
});
