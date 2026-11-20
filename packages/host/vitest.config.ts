import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid({ ssr: true })],
  test: { pool: "threads", environment: "node", include: ["src/**/*.test.{ts,tsx}"], passWithNoTests: true },
});
