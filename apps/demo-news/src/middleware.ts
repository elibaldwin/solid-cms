import { authRoutes, formsRoute, json, mediaRoute, uploadRoute } from "@cms/host/routes";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { auth } from "./server/auth";
import { site } from "./server/cms";
import { handleForm, received } from "./server/forms";

export default [
  mediaRoute(site),
  // A sitemap, robots.txt, and an RSS feed of the newest stories.
  seoRoutes(site, {
    feeds: [{ path: "/feed.xml", type: "article", title: "The Harbor Ledger", description: "News from Wrenmouth and the Ossory Sound.", fields: { title: "title", date: "publishedAt", summary: "dek" } }],
  }),
  formsRoute(handleForm),
  // What the newsletter and tip forms have received, for whoever is signed in.
  authRoutes(auth, { routes: { "/admin/forms.json": () => json(received) } }),
  uploadRoute(site),
] satisfies StartMiddleware[];
