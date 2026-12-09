import type { APIRequestContext } from "@playwright/test";
import { attempt, expect, publish, tagNames, test } from "@cms/e2e";
import { entriesOf, globalTags, headerDeps } from "./pages";

async function get(request: APIRequestContext, path: string) {
  const response = await request.get(path, { maxRedirects: 0 });
  const headers = response.headers();
  return { status: response.status(), cache: headers["x-cms-cache"], tags: tagNames(headers["x-cms-tags"]), headers, body: await response.text() };
}

test("CACHE-2 to 4: pages carry their dependency set as cache tags; publishing purges exactly the pages built from the entry", { tag: "@prod" }, async ({ page, request }) => {
  const first = await get(request, "/cache-test");
  // What the page itself shows, the site's settings, and the header's menu with the pages it names.
  const deps = ["cat-cache", "page-cache-test", "prod-cache", "settings", ...headerDeps].sort();
  const tags = first.tags;
  expect(entriesOf(tags)).toEqual(deps);
  // Its own address, too (PURGE-3).
  expect(tags).toContain("a:/cache-test");
  expect(tags).toEqual(expect.arrayContaining(globalTags));
  // The product and its category are read through a reference: the page carries the view of them it reads (DEPS-1).
  expect(tags.filter((tag) => /^(prod|cat)-cache~/.test(tag))).toHaveLength(2);
  // Sent as short tags of one length, one for each name, in both headers (PURGE-1).
  const sent = first.headers["cache-tag"]!.split(",");
  expect(sent).toHaveLength(tags.length);
  expect(sent.every((tag) => /^[0-9a-z]{10}$/.test(tag))).toBe(true);
  expect(first.headers["surrogate-key"]).toBe(sent.join(" "));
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

  expect(await get(request, "/no-such-page")).toMatchObject({ status: 404, cache: "miss" });
});

test("FRESH-2: a list that may be stale purges no page that draws it; the page says how long it may be kept, and is read again after that", async ({ page, request }, testInfo) => {
  const board = `fresh-${Date.now().toString(36)}${attempt(testInfo)}`;
  const path = `/notices/${board}`;
  const first = await get(request, path);
  const missed = Date.now();
  expect(first).toMatchObject({ status: 200, cache: "miss" });
  expect(first.headers["cache-control"]).toBe("s-maxage=6");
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

test("PURGE-3: whatever changes what an address answers purges it: a redirect added, changed or removed, a page published where there was none, and a page that moves", async ({ page, request }, testInfo) => {
  const run = `${Date.now().toString(36)}${attempt(testInfo)}`;
  const here = `/purge-${run}`;
  const away = `/purge-${run}-moved`;
  const call = async (name: string, ...args: unknown[]) => ((await (await page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } })).json()) as { value: { id?: string; ok?: boolean } }).value;
  /** Asked until it is kept, so a change after this would show as a stale answer if it purged nothing. */
  const kept = async (path: string) => {
    await expect.poll(async () => (await get(request, path)).cache).toBe("hit");
    return get(request, path);
  };

  // "Not found" is kept like a page, with its address's tag.
  const missing = await kept(here);
  expect(missing.status).toBe(404);
  expect(missing.tags).toContain(`a:${here}`);
  // A redirect added, changed and removed: each answered at once.
  expect((await call("addRedirect", here, "/about")).ok).toBe(true);
  expect(await get(request, here)).toMatchObject({ status: 301, headers: expect.objectContaining({ location: "/about" }) });
  expect((await kept(here)).tags).toEqual([`a:${here}`]);
  expect((await call("editRedirect", here, here, "/shop")).ok).toBe(true);
  expect(await get(request, here)).toMatchObject({ status: 301, headers: expect.objectContaining({ location: "/shop" }) });
  await kept(here);
  await call("removeRedirect", here);
  expect((await get(request, here)).status).toBe(404);

  // A page published where there was none.
  await kept(here);
  const made = await call("createEntry", "landingPage", { title: `Purge ${run}`, path: here, blocks: [] });
  await call("publishEntries", [made.id]);
  expect(await get(request, here)).toMatchObject({ status: 200, body: expect.stringContaining(`Purge ${run}`) });

  // It moves: the old address leads to the new, which answers.
  await kept(here);
  expect((await kept(away)).status).toBe(404);
  await call("saveDraft", made.id, { title: `Purge ${run}`, path: away, blocks: [] });
  await call("publishEntries", [made.id]);
  expect(await get(request, here)).toMatchObject({ status: 301, headers: expect.objectContaining({ location: away }) });
  expect(await get(request, away)).toMatchObject({ status: 200, body: expect.stringContaining(`Purge ${run}`) });
});

test("FAIL-1: a page that fails to draw answers a 500 that nothing keeps, with no tags, and is drawn again on the next request", { tag: "@smoke" }, async ({ page, request }, testInfo) => {
  const run = `${Date.now().toString(36)}${attempt(testInfo)}`;
  const here = `/failing-${run}`;
  const call = async (name: string, ...args: unknown[]) => ((await (await page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } })).json()) as { value: { id?: string } }).value;
  const made = await call("createEntry", "landingPage", { title: `Failing ${run}`, path: here, blocks: [{ id: "fails", type: "Failing", props: {} }] });
  await call("publishEntries", [made.id]);
  for (const _ of [1, 2]) {
    const failed = await get(request, here);
    expect(failed).toMatchObject({ status: 500, cache: "bypass", tags: [] });
    expect(failed.headers["cache-control"]).toBe("no-store");
    expect(failed.headers["cache-tag"]).toBeUndefined();
    expect(failed.body).toContain("Couldn't load this page.");
  }
  // Once it draws, it is a page like any other.
  await call("saveDraft", made.id, { title: `Failing ${run}`, path: here, blocks: [] });
  await call("publishEntries", [made.id]);
  expect(await get(request, here)).toMatchObject({ status: 200, cache: "miss", body: expect.stringContaining(`Failing ${run}`) });
  // Another spec's publish of the header's pages or the menu can purge it in between, so it is asked until kept.
  await expect.poll(async () => (await get(request, here)).cache).toBe("hit");
});
