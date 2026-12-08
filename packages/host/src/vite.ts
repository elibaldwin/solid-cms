import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CLIENT_ENTRY, cmsEditor, type CmsEditorOptions } from "@cms/editor/vite";
import solid from "@solidjs/vite-plugin";
import { loadEnv, type Plugin, type PluginOption } from "vite";

const APP = "virtual:cms-app";
const DEFAULTS = "node_modules/@cms/host/src/app";

/**
 * A CMS site's Vite setup in one call (ONE-2): server rendering and the published site's client entry, the editor and
 * its preview, and what an app may leave out. By convention an app has `cms.config.ts`, `cms.db.ts`, `migrations/`
 * and `src/PageView.tsx`; its layout, `src/App.tsx`, is the preview's too (PREVIEW-1). `src/middleware.ts`, `src/entry-server.tsx`, `src/server/cms.ts` (exporting `site`) and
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
      build: { target: "esnext", manifest: true, rolldownOptions: { external: [/^@electric-sql\/pglite/, "sharp", "@cms/azure-blob"] } },
      // BLOB-2: a script finds the files it loads beside itself, so the build's files can be served from another address.
      experimental: { renderBuiltUrl: (_file: string, context: { hostType: string; ssr: boolean }) => (context.hostType === "js" && !context.ssr ? { relative: true } : undefined) },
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
    cmsEditor({ outDir: `${runDist()}/client`, ...(own("src/App.tsx") ? { layout: "src/App.tsx" } : {}), ...options.editor }),
    serverEnv(),
    unwatchedData(),
    // Last, so it has the last word on where things go.
    runDirs(),
  ];
}

/**
 * The server reads its settings and keys from process.env, which Bun fills from the app's .env for the production
 * server. Vite doesn't, so in development the .env's values are put there for the server's render too, under what the
 * shell already set. Nothing reaches the client this way: Vite gives the client only VITE_ values.
 */
export function serverEnv(): Plugin {
  return {
    name: "cms-host-server-env",
    apply: "serve",
    config(user, { mode }) {
      const dir = resolve(user.root ?? process.cwd(), user.envDir || ".");
      for (const [name, value] of Object.entries(loadEnv(mode, dir, ""))) if (process.env[name] === undefined) process.env[name] = value;
    },
  };
}

/**
 * MEM-2: what a run writes under an app's .data (media, fonts, measurements, screenshots, exports) never makes the dev
 * server reload or rebuild. The files the app serves from there are read by its own routes, not by Vite.
 */
export function unwatchedData(): Plugin {
  return {
    name: "cms-host-unwatched-data",
    apply: "serve",
    config: () => ({ server: { watch: { ignored: ["**/.data/**"] } } }),
  };
}

/** Where a run of verify builds and caches, so two runs on one machine don't overwrite each other's (TEST-2). */
export const runDist = () => (process.env.CMS_RUN_ID ? `dist/e2e-${process.env.CMS_RUN_ID}` : "dist");

/** The port the app's dev server is started on: the one its `dev` script names, or Vite's default. */
function usualPort(root: string): number {
  const scripts = existsSync(resolve(root, "package.json")) ? (JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { scripts?: { dev?: string } }).scripts : undefined;
  return Number(/--port[= ](\d+)/.exec(scripts?.dev ?? "")?.[1] ?? 5173);
}

/**
 * DEV-1: where a run caches its dependencies. Only the app's dev server on its usual port uses Vite's own folder;
 * anything started beside it has one of its own, which the next of its kind reuses: a run of verify or check by its run
 * id, another dev server (the one a spec run starts, say) by its port, and a build.
 */
export function depsCacheDir(run: { id?: string; command: "serve" | "build"; port?: number; usual: number }): string | undefined {
  if (run.id) return `node_modules/.vite-${run.id}`;
  if (run.command === "build") return "node_modules/.vite-build";
  const port = run.port ?? 5173;
  return port === run.usual ? undefined : `node_modules/.vite-${port}`;
}

function runDirs(): Plugin {
  return {
    name: "cms-host-run-dirs",
    config(user, { command }) {
      const run = process.env.CMS_RUN_ID;
      const cacheDir = depsCacheDir({ id: run, command, port: user.server?.port, usual: usualPort(user.root ?? process.cwd()) });
      if (!run) return cacheDir ? { cacheDir } : undefined;
      const dist = runDist();
      return {
        cacheDir,
        build: { outDir: `${dist}/client` },
        environments: { client: { build: { outDir: `${dist}/client` } }, ssr: { build: { outDir: `${dist}/server` } } },
      };
    },
  };
}
