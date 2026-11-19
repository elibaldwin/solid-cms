import { createHmac, timingSafeEqual } from "node:crypto";

const sign = (secret: string, path: string, expires: number) => createHmac("sha256", secret).update(`${path}\n${expires}`).digest("base64url");

/** A token that lets its holder read the draft of one path until it expires. */
export function createPreviewToken(secret: string, path: string, ttlSeconds = 3600, now = Date.now()): string {
  const expires = Math.floor(now / 1000) + ttlSeconds;
  return `${expires}.${sign(secret, path, expires)}`;
}

/** True only for an unexpired token that was issued for exactly this path with this secret. */
export function verifyPreviewToken(secret: string, path: string, token: string | null | undefined, now = Date.now()): boolean {
  const [expiresText = "", signature = ""] = (token ?? "").split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now) return false;
  const expected = Buffer.from(sign(secret, path, expires));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
