import { existsSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

export const ADMIN_ENVIRONMENT = "admin";
export const ADMIN_MANIFEST = ".vite/admin-manifest.json";

/** The entries the plugin writes for an app that doesn't write its own (ONE-2). */
export const EDITOR_ENTRY = "virtual:cms-editor";
export const PREVIEW_ENTRY = "virtual:cms-preview";
const ISLANDS = "virtual:cms-islands";
/**
 * The published site's client entry, for `start.entries.client`: it hydrates the app's islands (`islands` below).
 * The path is inside the app, through its dependency on this package, as the Solid plugin wants it.
 */
export const CLIENT_ENTRY = "node_modules/@cms/editor/src/client-entry.ts";

const EDITOR_MODULES = fileURLToPath(new URL("./index.ts", import.meta.url));
const NODE_MODULES = /[\\/]node_modules[\\/]/;
/** Whether a package the app depends on is linked from this workspace rather than installed. */
function linked(name: string, from: string): boolean {
  for (let dir = from; ; dir = dirname(dir)) {
    const installed = join(dir, "node_modules", name);
    if (existsSync(installed)) return !NODE_MODULES.test(realpathSync(installed));
    if (dirname(dir) === dir) return false;
  }
}
/**
 * The scan drops code it judges unreachable. Without Solid's compiler a `ref={el}` isn't an assignment, so a check like
 * `if (!el) return` hides the imports after it, such as an island's dynamic import of the library it draws with. So the scan
 * keeps every module whole. Vite hands these plugins to its bundling of the dependencies too, which this leaves alone.
 */
const scanEverything = {
  name: "cms-editor:scan-everything",
  options(input: { plugins?: unknown }) {
    const scanning = [input.plugins].flat(Infinity).some((plugin) => (plugin as { name?: string } | null)?.name === "vite:dep-scan:resolve");
    return scanning ? { ...input, treeshake: false } : null;
  },
};

export interface CmsEditorOptions {
  /** The editor's entry. By default the plugin writes it: the editor over the app's config, at /admin. */
  editor?: string;
  /** The preview's entry. By default the plugin writes it: the app's `PageView` around the blocks, inside its layout when it has one. */
  preview?: string;
  /** The app's config, its page view, its layout and its islands, for the entries the plugin writes. */
  config?: string;
  pageView?: string;
  /**
   * The app's layout (`src/App.tsx`), drawn around the page in the preview when the config declares regions (PREVIEW-1).
   * A layout that reads anything else from the page result (the reference app's reads its globals) stays server-only:
   * its config declares no regions, so the preview draws the page alone, as before.
   */
  layout?: string;
  islands?: string;
  outDir?: string;
}

/**
 * Builds the editor and its preview as their own bundle, separate from the site's client bundle.
 * Sharing one bundle would pull editor-only code into chunks that published pages load.
 * The files land in `<client outDir>/_admin`, described by `.vite/admin-manifest.json`.
 * It also writes, from the app's own files, the entries every app would otherwise copy: the editor's, the preview's,
 * and the module that hands the published site's client entry (`CLIENT_ENTRY`) the app's islands.
 */
export function cmsEditor(options: CmsEditorOptions = {}): Plugin {
  let root = process.cwd();
  const path = (file: string) => JSON.stringify(resolve(root, file).replaceAll("\\", "/"));
  const sources: Record<string, () => string> = {
    [EDITOR_ENTRY]: () => `import { mountEditor } from "@cms/editor";
import config from ${path(options.config ?? "cms.config.ts")};
mountEditor(document.getElementById("cms-root"), { config, basePath: "/admin", previewUrl: "/admin/preview" });
`,
    [PREVIEW_ENTRY]: () => `import { PREVIEW_BRIDGE, PREVIEW_READY, mountPreview } from "@cms/solid";
import config from ${path(options.config ?? "cms.config.ts")};
import PageView from ${path(options.pageView ?? "src/PageView.tsx")};
${options.layout ? `import Layout from ${path(options.layout)};\n` : ""}// The page as it is being edited, drawn by the same components as the published site, in the site's layout when it has regions.
window[PREVIEW_BRIDGE] = mountPreview({ config, root: document.getElementById("cms-root"), PageView${options.layout ? ", Layout: config.regions.size > 0 ? Layout : undefined" : ""} });
window.parent.postMessage(PREVIEW_READY, location.origin);
`,
    [ISLANDS]: () => `export { islands } from ${path(options.islands ?? "src/islands.ts")};
`,
  };
  return {
    name: "cms-editor",
    configResolved(config) {
      root = config.root;
    },
    // OPTDEP-1: the dev server serves every page, the editor and its preview through the client environment, and finds
    // their dependencies by scanning from its entries before a page asks. The scan can't read a virtual module, so it is
    // given the files those import: the site's islands, and the editor's and the preview's modules.
    configEnvironment(name, config, env) {
      if (env.command !== "serve" || name !== "client") return undefined;
      // The Solid plugin excludes the packages that ship Solid source, so they aren't bundled as dependencies, and the
      // scan then doesn't read them either. One linked from this workspace is served as source anyway: the scan reads it.
      if (config.optimizeDeps?.exclude) config.optimizeDeps.exclude = config.optimizeDeps.exclude.filter((dependency) => !linked(dependency, root));
      const app = [options.config ?? "cms.config.ts", options.pageView ?? "src/PageView.tsx", options.layout, options.islands ?? "src/islands.ts"];
      // The editor's own modules import what the preview draws with from @cms/solid.
      const entries = [...app, options.editor ?? EDITOR_MODULES, options.preview].filter((entry): entry is string => Boolean(entry));
      return { optimizeDeps: { entries, rolldownOptions: { plugins: [scanEverything] } } };
    },
    resolveId(id) {
      return id in sources ? `\0${id}` : undefined;
    },
    load(id) {
      return id.startsWith("\0") && id.slice(1) in sources ? sources[id.slice(1)]!() : undefined;
    },
    config(user) {
      root = resolve(user.root ?? root);
      return {
        environments: {
          [ADMIN_ENVIRONMENT]: {
            consumer: "client",
            build: {
              outDir: options.outDir ?? "dist/client",
              emptyOutDir: false,
              assetsDir: "_admin",
              manifest: ADMIN_MANIFEST,
              rolldownOptions: { input: { editor: options.editor ?? EDITOR_ENTRY, preview: options.preview ?? PREVIEW_ENTRY } },
            },
          },
        },
      };
    },
    buildApp: {
      order: "post",
      async handler(builder) {
        // Once any plugin has a buildApp hook, Vite no longer builds the remaining environments itself.
        const admin = builder.environments[ADMIN_ENVIRONMENT];
        for (const environment of Object.values(builder.environments)) {
          if (environment !== admin && !environment.isBuilt) await builder.build(environment);
        }
        if (admin) await builder.build(admin);
      },
    },
  };
}
