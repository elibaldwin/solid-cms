import type { CmsUser } from "@cms/core";
import { readSignedValue, signValue } from "@cms/core/server";
import { getRequestEvent, parseCookieHeader, serializeCookie } from "@solidjs/web";
import { previewSecret } from "./preview";

// A deliberately simple local auth provider: a fixed user list and a signed session cookie.
// CMS_USERS replaces the list: [{"id":"ada","password":"…","role":"admin"}].
interface Account extends CmsUser {
  password: string;
}
const accounts: Account[] = process.env.CMS_USERS
  ? (JSON.parse(process.env.CMS_USERS) as Account[])
  : [
      { id: "admin", password: "admin", role: "admin" },
      { id: "editor", password: "editor", role: "editor" },
      { id: "designer", password: "designer", role: "admin" },
    ];

const COOKIE = "cms_session";

export function signIn(username: string, password: string): string | null {
  const account = accounts.find((candidate) => candidate.id === username && candidate.password === password);
  if (!account) return null;
  const session = signValue(previewSecret, JSON.stringify({ id: account.id, role: account.role }));
  return serializeCookie(COOKIE, session, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
}

export const signOut = () => serializeCookie(COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });

export function readSession(cookieHeader: string | null): CmsUser | null {
  const value = readSignedValue(previewSecret, parseCookieHeader(cookieHeader)[COOKIE]);
  return value ? (JSON.parse(value) as CmsUser) : null;
}

/** The signed-in user of the current request, as the middleware found it. */
export const currentUser = (): CmsUser | null => (getRequestEvent()?.locals.user as CmsUser | undefined) ?? null;
