import { isValidationError } from "@cms/core";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import type { Auth } from "./auth";
import type { Site } from "./site";

const redirect = (location: string, cookie?: string) => new Response(null, { status: 303, headers: { location, ...(cookie ? { "set-cookie": cookie } : {}) } });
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
    if (editor && url.pathname !== "/admin/login" && !user) return redirect("/admin/login");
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
