import { authRoutes, formsRoute, json, mediaRoute, uploadRoute } from "@cms/host/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { auth } from "./server/auth";
import { site } from "./server/cms";
import { handleForm, messages } from "./server/forms";

export default [
  mediaRoute(site),
  formsRoute(handleForm),
  // What the contact form has received, for whoever is signed in.
  authRoutes(auth, { routes: { "/admin/forms.json": () => json(messages) } }),
  uploadRoute(site),
] satisfies StartMiddleware[];
