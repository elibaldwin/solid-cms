import { authRoutes, editorRoutes, formsRoute, mediaRoute } from "@cms/host/routes";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import config from "../cms.config";
import { auth } from "./server/auth";
import { bookingRoute } from "./server/booking";
import { site } from "./server/cms";
import { previewSecret } from "./server/preview";
import { handleForm } from "./server/forms";

export default [mediaRoute(site), seoRoutes(site), bookingRoute, formsRoute(handleForm), authRoutes(auth), editorRoutes({ config, site, previewSecret })] satisfies StartMiddleware[];
