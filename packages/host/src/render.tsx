/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import { blocksCss, schemeAttribute, tokensCss, type Block, type CmsConfig } from "@cms/core";
import { addressTag, cacheControl, explainTags, NO_STORE, tagHeaders, verifyPreviewToken, type GlobalSelect, type PageResult } from "@cms/core/server";
import { adminEntries, frameHtml } from "@cms/editor/server";
import { EDITOR_ENTRY, PREVIEW_ENTRY } from "@cms/editor/vite";
import editorCss from "@cms/editor/styles.css?inline";
import { Embeds, LayoutContext, PublishedBlocks, SiteContext, WrittenValues, finishIslands, missingIslands, type AnyComponent, type IslandMap, type LayoutParts, type PageView } from "@cms/solid";
import { themeProperties } from "@cms/ui/theme";
import uiCss from "@cms/ui/styles.css?inline";
import type { StartServerRenderContext } from "@solidjs/vite-plugin";
import { renderToStream, type JSX } from "@solidjs/web";
import { NoHydration, Show, type Component } from "solid-js";
import { createHash } from "node:crypto";
import { addressMedia, openStorage, usesBlobStorage } from "@cms/core/assets";
import { addressBuiltCss, addressBuiltHtml, builtAddressFromEnv, builtUrl, clientDir } from "./built";
import { admissionSettings, busyResponse, createAdmission, healthResponse, stopSettings, unavailableResponse, type AdmissionSettings, type NotReady } from "./admit";
import Document, { type IconLink } from "./Document";

export type { IconLink };
import { previewSecret } from "./secret";
import { setRedirectLookup } from "@cms/solid/links";
import { MIGRATIONS_RECHECK_MS, REDIRECTS_TAG, type CachedPage, type Site } from "./site";

type RenderOptions = NonNullable<Parameters<typeof renderToStream>[1]>;

const FAILED_PAGE = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Couldn\'t load this page</title></head><body><p>Couldn\'t load this page. Try again in a moment.</p></body></html>';

/** Where the site's stylesheet is served, by the hash of its content: `/_cms/site.<hash>.css` (CSSFILE-1). */
export const SHEET_PREFIX = "/_cms/site.";
const INLINE_SHEET = import.meta.env.DEV;

export interface SiteRendererOptions<Globals> {
  config: CmsConfig<AnyComponent>;
  /** The map the client entry hydrates from. Checked against the config at startup. */
  islands: IslandMap;
  /** `virtual:solid-manifest`, which only the host's own build can import. */
  manifest: RenderOptions["manifest"];
  site: Site;
  /**
   * A page, its globals and dependencies, in one round trip: published, unless the preview token asks for the draft.
   * By default the site's `fetchPage` with `globals`, checking the token with the host's preview secret.
   */
  getPage?(path: string, preview: string | null, params: Record<string, string>): Promise<PageResult<Globals>>;
  /** What every page reads besides itself, for the default `getPage`: site settings, a menu. */
  globals?: Record<string, GlobalSelect>;
  /** The site's layout around a published page. One drawn with `<Region>` and `<Page>` from @cms/solid is the editor preview's layout too (PREVIEW-1). */
  App: Component<{ result: PageResult<Globals> }>;
  /** The app's page body, which `<Page>` draws around the page's blocks. */
  PageView?: PageView;
  /** Every block the layout draws: the page's own, and those of fragments it shows (a header, a footer). Their styles and islands are the page's. */
  blocks?(result: PageResult<Globals>): Block[];
  /** A last change to a page's HTML as it is sent and cached: the whole document, once it is drawn. */
  finishHtml?(html: string): string;
  /**
   * The site's own stylesheet, small enough to travel in every page. A function is asked on each request (in
   * development, so an edit shows on the next one), and its stylesheet keys the page cache, so a changed one isn't hidden
   * behind a page cached with the old.
   */
  baseCss: string | (() => string | Promise<string>);
  /** The color schemes the site supports, as the color-scheme meta tag says them. */
  schemes?: string;
  /**
   * Keeps a reader's own choice of scheme (SITE-4): a switch on the page calls `window.cmsColorScheme("light" | "dark" |
   * "system")`, which keeps it in a cookie and in localStorage, and the head applies it before the first paint as the
   * config's `editor.colorScheme.attribute`. The page, and its cache key, stay the same for every reader. The editor's
   * preview has no such script, so there the editor's own switch is the one that counts.
   */
  rememberScheme?: boolean;
  /** The site moves between pages with view transitions: a layout part scrolled out of sight then holds still (NAV-2). */
  viewTransitions?: boolean;
  /** Font files to preload. */
  preload?: readonly string[];
  /** The site's icon, or its set of icon links, on its pages and in the editor's tabs. */
  icon?: string | readonly IconLink[];
  /** What the page's head says about it: `seoMeta` from `@cms/seo` fills it from the SEO fields. By default its title. */
  meta?(result: PageResult<Globals>, request: { origin: string; query?: URLSearchParams }): PageHead;
  /**
   * Values the server reads for the editor's preview each time it serves the preview's document, which is drawn in the
   * browser: what a published page's markup carries from the server (a chart's public key, CLOAD-6). The preview reads
   * one with `previewValue(name)` from `@cms/solid/edit`. A value left undefined isn't written.
   */
  previewValues?(): Readonly<Record<string, string | undefined>>;
  /**
   * ADMIT-1: how many published pages this process draws at once, and how many more wait, for how long, before a 503.
   * CMS_DRAW_LIMIT, CMS_DRAW_QUEUE and CMS_DRAW_WAIT_MS override it; the defaults are `DEFAULT_ADMISSION`'s.
   */
  admission?: Partial<AdmissionSettings>;
}

