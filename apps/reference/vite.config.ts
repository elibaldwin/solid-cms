import { cmsEditor } from "@cms/editor/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    solid({ start: { nodeServer: true }, ssr: true, serverFunctions: true }),
    cmsEditor({ editor: "src/admin/editor.tsx", preview: "src/admin/preview.tsx" }),
  ],
  build: {
    target: "esnext",
    manifest: true,
    // Server-only packages that load their own files at runtime. They stay out of the server bundle,
    // so the app lists them as its own dependencies.
    rolldownOptions: { external: [/^@electric-sql\/pglite/, /^drizzle-kit/, /^drizzle-orm/] },
  },
  test: { pool: "threads", environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"], passWithNoTests: true },
});
