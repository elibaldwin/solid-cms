import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { CLIENT_ENTRY, cmsEditor, type CmsEditorOptions } from "@cms/editor/vite";
import solid from "@solidjs/vite-plugin";
import type { Plugin, PluginOption } from "vite";

const APP = "virtual:cms-app";
const DEFAULTS = "node_modules/@cms/host/src/app";

/**
 * A CMS site's Vite setup in one call (ONE-2): server rendering and the published site's client entry, the editor and
 * its preview, and what an app may leave out. By convention an app has `cms.config.ts`, `cms.db.ts`, `migrations/`
 * and `src/PageView.tsx`. `src/middleware.ts`, `src/entry-server.tsx`, `src/server/cms.ts` (exporting `site`) and
 * `src/islands.ts` are its own when it writes them, and the host's defaults otherwise.
 */
export function cmsHost(options: { editor?: CmsEditorOptions } = {}): PluginOption[] {
  const root = process.cwd();
  const own = (file: string) => (existsSync(resolve(root, file)) ? file : undefined);
  const path = (file: string) => JSON.stringify(resolve(root, file).replaceAll("\\", "/"));
  const app: Plugin = {
    name: "cms-host-app",
    enforce: "pre",
    config: () => ({
      build: { target: "esnext", manifest: true, rolldownOptions: { external: [/^@electric-sql\/pglite/, "sharp"] } },
    }),
    resolveId: (id) => (id === APP ? `\0${APP}` : undefined),
    load(id) {
      if (id !== `\0${APP}`) return undefined;
      const site = own("src/server/cms.ts")
        ? `export { site } from ${path("src/server/cms.ts")};`
        : `import { createSite } from "@cms/host/site";
import openDb from ${path("cms.db.ts")};
import migrations from ${path("migrations/index.ts")};
export const site = createSite({ config, migrations, openDb, mediaDir: ".data/media" });`;
      const islands = own("src/islands.ts") ? `export { islands } from ${path("src/islands.ts")};` : "export const islands = {};";
      return `import config from ${path("cms.config.ts")};
export { config };
${site}
${islands}
export { default as PageView } from ${path("src/PageView.tsx")};
`;
    },
  };
  return [
    // First: the Solid plugin keeps a client manifest only if the config already asks for one when its hook runs.
    app,
    // Server rendering, server functions, the middleware, and the client entry, which hydrates the islands.
    solid({
      start: { nodeServer: true, middleware: own("src/middleware.ts") ?? `${DEFAULTS}/middleware.ts`, entries: { client: CLIENT_ENTRY, server: own("src/entry-server.tsx") ?? `${DEFAULTS}/entry-server.tsx` } },
      ssr: true,
      serverFunctions: true,
    }),
    // The editor and its preview, as two more entries of the same build.
    cmsEditor(options.editor),
  ];
}
