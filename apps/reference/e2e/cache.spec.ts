import type { APIRequestContext } from "@playwright/test";
import { attempt, expect, publish, test } from "@cms/e2e";
import { entriesOf, globalTags, headerDeps } from "./pages";

async function get(request: APIRequestContext, path: string) {
  const response = await request.get(path);
  const headers = response.headers();
  return { status: response.status(), cache: headers["x-cms-cache"], tags: headers["cache-tag"], headers, body: await response.text() };
}

test("CACHE-2 to 4: pages carry their dependency set as cache tags; publishing purges exactly the pages built from the entry", { tag: "@prod" }, async ({ page, request }) => {
  const first = await get(request, "/cache-test");
  // What the page itself shows, the site's settings, and the header's menu with the pages it names.
  const deps = ["cat-cache", "page-cache-test", "prod-cache", "settings", ...headerDeps].sort();
  const tags = first.tags!.split(",");
  expect(entriesOf(tags)).toEqual(deps);
  expect(tags).toEqual(expect.arrayContaining(globalTags));
  // The product and its category are read through a reference: the page carries the view of them it reads (DEPS-1).
  expect(tags.filter((tag) => /^(prod|cat)-cache~/.test(tag))).toHaveLength(2);
  expect(first.headers["surrogate-key"]).toBe(tags.join(" "));
  // With no lifetimes set, nothing says how long a page may be kept (CACHE-4).
  expect(first.headers["cache-control"]).toBeUndefined();
  expect((await get(request, "/cache-test")).cache).toBe("hit");
  await get(request, "/about");
  expect((await get(request, "/about")).cache).toBe("hit");

  // The category is two references away from the page: page -> product -> category.
  const name = `Category ${Date.now()}`;
  await page.goto("/admin/content/category/cat-cache");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await publish(page);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  const after = await get(request, "/cache-test");
  expect(after.cache).toBe("miss");
  expect(after.body).toContain(name);
  expect((await get(request, "/about")).cache).toBe("hit");

  expect(await get(request, "/no-such-page")).toMatchObject({ status: 404, cache: "bypass" });
});

test("FRESH-2: a list that may be stale purges no page that draws it; the page says how long it may be kept, and is read again after that", async ({ page, request }, testInfo) => {
  const board = `fresh-${Date.now().toString(36)}${attempt(testInfo)}`;
  const path = `/notices/${board}`;
  const first = await get(request, path);
  const missed = Date.now();
  expect(first).toMatchObject({ status: 200, cache: "miss" });
  expect(first.headers["cache-control"]).toBe("max-age=0, s-maxage=6");
  expect(first.body).not.toContain(`<li>${board}</li>`);

  const call = async (name: string, ...args: unknown[]) => ((await (await page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } })).json()) as { value: { id?: string } }).value;
  const made = await call("createEntry", "notice", { title: board });
  await call("publishEntries", [made.id]);

  // Joined by a notice, the list purged nothing: the page kept is the one from before, counting down its time. (A test
  // beside this one can purge it through what every page reads, the header's menu say: then it is read again. That
  // the notice's publish sends no tag of it is the core's test.)
  const kept = await get(request, path);
  if (kept.cache === "hit") {
    expect(kept.body).not.toContain(`<li>${board}</li>`);
    expect(Number(/s-maxage=(\d+)/.exec(kept.headers["cache-control"]!)![1])).toBeLessThanOrEqual(6);
  }
  // Once the tolerance has passed, it is read again with the new list.
  await expect.poll(async () => (await get(request, path)).body, { timeout: 6_000 + 5_000, intervals: [1_000] }).toContain(`<li>${board}</li>`);
  expect(Date.now() - missed).toBeLessThan(6_000 + 5_000);
});