/** A page's title, description, canonical address, robots directive, Open Graph and Twitter tags, and JSON-LD. */
export interface PageHead {
  title: string;
  description?: string | undefined;
  canonical?: string | undefined;
  robots?: string | undefined;
  openGraph?: Readonly<Record<string, string>> | undefined;
  twitter?: Readonly<Record<string, string>> | undefined;
  jsonLd?: readonly unknown[] | undefined;
}

/** The cookie and the localStorage key a reader's choice of scheme is kept under. */
export const SCHEME_KEY = "cms-scheme";

/**
 * The head's script for a reader's scheme. A draft link that asked for a scheme (VIEW-9) has the attribute already,
 * and keeps it. Written without "<" or "&", which the page's markup would escape.
 */
export const schemeScript = (attribute: string, schemes = "light dark") =>
  `(function () {
  var root = document.documentElement, attribute = ${JSON.stringify(attribute)}, key = ${JSON.stringify(SCHEME_KEY)}, both = ${JSON.stringify(schemes)};
  var known = function (choice) { return choice === "light" || choice === "dark"; };
  var meta = document.createElement("meta");
  meta.name = "color-scheme";
  var apply = function (choice) {
    if (known(choice)) root.setAttribute(attribute, choice); else root.removeAttribute(attribute);
    meta.content = known(choice) ? choice : both;
  };
  window.cmsColorScheme = function (choice) {
    try { if (known(choice)) localStorage.setItem(key, choice); else localStorage.removeItem(key); } catch (error) {}
    document.cookie = key + "=" + (known(choice) ? choice + "; Max-Age=31536000" : "; Max-Age=0") + "; Path=/; SameSite=Lax";
    apply(choice);
  };
  var stored = root.getAttribute(attribute);
  if (stored === null) {
    try { stored = localStorage.getItem(key); } catch (error) {}
    if (stored === null) { var match = /(?:^|; )cms-scheme=(light|dark)/.exec(document.cookie); stored = match ? match[1] : null; }
    apply(stored);
  } else meta.content = known(stored) ? stored : both;
  document.head.appendChild(meta);
})();`;

const defaultMeta = (result: PageResult<unknown>): PageHead => {
  const head = result.page?.head;
  if (head) return { title: head.title, description: head.description, ...(head.noindex ? { robots: "noindex" } : {}) };
  const fields = (result.page?.fields ?? {}) as { title?: string; seoTitle?: string; seoDescription?: string };
  return { title: fields.seoTitle || fields.title || "Not found", description: fields.seoDescription };
};

/** In development, or with CMS_EXPLAIN_TAGS=1, a response says what each of its tags stands for (PURGE-1). */
const EXPLAIN = process.env.NODE_ENV !== "production" || process.env.CMS_EXPLAIN_TAGS === "1";

/**
 * The server entry of a site: published pages through the site's tagged cache, draft previews, redirects from moved
 * pages, the editor's shell and its sign-in screen. Everything renders under NoHydration: no hydration keys and no
 * serialized state outside the islands.
 */
