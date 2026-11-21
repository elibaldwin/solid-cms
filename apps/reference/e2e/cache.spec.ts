import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "@cms/e2e";
import { headerDeps } from "./pages";

async function get(request: APIRequestContext, path: string) {
  const response = await request.get(path);
  const headers = response.headers();
  return { status: response.status(), cache: headers["x-cms-cache"], tags: headers["cache-tag"], headers, body: await response.text() };
}

test("CACHE-2 to 4: pages carry their dependency set as cache tags; publishing purges exactly the pages built from the entry", { tag: "@prod" }, async ({ page, request }) => {
  const first = await get(request, "/cache-test");
  // What the page itself shows, the site's settings, and the header's menu with the pages it names.
  const deps = ["cat-cache", "page-cache-test", "prod-cache", "settings", ...headerDeps].sort();
  expect(first.tags).toBe(deps.join(","));
  expect(first.headers["surrogate-key"]).toBe(deps.join(" "));
  // The CMS decides what a page depends on, never how long it may be cached.
  expect(first.headers["cache-control"]).toBeUndefined();
  expect((await get(request, "/cache-test")).cache).toBe("hit");
  await get(request, "/about");
  expect((await get(request, "/about")).cache).toBe("hit");

  // The category is two references away from the page: page -> product -> category.
  const name = `Category ${Date.now()}`;
  await page.goto("/admin/content/category/cat-cache");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  const after = await get(request, "/cache-test");
  expect(after.cache).toBe("miss");
  expect(after.body).toContain(name);
  expect((await get(request, "/about")).cache).toBe("hit");

  expect(await get(request, "/no-such-page")).toMatchObject({ status: 404, cache: "bypass" });
});
