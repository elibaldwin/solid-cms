import type { CmsUser } from "@cms/core";
import { readSignedValue, signValue } from "@cms/core/server";
import { getRequestEvent, parseCookieHeader, serializeCookie } from "@solidjs/web";
import { previewSecret } from "./secret";

/** A sign-in for the editor. Passwords are compared as given: this is a local provider for demos and trials. */
export interface Account extends CmsUser {
  password: string;
}

export interface Auth {
  /** A session cookie for the account, or null when the name or password is wrong. */
  signIn(username: string, password: string): string | null;
  signOut(): string;
  readSession(cookieHeader: string | null): CmsUser | null;
}

const COOKIE = "cms_session";

/** The editors every host starts with. CMS_USERS replaces them: [{"id":"ada","password":"…","role":"admin"}]. */
export const defaultAccounts = (): Account[] =>
  process.env.CMS_USERS
    ? (JSON.parse(process.env.CMS_USERS) as Account[])
    : [
        { id: "admin", password: "admin", role: "admin" },
        { id: "editor", password: "editor", role: "editor" },
        { id: "designer", password: "designer", role: "admin" },
      ];

/** A deliberately simple local auth provider: a fixed list of accounts and a signed session cookie. */
export function createAuth(options: { secret: string; accounts?: Account[] }): Auth {
  const accounts = options.accounts ?? defaultAccounts();
  return {
    signIn(username, password) {
      const account = accounts.find((candidate) => candidate.id === username && candidate.password === password);
      if (!account) return null;
      const session = signValue(options.secret, JSON.stringify({ id: account.id, role: account.role }));
      return serializeCookie(COOKIE, session, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
    },
    signOut: () => serializeCookie(COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 }),
    readSession(cookieHeader) {
      const value = readSignedValue(options.secret, parseCookieHeader(cookieHeader)[COOKIE]);
      return value ? (JSON.parse(value) as CmsUser) : null;
    },
  };
}

/** The site's sign-in, with the default accounts (or CMS_USERS) and the host's secret. */
export const auth = createAuth({ secret: previewSecret });

/** The signed-in user of the current request, as the auth routes found it. */
export const currentUser = (): CmsUser | null => (getRequestEvent()?.locals.user as CmsUser | undefined) ?? null;