export function createRenderer<Globals>(options: SiteRendererOptions<Globals>) {
  const { config } = options;
  const getPage =
    options.getPage ??
    (async (path: string, preview: string | null, url: Record<string, string>) =>
      (await options.site.cms).fetchPage<Globals>(path, { url, stage: verifyPreviewToken(previewSecret, path, preview) ? "draft" : "published", ...(options.globals ? { globals: options.globals } : {}) }));
  // The client entry hydrates from `islands` alone, so an interactive component missing from it would silently stay static.
  const unlisted = missingIslands(config, options.islands);
  if (unlisted.length > 0) throw new Error(`Interactive components missing from the islands map: ${unlisted.join(", ")}.`);
  const schemeSwitch = schemeAttribute(config);
  if (options.rememberScheme && !schemeSwitch) throw new Error("rememberScheme needs the config's editor.colorScheme.attribute, which the page's scheme is set by.");
  // Leaving a page with a view transition, a part of the layout scrolled out of sight loses its name: from where it
  // was it would slide in, instead of holding still (NAV-2).
  const holdScript = `addEventListener("pageswap",function(e){if(!e.viewTransition)return;for(var c=document.body.children,i=0;i<c.length;i++){var r=c[i].getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight)c[i].style.viewTransitionName="none"}});`;
  const headScript = [options.rememberScheme && schemeSwitch ? schemeScript(schemeSwitch, options.schemes) : "", options.viewTransitions ? holdScript : ""].join("") || undefined;

  // The editor and its preview are a separate bundle. In development Vite serves their sources directly,
  // and their styles arrive with the script.
  // In development the dev server serves the entries the cmsEditor() plugin writes, by their ids.
  // BLOB-2: the build's files at their public address, when one is set.
  const built = import.meta.env.DEV ? undefined : builtAddressFromEnv();
  const admin = () => {
    if (import.meta.env.DEV) return { editor: `/@id/${EDITOR_ENTRY}`, preview: `/@id/${PREVIEW_ENTRY}`, editorCss: [] };
    const entries = adminEntries();
    return { editor: builtUrl(entries.editor, built), preview: builtUrl(entries.preview, built), editorCss: entries.editorCss.map((path) => builtUrl(path, built)) };
  };
  const preload = options.preload?.map((path) => builtUrl(path, built));
  const icon = typeof options.icon === "string" ? builtUrl(options.icon, built) : options.icon?.map((link) => ({ ...link, href: builtUrl(link.href, built) }));
  const branding = config.editor.theme;
  const productName = branding?.productName ?? "CMS";
  // The editor's theme, on the document before anything paints (NAV-3): the one this browser last used, and for
  // "system" the system's, with the host's accent for it. The editor then reads the user's own, as it always has.
  const themes = JSON.stringify({ light: themeProperties(branding, "light"), dark: themeProperties(branding, "dark") });
  const editorTheme = `(function(){var p;try{p=localStorage.getItem("cms-theme")}catch(e){}var s=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";var r=document.documentElement;r.setAttribute("data-cms-theme",s);var v=${themes}[s];for(var k in v)r.style.setProperty(k,v[k]);try{var g=JSON.parse(localStorage.getItem("cms-nav-folded")||"[]");if(g.length){var t=document.createElement("style");t.textContent=g.map(function(n){return '[data-cms-frame] [data-nav-group="'+CSS.escape(n)+'"] .cms-nav-group-items{display:none}'}).join("");document.head.appendChild(t)}}catch(e){}})();`;
  // ADMIT-1: readers' pages wait their turn to be drawn. A draft preview doesn't, nor does anything the editor asks (its
  // calls are the middleware's, before this).
  const admitting = admissionSettings(options.admission, process.env, import.meta.env.DEV);
  const admission = admitting ? createAdmission(admitting) : undefined;
  // ADMIT-3: ready once the site has connected, checked its database and read its redirects.
  let started: "starting" | "ready" | "failed" = "starting";
  (options.site.redirectEnds ?? options.site.cms).then(
    () => void (started = "ready"),
    () => void (started = "failed"),
  );
  const startup = (): NotReady | undefined => {
    const now = options.site.startup?.() ?? { state: started };
    return now.state === "ready" ? undefined : now.state === "behind" ? { reason: "behind", pending: now.pending } : { reason: now.state };
  };
  // SHIP-2: on SIGTERM, not ready at once; everything answered for a grace; then no new page drawn, and the process ends
  // when the pages in hand are done, or at the bound.
  let stopping: "no" | "grace" | "closing" = "no";
  let inHand = 0;
  const stop = stopSettings(process.env, import.meta.env.DEV);
  if (stop) {
    process.once("SIGTERM", () => {
      stopping = "grace";
      console.log(`Stopping: answering for ${stop.graceMs} ms, then finishing the pages in hand.`);
      setTimeout(() => {
        stopping = "closing";
        const until = Date.now() + stop.drainMs;
        const end = () => {
          if (inHand === 0 && !admission?.waiting) process.exit(0);
          if (Date.now() >= until) {
            console.warn(`Stopped with ${inHand} pages still being drawn.`);
            process.exit(1);
          }
          setTimeout(end, 25);
        };
        end();
      }, stop.graceMs);
    });
  }
  const blocksOf = options.blocks ?? ((result: PageResult<Globals>) => result.page?.blocks ?? []);
  const metaOf = options.meta ?? defaultMeta;
  // The page's own styles are what its preview has too; the rest are kept apart, in a stylesheet of their own.
  const layoutBlocks = (result: PageResult<Globals>) => {
    const own = new Set(result.page?.blocks ?? []);
    return blocksOf(result).filter((block) => !own.has(block));
  };

  /** What `<Region>` and `<Page>` draw on the site: a region's published blocks, and the page in the app's PageView. */
  const layoutParts = (result: PageResult<Globals>): LayoutParts => ({
    Region: (region) => <PublishedBlocks config={config} blocks={result.regions[region.name] ?? []} name={region.name} />,
    Page: (drawn) => {
      const PageBody = options.PageView;
      if (!PageBody) throw new Error("The layout draws <Page>: give createRenderer the app's PageView.");
      return (
        <Show when={result.page} fallback={drawn.fallback}>
          {(page) => (
            <Embeds config={config}>
              <PageBody type={page().type} fields={page().fields} queries={page().queries} blocks={page().blocks}>
                <PublishedBlocks config={config} blocks={page().blocks} />
              </PageBody>
            </Embeds>
          )}
        </Show>
      );
    },
  });

  function Page(props: { result: PageResult<Globals>; clientEntry: string; scheme?: string | null; origin: string; path?: string; query?: URLSearchParams }) {
    const meta = () => metaOf(props.result, { origin: props.origin, query: props.query });
    return (
      <Document
        title={meta().title}
        description={meta().description ?? undefined}
        canonical={meta().canonical}
        robots={meta().robots}
        openGraph={meta().openGraph}
        twitter={meta().twitter}
        jsonLd={meta().jsonLd}
        css={blocksCss(config, props.result.page?.blocks ?? [])}
        layoutCss={blocksCss(config, layoutBlocks(props.result))}
        {...siteSheet()}
        colorSchemes={options.rememberScheme && schemeSwitch ? undefined : options.schemes}
        colorSchemesFallback={options.rememberScheme && schemeSwitch ? options.schemes : undefined}
        complete
        headScript={headScript}
        preload={preload}
        icon={icon}
        rootAttributes={props.scheme ? { [schemeAttribute(config) ?? "data-theme"]: props.scheme } : undefined}
        // Which script the page gets, if any, is settled from the islands it drew (finishIslands).
        clientEntry={props.clientEntry}
      >
        <SiteContext value={{ origin: props.origin, path: props.path ?? "/" }}>
          <LayoutContext value={layoutParts(props.result)}>
            <WrittenValues value={new Set()}>
              <options.App result={props.result} />
            </WrittenValues>
          </LayoutContext>
        </SiteContext>
      </Document>
    );
  }

  /**
   * The editor and its preview are client-rendered. The editor's shell comes with its theme, its styles in the head
   * (inline in development, where the dev server would only bring them with the script) and its frame drawn, so its
   * first frame isn't blank (NAV-3). The preview's is the site's, with nothing in it until the editor loads a page.
   */
  function PreviewShell() {
    return (
      <Document title="Preview" clientEntry={admin().preview} {...siteSheet()} colorSchemes={options.schemes} preload={preload} values={options.previewValues?.()}>
        <main id="cms-root" />
      </Document>
    );
  }
  function Shell(props: { path: string }) {
    return (
      <Document
        title={productName}
        clientEntry={admin().editor}
        stylesheets={admin().editorCss}
        baseCss={import.meta.env.DEV ? uiCss + editorCss : undefined}
        rootClass="cms-document"
        headScript={editorTheme}
        icon={icon}
      >
        {/* oxlint-disable-next-line solid/no-innerhtml -- frameHtml escapes every value it writes. */}
        <div id="cms-root" class="cms-root" innerHTML={frameHtml(config, "/admin", props.path)} />
      </Document>
    );
  }

  /** The sign-in form. Plain HTML in the editor's design system, posting to the auth middleware; it needs no script. */
  function Login(props: { failed: boolean }) {
    return (
      <Document title={`Sign in · ${productName}`} css={uiCss + editorCss} rootClass="cms-document" headScript={editorTheme} icon={icon}>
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

  const targets = config.purgeTargets();
  /**
   * A response at an address. It carries, for a CDN in front of the site, the tags of what it was built from and of the
   * address itself (PURGE-1, PURGE-3), and how long it may be kept when the site says (FRESH-1); with nothing said, no
   * Cache-Control (CACHE-4).
   */
  const respond = (body: string | null, names: readonly string[], cache: "hit" | "miss" | "bypass", status: number, control: string | undefined, location?: string) =>
    new Response(body, {
      status,
      headers: {
        ...(body === null ? {} : { "content-type": "text/html; charset=utf-8" }),
        // A CDN can turn this into an early hint, so the stylesheet is on its way before the page is (CSSFILE-4).
        ...(body === null || INLINE_SHEET || !sheet.href ? {} : { link: `<${sheet.href}>; rel=preload; as=style` }),
        ...(location ? { location } : {}),
        "x-cms-cache": cache,
        ...tagHeaders(names, targets),
        ...(EXPLAIN ? { "x-cms-tags": explainTags(names) } : {}),
        ...(control ? { "cache-control": control } : {}),
      },
    });
  const siteControl = () => cacheControl(config.cache.site, undefined);
  /** A page that couldn't be drawn: logged with its address, and answered with a 500 that nothing keeps and no tags (FAIL-1). */
  const failed = (path: string, error: unknown) => {
    console.error(`Couldn't draw the page at ${path}:`, error);
    return new Response(FAILED_PAGE, { status: 500, headers: { "content-type": "text/html; charset=utf-8", "cache-control": NO_STORE, "x-cms-cache": "bypass" } });
  };

  // The site's stylesheet (CSSFILE-1): what is the same on every page, the app's `baseCss` and the tokens, as one file
  // at an address that carries a hash of it. Asked again for each request when the app gives a function.
  let sheet = sheetOf(typeof options.baseCss === "string" ? options.baseCss : "");
  function sheetOf(base: string): { text: string; href: string } {
    const text = addressBuiltCss(base + tokensCss(config), built);
    return { text, href: text ? `${SHEET_PREFIX}${createHash("sha256").update(text).digest("hex").slice(0, 16)}.css` : "" };
  }
  // BLOB-2: with a static address and a Blob store, the server puts its stylesheet there itself, as it is made here
  // and not by the build; pages link it there once it is. A sheet it couldn't put stays the server's.
  const sheetsStored = new Map<string, Promise<boolean>>();
  const storeSheet = (made: { text: string; href: string }): Promise<boolean> => {
    if (!built || !made.href || !usesBlobStorage()) return Promise.resolve(false);
    let stored = sheetsStored.get(made.href);
    if (!stored) {
      const key = made.href.slice(1);
      stored = (async () => {
        const store = await openStorage("build", { dir: clientDir(), baseUrl: "" });
        if (!(await store.has(key))) await store.put(key, new TextEncoder().encode(made.text), { contentType: "text/css; charset=utf-8", cacheControl: "public, max-age=31536000, immutable" });
        return true;
      })().catch((error: unknown) => {
        console.error(`Couldn't put the stylesheet in the store; the server serves it:`, error);
        return false;
      });
      sheetsStored.set(made.href, stored);
    }
    return stored;
  };
  let sheetAt = "";
  // In development it stays in the page, so an edit shows without a build.
  const siteSheet = () => (INLINE_SHEET || !sheet.href ? { baseCss: sheet.text } : { stylesheets: [sheetAt || sheet.href] });
  return async function render(request: Request, context: StartServerRenderContext): Promise<Response | string | JSX.Element> {
    const notReady = stopping === "no" ? startup() : ({ reason: "stopping" } as const);
    const health = healthResponse(new URL(request.url).pathname, { notReady, admission });
    if (health) return health;
    // A site whose database is behind the build, or that failed to start, draws nothing (SHIP-4).
    if (notReady?.reason === "behind" || notReady?.reason === "failed") return unavailableResponse(MIGRATIONS_RECHECK_MS / 1000, false);
    if (typeof options.baseCss === "function") {
      const base = await options.baseCss();
      if (sheet.text !== base + tokensCss(config)) sheet = sheetOf(base);
    }
    if (built) sheetAt = (await storeSheet(sheet)) ? built.base + sheet.href : sheet.href;
    // Links to a redirected path are drawn to its end (REDIR-7), from the site's map of the redirects.
    const ends = await options.site.redirectEnds;
    if (ends) setRedirectLookup(ends.lookup);
    const url = new URL(request.url);
    const path = url.pathname;
    // Kept for good at its own name; another name, from a page drawn before the stylesheet changed, gets this one, to be
    // checked again each time: never a 404, and never an unstyled page (CSSFILE-2).
    if (path.startsWith(SHEET_PREFIX) && path.endsWith(".css") && sheet.href) {
      return new Response(sheet.text, { headers: { "content-type": "text/css; charset=utf-8", "cache-control": path === sheet.href ? "public, max-age=31536000, immutable" : "no-cache" } });
    }
    const renderOptions = { manifest: options.manifest, nonce: context.nonce ?? undefined };
    if (path === "/admin/opening") {
      // The tab "View draft" opens, until the draft's link is made: the editor's background in its theme.
      return renderToStream(
        () => (
          <NoHydration>
            <Document title={`Opening the draft · ${productName}`} css={uiCss + editorCss} rootClass="cms-document" headScript={editorTheme} icon={icon}>
              <main class="cms-ui cms-signin">
                <p class="cms-muted">Opening the draft…</p>
              </main>
            </Document>
          </NoHydration>
        ),
        renderOptions,
      );
    }
    if (path === "/admin/login") {
      return renderToStream(() => <NoHydration><Login failed={url.searchParams.has("failed")} /></NoHydration>, renderOptions);
    }
    if (path === "/admin" || path.startsWith("/admin/")) {
      return renderToStream(() => <NoHydration>{path === "/admin/preview" ? <PreviewShell /> : <Shell path={path} />}</NoHydration>, renderOptions);
    }
    // A page's path never ends in a slash (core refuses one), but pasted and imported links often do: they reach the
    // page, with their query. One slash leads the address, so it can't name another site. A redirect there is answered
    // with its end at once, not with a second hop (REDIR-4).
    if (path.length > 1 && path.endsWith("/")) {
      const bare = `/${path.replace(/^\/+|\/+$/g, "")}`;
      const onward = url.searchParams.has("preview") ? null : await (await options.site.cms).redirects.resolve(bare, url.search);
      return respond(null, [addressTag(bare)], "bypass", 301, siteControl(), onward ?? `${bare}${url.search}`);
    }

    // Draft previews are never cached. Published pages are, until something they were built from is published again.
    const preview = url.searchParams.get("preview");
    // A page with a list on it is a different page for each page of the list, so the cache key holds what its queries read.
    const params = options.site.queryParams(url);
    const keyed = Object.keys(params).length > 0 ? `${path}?${new URLSearchParams(params)}` : path;
    // A stylesheet asked for each time keys the cache too: a page cached with the old one isn't served with it.
    const key = typeof options.baseCss === "function" ? `${sheet.href}:${keyed}` : keyed;
    const found = preview ? undefined : options.site.pageCache.get(key);
    // A redirect kept without a query isn't the answer to one with a query, whose query it carries on.
    const cached = found?.status === 301 && url.search !== "" ? undefined : found;
    if (cached) {
      const left = cached.until === undefined ? undefined : Math.max(0, Math.ceil((cached.until - Date.now()) / 1000));
      return respond(cached.status === 301 ? null : cached.html, cached.deps, "hit", cached.status ?? 200, cacheControl(config.cache.site, cached.type ? config.cache.byType.get(cached.type) : undefined, left), cached.location);
    }

    // A redirect stored at the address needs no drawing, so it isn't held behind pages that do (ADMIT-2).
    if (!preview && ends?.lookup(path)) {
      const moved = await (await options.site.cms).redirects.resolve(path, url.search);
      if (moved) {
        const own = [addressTag(path)];
        if (url.search === "") options.site.pageCache.set(key, { html: "", deps: own, status: 301, location: moved }, [...own, REDIRECTS_TAG]);
        return respond(null, own, url.search === "" ? "miss" : "bypass", 301, siteControl(), moved);
      }
    }

    // A page drawn while the redirects changed may have links to their old ends: it is served, not cached.
    const drawnWith = ends?.version;
    const draw = async (): Promise<Response> => {
      const keep = (page: CachedPage, seconds?: number) => {
        if (ends?.version === drawnWith) options.site.pageCache.set(key, page, ends ? [...page.deps, REDIRECTS_TAG] : page.deps, seconds);
      };
      // A page that fails to draw, or to be read, is never kept nor answered as found (FAIL-1): Solid's stream gives back
      // what it had drawn, which may be nothing, so a failure is noted as it is reported.
      let failure: unknown;
      const onError = (error: unknown, report?: { handling?: string }) => {
        if (report?.handling === "failed" && failure === undefined) failure = error ?? new Error("The page failed to draw");
      };
      try {
        // BLOB-2: its files at the media's public address, when one is set.
        const result = addressMedia(await getPage(path, preview, params));
        // Every answer at an address carries the address's own tag: the page, a redirect, or "not found" (PURGE-3).
        const names = [...result.deps, addressTag(path)];
        if (!result.page && !preview) {
          // Nothing is published here. A redirect registered here, or left by a page that moved, sends the visitor on.
          const moved = await (await options.site.cms).redirects.resolve(path, url.search);
          if (moved) {
            const own = [addressTag(path)];
            // Where it leads keeps the request's query, so only one without a query is kept.
            if (url.search === "") keep({ html: "", deps: own, status: 301, location: moved });
            return respond(null, own, url.search === "" ? "miss" : "bypass", 301, siteControl(), moved);
          }
        }
        // A draft link from the editor can ask for the scheme the editor was previewing in (VIEW-9).
        const asked = url.searchParams.get("scheme");
        const scheme = preview && (asked === "light" || asked === "dark") ? asked : null;
        // A page sent as a string gets no doctype from the stream, and without one the browser lays it out in quirks mode,
        // which the editor's preview (a streamed shell) is not in.
        const drawn = `<!DOCTYPE html>${finishIslands(
          await renderToStream(() => <NoHydration><Page result={result} clientEntry={context.clientEntry} scheme={scheme} origin={url.origin} path={url.pathname} query={url.searchParams} /></NoHydration>, { ...renderOptions, onError }),
        )}`;
        if (failure === undefined && !/<html[\s>]/.test(drawn)) failure = new Error("The page drew nothing");
        if (failure !== undefined) throw failure;
        const html = addressBuiltHtml(options.finishHtml ? options.finishHtml(drawn) : drawn, built);
        if (preview) return respond(html, names, "bypass", result.page ? 200 : 404, NO_STORE);
        if (!result.page) {
          // "Not found" is kept like a page, until a page is published here or a redirect added (PURGE-3).
          keep({ html, deps: names, status: 404 }, result.tolerance);
          return respond(html, names, "miss", 404, cacheControl(config.cache.site, undefined, result.tolerance));
        }
        const type = result.page.type;
        const until = result.tolerance === undefined ? {} : { until: Date.now() + result.tolerance * 1000 };
        keep({ html, deps: names, type, ...until }, result.tolerance);
        return respond(html, names, "miss", 200, cacheControl(config.cache.site, config.cache.byType.get(type), result.tolerance));
      } catch (error) {
        return failed(url.pathname, error);
      }
    };
    const closing = () => unavailableResponse(admission ? admission.settings.waitMs / 1000 : 1);
    const counted = async () => {
      if (stopping === "closing") return closing();
      inHand++;
      try {
        return await draw();
      } finally {
        inHand--;
      }
    };
    // A draft preview the editor asked for is drawn at once; any other ?preview= waits its turn like a reader's page.
    if (!admission || (preview && verifyPreviewToken(previewSecret, path, preview))) return counted();
    if (stopping === "closing") return closing();
    if (!(await admission.enter(request.signal))) return busyResponse(admission.settings);
    try {
      return await counted();
    } finally {
      admission.leave();
    }
  };
}
