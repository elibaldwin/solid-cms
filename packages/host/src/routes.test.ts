import { expect, test } from "vitest";
import { cacheRules } from "./routes";

const PAGE = "max-age=0, s-maxage=300";
const through = async (url: string, response: Response) =>
  (await cacheRules({ request: new Request(`http://site.test${url}`) } as Parameters<typeof cacheRules>[0], async () => response)).headers.get("cache-control");
const page = (init: ResponseInit = {}) => new Response("<html>", { ...init, headers: { "cache-control": PAGE, ...(init.headers as Record<string, string> | undefined) } });

test("FRESH-3: a draft preview, the editor and its calls, a response that sets a cookie, and a failure are never kept", async () => {
  expect(await through("/stories/a", page())).toBe(PAGE);
  expect(await through("/stories/a?preview=token", page())).toBe("no-store");
  expect(await through("/admin", new Response("<html>"))).toBe("no-store");
  expect(await through("/admin/content/story", new Response("<html>"))).toBe("no-store");
  expect(await through("/admin/api/listEntries", new Response("{}", { status: 401 }))).toBe("no-store");
  expect(await through("/stories/a", page({ headers: { "set-cookie": "session=1; HttpOnly" } }))).toBe("no-store");
  expect(await through("/stories/a", page({ status: 500 }))).toBe("no-store");
  expect(await through("/stories/a", page({ status: 503 }))).toBe("no-store");
  expect(await through("/administer", page())).toBe(PAGE);
  // A response whose headers can't change is copied with the header.
  expect(await through("/admin/login", Response.redirect("http://site.test/admin", 303))).toBe("no-store");
});
