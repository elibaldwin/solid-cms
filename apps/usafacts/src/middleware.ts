import { authRoutes, mediaRoute, uploadRoute } from "@cms/host/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { auth } from "./server/auth";
import { site } from "./server/cms";

// Uploaded files, sign-in and sign-out (which also guard /admin), and the editor's uploads.
export default [mediaRoute(site), authRoutes(auth), uploadRoute(site)] satisfies StartMiddleware[];
