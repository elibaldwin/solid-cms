import { auth } from "@cms/host/auth";
import { authRoutes, cacheRules, editorRoutes, formsRoute, json, mediaRoute } from "@cms/host/routes";
import { previewSecret } from "@cms/host/secret";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import config from "../cms.config";
import { site } from "./server/cms";
import { handleForm, messages } from "./server/forms";

export default [
  // First, so it sees every response: what must never be kept says so (FRESH-3).
  cacheRules,
  mediaRoute(site),
  // A sitemap, robots.txt, and an Atom feed of the journal.
  seoRoutes(site, {
    feeds: [
      {
        path: "/blog/feed.xml",
        type: "blogPost",
        format: "atom",
        title: "Solid Goods journal",
        fields: { title: "title", date: "publishedOn" },
        select: ["slug"],
        link: (post) => `/blog/${String(post.slug)}`,
      },
    ],
  }),
  formsRoute(handleForm),
  // What the contact form has received, for whoever is signed in.
  authRoutes(auth, { routes: { "/admin/forms.json": () => json(messages) } }),
  editorRoutes({ config, site, previewSecret }),
] satisfies StartMiddleware[];
