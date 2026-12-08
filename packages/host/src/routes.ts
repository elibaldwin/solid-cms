import { isValidationError, type CmsUser } from "@cms/core";
import { addressMedia } from "@cms/core/assets";
import { EDITOR_HEADER, isEditorCall } from "@cms/editor/calls";
import { NO_STORE } from "@cms/core/server";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import type { Auth } from "./auth";
import { createEditorApi, type EditorApiOptions } from "./editor-api";
import type { Site } from "./site";

const redirect = (location: string, cookie?: string) => new Response(null, { status: 303, headers: { location, ...(cookie ? { "set-cookie": cookie } : {}) } });
/**
 * FRESH-3: what must never be kept says so, whatever the site's lifetimes: the editor and its calls (everything under
 * /admin), a draft preview, a response that sets a cookie, and a failure. First in an app's middleware, so it sees
 * every response.
 */
export const cacheRules: StartMiddleware = async (event, next) => {
  const response = await next();
  const url = new URL(event.request.url);
  const never = url.pathname === "/admin" || url.pathname.startsWith("/admin/") || url.searchParams.has("preview") || response.status >= 500 || response.headers.has("set-cookie");
  if (!never) return response;
  try {
    response.headers.set("cache-control", NO_STORE);
    return response;
  } catch {
    // A response whose headers can't change (a redirect made by Response.redirect) is copied.
    const copy = new Response(response.body, response);
    copy.headers.set("cache-control", NO_STORE);
    return copy;
  }
};

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Uploaded files and their resized copies, to anyone: they are part of the published site. */
export const mediaRoute =
  (site: Site): StartMiddleware =>
  async (event, next) => {
    if (!new URL(event.request.url).pathname.startsWith("/media/")) return next();
    return (await (await site.assets).serve(event.request)) ?? next();
  };

/** Posts from Form blocks, to whichever handler the form names (see `createFormHandler` in @cms/blocks). */
export const formsRoute =
  (handle: (request: Request) => Promise<Response | null | undefined>): StartMiddleware =>
  async (event, next) =>
    (await handle(event.request)) ?? next();

/**
 * Reads the session once per request, handles signing in and out, and keeps the editor behind a sign-in.
 * `routes` are the host's own, under /admin, for whoever is signed in.
 */
export const authRoutes =
  (auth: Auth, options: { routes?: Readonly<Record<string, () => Response | Promise<Response>>> } = {}): StartMiddleware =>
  async (event, next) => {
    const url = new URL(event.request.url);
    const user = auth.readSession(event.request.headers.get("cookie"));
    event.locals.user = user;
    if (url.pathname === "/admin/login" && event.request.method === "POST") {
      const form = await event.request.formData();
      const cookie = auth.signIn(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
      return cookie ? redirect("/admin", cookie) : redirect("/admin/login?failed=1");
    }
    if (url.pathname === "/admin/logout") return redirect("/admin/login", auth.signOut());
    const editor = url.pathname === "/admin" || url.pathname.startsWith("/admin/");
    // A call from the editor gets an answer it can read; a person gets the sign-in page.
    if (editor && url.pathname !== "/admin/login" && !user) return url.pathname.startsWith("/admin/api/") ? json({ error: "Sign in to use the editor." }, 401) : redirect("/admin/login");
    const route = options.routes?.[url.pathname];
    return route ? route() : next();
  };

/**
 * The editor's uploads. A file can't travel through a server function, so this is a route of its own.
 * It goes after `authRoutes`, so there is a user, and it wants a header that only the site's own pages can send.
 */
export const uploadRoute =
  (site: Site): StartMiddleware =>
  async (event, next) => {
    const url = new URL(event.request.url);
    if (url.pathname !== "/admin/assets/upload" || event.request.method !== "POST") return next();
    const refused = (message: string, status = 200) => json({ ok: false, issues: [{ path: "", message }] }, status);
    if (event.request.headers.get("x-cms-upload") !== "1") return refused("Not an upload from the editor.", 400);
    const form = await event.request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return refused("No file was sent.", 400);
    try {
      const folder = String(form.get("folder") ?? "");
      const id = await (await site.assets).upload({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) }, { user: event.locals.user ?? null, ...(folder ? { folder } : {}) });
      return json({ ok: true, id });
    } catch (error) {
      // Told apart by name: a dev server can hold two copies of the modules that define these.
      if (isValidationError(error)) return json({ ok: false, issues: error.issues });
      if (error instanceof Error && (error.name === "UploadError" || error.name === "AccessDeniedError")) return refused(error.message);
      throw error;
    }
  };

/**
 * The editor's server (ACCESS-2): every call it makes, at `POST /admin/api/<call>` with `{ args }`, and its uploads.
 * It goes after `authRoutes`. A call without a session, without the editor's header, or of no known name is refused
 * here; the editor API then acts as the signed-in user, so the config's access rules apply to all it does.
 */
export const editorRoutes = (options: Omit<EditorApiOptions, "currentUser" | "site"> & { site: Site }): StartMiddleware => {
  const upload = uploadRoute(options.site);
  return async (event, next) => {
    const url = new URL(event.request.url);
    if (!url.pathname.startsWith("/admin/api/")) return upload(event, next);
    const call = url.pathname.slice("/admin/api/".length);
    if (event.request.method !== "POST") return json({ error: "The editor's calls are posts." }, 405);
    if (event.request.headers.get(EDITOR_HEADER) !== "1") return json({ error: "Not a call from the editor." }, 400);
    const user = event.locals.user as CmsUser | null | undefined;
    if (!user) return json({ error: "Sign in to use the editor." }, 401);
    if (!isEditorCall(call)) return json({ error: `The editor has no call "${call}".` }, 404);
    const body = (await event.request.json().catch(() => ({}))) as { args?: unknown };
    // JSON has no undefined: a missing argument arrives as null, and goes on as undefined.
    const args = Array.isArray(body.args) ? body.args.map((arg: unknown) => (arg === null ? undefined : arg)) : [];
    const api = createEditorApi({ ...options, currentUser: () => user });
    try {
      const value = await (api[call] as (...given: unknown[]) => Promise<unknown>)(...args);
      // BLOB-2: the editor links the files it shows at the media's public address too.
      return json({ value: addressMedia(value) });
    } catch (error) {
      // A region's fragment is part of the layout, and stays (LAYOUT-1). Told apart by name, as the other refusals are.
      if (error instanceof Error && error.name === "RegionFragmentError") return json({ error: error.message }, 409);
      return json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  };
};
