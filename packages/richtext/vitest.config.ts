import { defineConfig } from "vitest/config";

export default defineConfig({ test: { pool: "threads", testTimeout: 20_000, hookTimeout: 30_000, environment: "jsdom", include: ["src/**/*.test.ts"] } });
