import { auth } from "@cms/host/auth";
import { authRoutes, cacheRules, editorRoutes, formsRoute, json, mediaRoute } from "@cms/host/routes";
import { previewSecret } from "@cms/host/secret";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import config from "../cms.config";
import { checkoutRoute } from "./server/checkout";
import { site } from "./server/cms";
import { handleForm, received } from "./server/forms";

export default [
  // First, so it sees every response: what must never be kept says so (FRESH-3).
  cacheRules,
  mediaRoute(site),
  seoRoutes(site),
  checkoutRoute,
  formsRoute(handleForm),
  authRoutes(auth, { routes: { "/admin/forms.json": () => json(received) } }),
  editorRoutes({ config, site, previewSecret }),
] satisfies StartMiddleware[];
