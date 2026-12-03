// The middleware of an app without its own: uploaded files, sign-in (which guards /admin), and the editor's routes.
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { auth } from "../auth";
import { authRoutes, cacheRules, editorRoutes, mediaRoute } from "../routes";
import { previewSecret } from "../secret";
import { config, site } from "./index";

export default [cacheRules, mediaRoute(site), authRoutes(auth), editorRoutes({ config, site, previewSecret })] satisfies StartMiddleware[];
