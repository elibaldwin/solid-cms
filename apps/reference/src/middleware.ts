import { authRoutes, editorRoutes, formsRoute, json, mediaRoute } from "@cms/host/routes";
import { seoRoutes } from "@cms/seo/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import config from "../cms.config";
import { auth } from "./server/auth";
import { site } from "./server/cms";
import { previewSecret } from "./server/preview";
import { handleForm, messages } from "./server/forms";

export default [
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
