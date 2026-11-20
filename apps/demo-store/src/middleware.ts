import { authRoutes, formsRoute, json, mediaRoute, uploadRoute } from "@cms/host/routes";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { auth } from "./server/auth";
import { checkoutRoute } from "./server/checkout";
import { site } from "./server/cms";
import { handleForm, received } from "./server/forms";

export default [
  mediaRoute(site),
  seoRoutes(site),
  checkoutRoute,
  formsRoute(handleForm),
  authRoutes(auth, { routes: { "/admin/forms.json": () => json(received) } }),
  uploadRoute(site),
] satisfies StartMiddleware[];
