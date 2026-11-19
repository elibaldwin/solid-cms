import { createHmac, timingSafeEqual } from "node:crypto";

const mac = (secret: string, value: string) => createHmac("sha256", secret).update(value).digest("base64url");

/** A value with a signature attached, for a cookie the client can read but not alter. */
export const signValue = (secret: string, value: string) => `${Buffer.from(value).toString("base64url")}.${mac(secret, value)}`;

/** The value, if the signature is this secret's. Null otherwise. */
export function readSignedValue(secret: string, signed: string | null | undefined): string | null {
  const [encoded = "", signature = ""] = (signed ?? "").split(".");
  const value = Buffer.from(encoded, "base64url").toString();
  const expected = Buffer.from(mac(secret, value));
  const given = Buffer.from(signature);
  return encoded !== "" && expected.length === given.length && timingSafeEqual(expected, given) ? value : null;
}
