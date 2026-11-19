import { expect, test } from "bun:test";
import { createPreviewToken, verifyPreviewToken } from "./preview-token";

test("EDIT-10: a preview token opens one path, until it expires, and can't be altered or reused elsewhere", () => {
  const now = Date.UTC(2026, 10, 19);
  const token = createPreviewToken("secret", "/sandbox", 60, now);
  expect(verifyPreviewToken("secret", "/sandbox", token, now)).toBe(true);
  expect(verifyPreviewToken("secret", "/sandbox", token, now + 59_000)).toBe(true);
  expect(verifyPreviewToken("secret", "/sandbox", token, now + 61_000)).toBe(false);
  expect(verifyPreviewToken("secret", "/other", token, now)).toBe(false);
  expect(verifyPreviewToken("other-secret", "/sandbox", token, now)).toBe(false);
  const [expires, signature] = token.split(".");
  expect(verifyPreviewToken("secret", "/sandbox", `${Number(expires) + 1000}.${signature}`, now)).toBe(false);
  for (const junk of [undefined, null, "", "abc", "1.2.3", `${expires}.`]) expect(verifyPreviewToken("secret", "/sandbox", junk, now)).toBe(false);
});
