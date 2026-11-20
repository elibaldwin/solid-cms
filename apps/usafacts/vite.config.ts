import { cmsEditor } from "@cms/editor/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Server rendering, server functions, and the middleware that serves media and sign-in.
    solid({ start: { nodeServer: true, middleware: "./src/middleware.ts" }, ssr: true, serverFunctions: true }),
    // The editor and its preview, as two more entries of the same build.
    cmsEditor({ editor: "src/admin/editor.tsx", preview: "src/admin/preview.tsx" }),
  ],
  build: { target: "esnext", manifest: true, rolldownOptions: { external: [/^@electric-sql\/pglite/, "sharp"] } },
});
