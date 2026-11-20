import { authRoutes, formsRoute, json, mediaRoute, uploadRoute } from "@cms/host/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { auth } from "./server/auth";
import { site } from "./server/cms";
import { handleForm, received } from "./server/forms";
import { feeds } from "./server/feeds";

export default [
  mediaRoute(site),
  feeds,
  formsRoute(handleForm),
  // What the newsletter and tip forms have received, for whoever is signed in.
  authRoutes(auth, { routes: { "/admin/forms.json": () => json(received) } }),
  uploadRoute(site),
] satisfies StartMiddleware[];
