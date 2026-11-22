import { config, site } from "@cms/host/app";
import { auth } from "@cms/host/auth";
import { keptJsonResponse } from "@cms/host/remote";
import { authRoutes, editorRoutes, mediaRoute } from "@cms/host/routes";
import { previewSecret } from "@cms/host/secret";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { fontResponse } from "./design/fonts";
import { tokensPage } from "./design/tokens-page";
import { CHART_DATA } from "./server/cms";

// The licensed fonts, from .data/fonts on this machine (BASE-4): the site's own assets.
const fontsRoute: StartMiddleware = async (event, next) => (await fontResponse(new URL(event.request.url).pathname)) ?? next();

// A remote chart's kept data (CHART-8): an asset of this origin, read from .data/flourish and never from another host.
const chartDataRoute: StartMiddleware = async (event, next) => (await keptJsonResponse(CHART_DATA.dir, CHART_DATA.servedAt, new URL(event.request.url).pathname)) ?? next();

export default [
  mediaRoute(site),
  fontsRoute,
  chartDataRoute,
  // The design tokens, for whoever is signed in (TOK-5).
  authRoutes(auth, { routes: { "/admin/tokens": () => tokensPage(config) } }),
  editorRoutes({ config, site, previewSecret }),
] satisfies StartMiddleware[];
