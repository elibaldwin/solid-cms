import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

// The blocks are static: they are tested as the server renders them.
export default defineConfig({
  plugins: [solid({ ssr: true })],
  test: { pool: "threads", testTimeout: 20_000, hookTimeout: 30_000, environment: "node", include: ["src/**/*.test.{ts,tsx}"] },
});
