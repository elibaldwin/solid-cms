import { auth } from "@cms/host/auth";
import { authRoutes, cacheRules, editorRoutes, formsRoute, mediaRoute } from "@cms/host/routes";
import { previewSecret } from "@cms/host/secret";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import config from "../cms.config";
import { bookingRoute } from "./server/booking";
import { site } from "./server/cms";
import { handleForm } from "./server/forms";

export default [cacheRules, mediaRoute(site), seoRoutes(site), bookingRoute, formsRoute(handleForm), authRoutes(auth), editorRoutes({ config, site, previewSecret })] satisfies StartMiddleware[];
