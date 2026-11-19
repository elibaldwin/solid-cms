import { cmsEditor } from "@cms/editor/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    solid({ start: { nodeServer: true, middleware: "./src/middleware.ts" }, ssr: true, serverFunctions: true }),
    cmsEditor({ editor: "src/admin/editor.tsx", preview: "src/admin/preview.tsx" }),
  ],
  build: {
    target: "esnext",
    manifest: true,
    // PGlite loads its own WASM files at runtime and sharp its own native library, so both stay out of the
    // server bundle and the app lists them as its own dependencies.
    rolldownOptions: { external: [/^@electric-sql\/pglite/, "sharp"] },
  },
  test: { pool: "threads", environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"], passWithNoTests: true },
});
