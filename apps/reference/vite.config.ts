import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid({ start: { nodeServer: true }, ssr: true })],
  build: { target: "esnext" },
  test: { pool: "threads", environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"], passWithNoTests: true },
});
