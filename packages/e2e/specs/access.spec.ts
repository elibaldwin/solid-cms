import { EDITOR_CALLS, EDITOR_HEADER, editorCallPath } from "@cms/editor/calls";
import { expect, test } from "@playwright/test";

// ACCESS-2, in every app: each of the editor's server calls, made with no session, is refused. The list is the one
// the editor and the host's route are built from, so a new call is checked as soon as it exists.
test("ACCESS-2: every editor call, and an upload, is refused without a session", async ({ request }) => {
  const calls = Object.keys(EDITOR_CALLS);
  expect(calls.length).toBeGreaterThan(25);
  for (const call of calls) {
    const response = await request.post(editorCallPath("/admin", call), { headers: { [EDITOR_HEADER]: "1" }, data: { args: ["x", {}, "x"] }, maxRedirects: 0 });
    expect(response.status(), call).toBe(401);
    expect(await response.json(), call).toEqual({ error: "Sign in to use the editor." });
  }
  const upload = await request.post("/admin/assets/upload", { headers: { "x-cms-upload": "1" }, multipart: { file: { name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("a") } }, maxRedirects: 0 });
  expect(upload.status()).toBe(303);
  expect(upload.headers().location).toBe("/admin/login");
});
