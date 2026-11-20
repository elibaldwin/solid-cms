import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

// The checks across apps that render components: in a browser-like document, as the reference app's own tests run.
export default defineConfig({
  plugins: [solid()],
  test: { pool: "threads", environment: "jsdom", include: ["src/**/*.test.tsx"] },
});
