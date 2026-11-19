import type { StartMiddleware } from "@solidjs/vite-plugin";
import { readSession, signIn, signOut } from "./server/auth";

const redirect = (location: string, cookie?: string) =>
  new Response(null, { status: 303, headers: { location, ...(cookie ? { "set-cookie": cookie } : {}) } });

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
  return next();
};

export default [auth] satisfies StartMiddleware[];
