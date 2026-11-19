import type { StartMiddleware } from "@solidjs/vite-plugin";
import { isValidationError } from "@cms/core";
import { readSession, signIn, signOut } from "./server/auth";
import { assets } from "./server/cms";
import { handleForm, messages } from "./server/forms";

const redirect = (location: string, cookie?: string) =>
  new Response(null, { status: 303, headers: { location, ...(cookie ? { "set-cookie": cookie } : {}) } });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Uploaded files and their resized copies, to anyone: they are part of the published site. */
const media: StartMiddleware = async (event, next) => {
  if (!new URL(event.request.url).pathname.startsWith("/media/")) return next();
  return (await (await assets).serve(event.request)) ?? next();
};

/** Posts from Form blocks, to whichever handler the form names. */
const forms: StartMiddleware = async (event, next) => (await handleForm(event.request)) ?? next();

/** Reads the session once per request, handles signing in and out, and keeps the editor behind a sign-in. */
const auth: StartMiddleware = async (event, next) => {
  const url = new URL(event.request.url);
  const user = readSession(event.request.headers.get("cookie"));
  event.locals.user = user;

  if (url.pathname === "/admin/login" && event.request.method === "POST") {
    const form = await event.request.formData();
    const cookie = signIn(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
    return cookie ? redirect("/admin", cookie) : redirect("/admin/login?failed=1");
  }
  if (url.pathname === "/admin/logout") return redirect("/admin/login", signOut());
  const editor = url.pathname === "/admin" || url.pathname.startsWith("/admin/");
  if (editor && url.pathname !== "/admin/login" && !user) return redirect("/admin/login");
  // What the contact form has received, for whoever is signed in.
  if (url.pathname === "/admin/forms.json") return json(messages);
  return next();
};

/**
 * The editor's uploads. A file can't travel through a server function, so this is a route of its own.
 * It comes after `auth`, so there is a user, and it wants a header that only this site's own pages can send.
 */
const upload: StartMiddleware = async (event, next) => {
  const url = new URL(event.request.url);
  if (url.pathname !== "/admin/assets/upload" || event.request.method !== "POST") return next();
  const refused = (message: string, status = 200) => json({ ok: false, issues: [{ path: "", message }] }, status);
  if (event.request.headers.get("x-cms-upload") !== "1") return refused("Not an upload from the editor.", 400);
  const form = await event.request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return refused("No file was sent.", 400);
  try {
    const folder = String(form.get("folder") ?? "");
    const id = await (await assets).upload({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) }, { user: event.locals.user ?? null, ...(folder ? { folder } : {}) });
    return json({ ok: true, id });
  } catch (error) {
    // Told apart by name: a dev server can hold two copies of the modules that define these.
    if (isValidationError(error)) return json({ ok: false, issues: error.issues });
    if (error instanceof Error && (error.name === "UploadError" || error.name === "AccessDeniedError")) return refused(error.message);
    throw error;
  }
};

export default [media, forms, auth, upload] satisfies StartMiddleware[];
