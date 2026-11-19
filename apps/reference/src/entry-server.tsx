/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import { pageCss } from "@cms/core";
import { cacheTagHeaders, type PageResult } from "@cms/core/server";
import { adminEntries } from "@cms/editor/server";
import { hasInteractiveBlocks, withoutUnusedPreloads } from "@cms/solid";
import type { StartServerRenderContext } from "@solidjs/vite-plugin";
import { renderToStream } from "@solidjs/web";
import { NoHydration } from "solid-js";
import manifest from "virtual:solid-manifest";
import config from "../cms.config";
import App from "./App";
import Document from "./Document";
import { pageCache } from "./server/page-cache";
import { getPage, type SiteGlobals } from "./server/pages";

function Page(props: { result: PageResult<SiteGlobals>; clientEntry: string }) {
  const blocks = () => props.result.page?.blocks ?? [];
  // The SEO plugin's fields, when the editor filled them in.
  const fields = () => (props.result.page?.fields ?? {}) as { title?: string; seoTitle?: string; seoDescription?: string };
  const title = () => fields().seoTitle || fields().title || "Not found";
  return (
    <Document
      title={title()}
      description={fields().seoDescription}
      css={pageCss(config, blocks())}
      clientEntry={hasInteractiveBlocks(config, blocks()) ? props.clientEntry : undefined}
    >
      <App result={props.result} />
    </Document>
  );
}

// The editor and its preview are a separate bundle. In development Vite serves their sources directly.
const admin = () => (import.meta.env.DEV ? { editor: "/src/admin/editor.tsx", preview: "/src/admin/preview.tsx" } : adminEntries());

/** The editor and its preview are client-rendered: the server sends only a shell for their script to fill. */
function Shell(props: { preview: boolean }) {
  return (
    <Document title="Editor" clientEntry={props.preview ? admin().preview : admin().editor}>
      {props.preview ? <main id="cms-root" /> : <div id="cms-root" />}
    </Document>
  );
}

/** The sign-in form. Plain HTML that posts to the auth middleware; it needs no script. */
function Login(props: { failed: boolean }) {
  return (
    <Document title="Sign in">
      <main>
        <h1>Sign in</h1>
        <form method="post" action="/admin/login">
          <p>
            <label>
              Username <input name="username" autocomplete="username" required />
            </label>
          </p>
          <p>
            <label>
              Password <input name="password" type="password" autocomplete="current-password" required />
            </label>
          </p>
          <button type="submit">Sign in</button>
        </form>
        {props.failed ? <p role="alert">Wrong username or password.</p> : null}
      </main>
    </Document>
  );
}

/**
 * A page response. It carries the page's dependency set as cache tags, for a CDN in front of the site.
 * It sets no Cache-Control: how long anything may be cached is this host's choice to add.
 */
const respond = (html: string, deps: string[], cache: "hit" | "miss" | "bypass", status = 200) =>
  new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "x-cms-cache": cache, ...cacheTagHeaders(deps) } });

export async function render(request: Request, context: StartServerRenderContext) {
  const url = new URL(request.url);
  const path = url.pathname;
  const options = { manifest, nonce: context.nonce ?? undefined };
  // Everything renders under NoHydration: no hydration keys and no serialized state outside the islands.
  if (path === "/admin/login") {
    return renderToStream(() => <NoHydration><Login failed={url.searchParams.has("failed")} /></NoHydration>, options);
  }
  if (path === "/admin" || path.startsWith("/admin/")) {
    return renderToStream(() => <NoHydration><Shell preview={path === "/admin/preview"} /></NoHydration>, options);
  }

  // Draft previews are never cached. Published pages are, until something they were built from is published again.
  const preview = url.searchParams.get("preview");
  const cached = preview ? undefined : pageCache.get(path);
  if (cached) return respond(cached.html, cached.deps, "hit");

  const result = await getPage(path, preview);
  const html = withoutUnusedPreloads(
    await renderToStream(() => <NoHydration><Page result={result} clientEntry={context.clientEntry} /></NoHydration>, options),
  );
  if (!result.page) return respond(html, result.deps, "bypass", 404);
  if (!preview) pageCache.set(path, { html, deps: result.deps }, result.deps);
  return respond(html, result.deps, preview ? "bypass" : "miss");
}
