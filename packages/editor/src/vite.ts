import type { Plugin } from "vite";

export const ADMIN_ENVIRONMENT = "admin";
export const ADMIN_MANIFEST = ".vite/admin-manifest.json";

/**
 * Builds the editor and its preview as their own bundle, separate from the site's client bundle.
 * Sharing one bundle would pull editor-only code into chunks that published pages load.
 * The files land in `<client outDir>/_admin`, described by `.vite/admin-manifest.json`.
 */
export function cmsEditor(options: { editor: string; preview: string; outDir?: string }): Plugin {
  return {
    name: "cms-editor",
    config() {
      return {
        environments: {
          [ADMIN_ENVIRONMENT]: {
            consumer: "client",
            build: {
              outDir: options.outDir ?? "dist/client",
              emptyOutDir: false,
              assetsDir: "_admin",
              manifest: ADMIN_MANIFEST,
              rolldownOptions: { input: { editor: options.editor, preview: options.preview } },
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
