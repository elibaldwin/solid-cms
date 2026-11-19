/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { pageCss, schemeAttribute } from "@cms/core";
import { cacheTagHeaders, type PageResult } from "@cms/core/server";
import { adminEntries } from "@cms/editor/server";
import editorCss from "@cms/editor/styles.css?inline";
import { themeProperties } from "@cms/ui/theme";
import uiCss from "@cms/ui/styles.css?inline";
import { hasInteractiveBlocks, missingIslands, withoutUnusedPreloads } from "@cms/solid";
import type { StartServerRenderContext } from "@solidjs/vite-plugin";
import { renderToStream } from "@solidjs/web";
import { NoHydration } from "solid-js";
import manifest from "virtual:solid-manifest";
import config from "../cms.config";
import { islands } from "./islands";
import App, { footerBlocks } from "./App";
import Document from "./Document";
import { cms } from "./server/cms";
import { pageCache, queryParams } from "./server/page-cache";
import { getPage, type SiteGlobals } from "./server/pages";

/** The site has a light and a dark value for its color tokens, and follows the visitor's system setting. */
const SCHEMES = "light dark";

function Page(props: { result: PageResult<SiteGlobals>; clientEntry: string; scheme?: string | null }) {
  // Everything that is drawn from blocks: the page's own, and the footer fragment's.
  const blocks = () => [...(props.result.page?.blocks ?? []), ...footerBlocks(props.result)];
  // The SEO plugin's fields, when the editor filled them in.
  const fields = () => (props.result.page?.fields ?? {}) as { title?: string; seoTitle?: string; seoDescription?: string };
  const title = () => fields().seoTitle || fields().title || "Not found";
  return (
    <Document
      title={title()}
      description={fields().seoDescription}
      css={pageCss(config, blocks())}
      baseCss={blocksCss}
      colorSchemes={SCHEMES}
      rootAttributes={props.scheme ? { [schemeAttribute(config) ?? "data-theme"]: props.scheme } : undefined}
      clientEntry={hasInteractiveBlocks(config, blocks()) ? props.clientEntry : undefined}
    >
      <App result={props.result} />
    </Document>
  );
}

// The editor and its preview are a separate bundle. In development Vite serves their sources directly,
// and their styles arrive with the script.
const admin = () => (import.meta.env.DEV ? { editor: "/src/admin/editor.tsx", preview: "/src/admin/preview.tsx", editorCss: [] } : adminEntries());
// The client entry hydrates from `islands` alone, so an interactive component missing from it would silently stay static.
const unlisted = missingIslands(config, islands);
if (unlisted.length > 0) throw new Error(`Interactive components missing from src/islands.ts: ${unlisted.join(", ")}.`);

const branding = config.editor.theme;
const productName = branding?.productName ?? "CMS";

/** The editor and its preview are client-rendered: the server sends only a shell for their script to fill. */
function Shell(props: { preview: boolean }) {
  return (
    <Document
      title={props.preview ? "Preview" : productName}
      clientEntry={props.preview ? admin().preview : admin().editor}
      stylesheets={props.preview ? [] : admin().editorCss}
      // The preview is the site: it gets the site's stylesheet, and none of the editor's.
      baseCss={props.preview ? blocksCss : undefined}
      colorSchemes={props.preview ? SCHEMES : undefined}
    >
      {props.preview ? <main id="cms-root" /> : <div id="cms-root" />}
    </Document>
  );
}

/** The sign-in form. Plain HTML in the editor's design system, posting to the auth middleware; it needs no script. */
function Login(props: { failed: boolean }) {
  return (
    <Document title={`Sign in · ${productName}`} css={uiCss + editorCss} rootClass="cms-document" rootStyle={themeProperties(branding, "light")}>
      <main class="cms-ui cms-signin">
        <div class="cms-signin-card">
          <span class="cms-brand">
            {branding?.logo ? <img class="cms-brand-logo" src={branding.logo} alt="" /> : null}
            <span class="cms-brand-name">{productName}</span>
          </span>
          <div>
            <h1 class="cms-h1">Sign in</h1>
            <p class="cms-muted">Use your editor account to continue.</p>
          </div>
          {props.failed ? (
            <div class="cms-callout" data-tone="danger" role="alert">
              <div class="cms-callout-body">Wrong username or password.</div>
            </div>
          ) : null}
          <form method="post" action="/admin/login">
            <div class="cms-field">
              <label class="cms-field-label" for="cms-username">
                Username
              </label>
              <span class="cms-input">
                <input class="cms-input-el" id="cms-username" name="username" autocomplete="username" required />
              </span>
            </div>
            <div class="cms-field">
              <label class="cms-field-label" for="cms-password">
                Password
              </label>
              <span class="cms-input">
                <input class="cms-input-el" id="cms-password" name="password" type="password" autocomplete="current-password" required />
              </span>
            </div>
            <button type="submit" class="cms-button" data-variant="primary">
              Sign in
            </button>
          </form>
        </div>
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
  // A page with a list on it is a different page for each page of the list, so the cache key holds what its queries read.
  const params = queryParams(url);
  const key = Object.keys(params).length > 0 ? `${path}?${new URLSearchParams(params)}` : path;
  const cached = preview ? undefined : pageCache.get(key);
  if (cached) return respond(cached.html, cached.deps, "hit");

  const result = await getPage(path, preview, params);
  // A draft link from the editor can ask for the scheme the editor was previewing in (VIEW-9).
  const asked = url.searchParams.get("scheme");
  const scheme = preview && (asked === "light" || asked === "dark") ? asked : null;
  const html = withoutUnusedPreloads(
    await renderToStream(() => <NoHydration><Page result={result} clientEntry={context.clientEntry} scheme={scheme} /></NoHydration>, options),
  );
  if (!result.page) {
    // Nothing is published here. If a page used to be, send the visitor to where it is now.
    const moved = preview ? null : await (await cms).redirects.resolve(path);
    if (moved) return new Response(null, { status: 301, headers: { location: `${moved}${url.search}` } });
    return respond(html, result.deps, "bypass", 404);
  }
  if (!preview) pageCache.set(key, { html, deps: result.deps }, result.deps);
  return respond(html, result.deps, preview ? "bypass" : "miss");
}
