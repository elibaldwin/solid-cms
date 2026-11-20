import { authRoutes, formsRoute, mediaRoute, uploadRoute } from "@cms/host/routes";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { auth } from "./server/auth";
import { bookingRoute } from "./server/booking";
import { site } from "./server/cms";
import { handleForm } from "./server/forms";

export default [mediaRoute(site), seoRoutes(site), bookingRoute, formsRoute(handleForm), authRoutes(auth), uploadRoute(site)] satisfies StartMiddleware[];
