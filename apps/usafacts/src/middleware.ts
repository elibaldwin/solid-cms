import { config, site } from "@cms/host/app";
import { auth } from "@cms/host/auth";
import { authRoutes, editorRoutes, mediaRoute } from "@cms/host/routes";
import { previewSecret } from "@cms/host/secret";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { fontResponse } from "./design/fonts";
import { tokensPage } from "./design/tokens-page";

// The licensed fonts, from .data/fonts on this machine (BASE-4): the site's own assets.
const fontsRoute: StartMiddleware = async (event, next) => (await fontResponse(new URL(event.request.url).pathname)) ?? next();

export default [
  mediaRoute(site),
  fontsRoute,
  // The design tokens, for whoever is signed in (TOK-5).
  authRoutes(auth, { routes: { "/admin/tokens": () => tokensPage(config) } }),
  editorRoutes({ config, site, previewSecret }),
] satisfies StartMiddleware[];
