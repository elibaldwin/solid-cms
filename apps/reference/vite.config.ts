import { cmsHost } from "@cms/host/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Server rendering, the editor and its preview, by the host's conventions; this app writes its own middleware,
  // server entry, site and islands.
  plugins: [cmsHost()],
  test: { pool: "threads", environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"] },
});
