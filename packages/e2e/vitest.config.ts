import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

// The checks across apps that render components: in a browser-like document, as the reference app's own tests run.
export default defineConfig({
  plugins: [solid()],
  test: { pool: "threads", testTimeout: 20_000, hookTimeout: 30_000, environment: "jsdom", include: ["src/**/*.test.tsx"] },
});
