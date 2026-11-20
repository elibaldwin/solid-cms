import { authRoutes, editorRoutes, mediaRoute } from "@cms/host/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import config from "../cms.config";
import { auth } from "./server/auth";
import { site } from "./server/cms";
import { previewSecret } from "./server/preview";

// Uploaded files, sign-in and sign-out (which also guard /admin), and the editor's calls and uploads.
export default [mediaRoute(site), authRoutes(auth), editorRoutes({ config, site, previewSecret })] satisfies StartMiddleware[];
