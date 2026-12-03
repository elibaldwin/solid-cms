import { auth } from "@cms/host/auth";
import { authRoutes, cacheRules, editorRoutes, formsRoute, json, mediaRoute } from "@cms/host/routes";
import { previewSecret } from "@cms/host/secret";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import config from "../cms.config";
import { site } from "./server/cms";
import { handleForm, received } from "./server/forms";

export default [
  // First, so it sees every response: what must never be kept says so (FRESH-3).
  cacheRules,
  mediaRoute(site),
  // A sitemap, robots.txt, and an RSS feed of the newest stories.
  seoRoutes(site, {
    feeds: [{ path: "/feed.xml", type: "article", title: "The Harbor Ledger", description: "News from Wrenmouth and the Ossory Sound.", fields: { title: "title", date: "publishedAt", summary: "dek" } }],
  }),
  formsRoute(handleForm),
  // What the newsletter and tip forms have received, for whoever is signed in.
  authRoutes(auth, { routes: { "/admin/forms.json": () => json(received) } }),
  editorRoutes({ config, site, previewSecret }),
] satisfies StartMiddleware[];
