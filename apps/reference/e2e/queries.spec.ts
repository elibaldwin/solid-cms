import type { APIRequestContext } from "@playwright/test";
import { openEditor, outlineRow } from "./editor";
import { expect, test } from "./fixtures";

// The second test publishes a post, which changes what the first one reads.
test.describe.configure({ mode: "serial" });

const posts = (html: string) => [...html.matchAll(/<li><a href="\/blog\/[\w-]+">([^<]+)<\/a>/g)].map((match) => match[1]);
async function get(request: APIRequestContext, path: string) {
  const response = await request.get(path);
  const headers = response.headers();
  return { status: response.status(), cache: headers["x-cms-cache"], tags: (headers["cache-tag"] ?? "").split(","), body: await response.text() };
}

test("PLAT-1: a list is filled by a query and paged through the URL", async ({ page, request }) => {
  expect(posts((await get(request, "/journal")).body)).toEqual(["Drafts and previews", "Islands of interactivity"]);
  expect(posts((await get(request, "/journal?page=3")).body)).toEqual(["Hello, structured content"]);
  // A page number that isn't one is the first page, not an error.
  expect(posts((await get(request, "/journal?page=nope")).body)).toEqual(["Drafts and previews", "Islands of interactivity"]);

  await page.goto("/journal");
  const list = page.locator("section", { has: page.getByRole("heading", { name: "Latest posts" }) });
  await expect(list.getByRole("listitem")).toHaveText([/Drafts and previews by Lin/, /Islands of interactivity by Ada/]);
  await expect(list.getByRole("link", { name: "Newer" })).toHaveCount(0);
  await list.getByRole("link", { name: "Older" }).click();
  await expect(page).toHaveURL(/\/journal\?page=2$/);
  await expect(list.getByRole("listitem")).toHaveText([/Lists that fill themselves/, /Design tokens, end to end/]);
  await expect(list).toContainText("Page 2 of 3");
  await list.getByRole("link", { name: "Newer" }).click();
  await expect(list.getByRole("listitem").first()).toContainText("Drafts and previews");
});

test("CACHE-1: a new entry that a page's query matches invalidates that page, and each page of the list is cached apart", async ({ page, request }) => {
  const first = await get(request, "/journal");
  // The page depends on the posts it lists, on what they reference, and on the query itself.
  expect(first.tags).toEqual(expect.arrayContaining(["page-journal", "post-drafts", "post-islands", "author-lin", "type:blogPost"]));
  expect(first.tags).not.toContain("post-hello");
  expect((await get(request, "/journal")).cache).toBe("hit");
  await get(request, "/journal?page=2");
  const second = await get(request, "/journal?page=2");
  expect(second.cache).toBe("hit");
  expect(posts(second.body)).toEqual(["Lists that fill themselves", "Design tokens, end to end"]);
  // A parameter no query reads doesn't make another cached page.
  expect((await get(request, "/journal?utm_source=x")).cache).toBe("hit");
  await get(request, "/about");

  await page.goto("/admin/content/blogPost/new");
  await page.getByLabel("Title", { exact: true }).fill("Fresh off the press");
  await page.getByLabel("Slug", { exact: true }).fill("fresh");
  await page.getByRole("textbox", { name: "Body" }).click();
  await page.keyboard.type("Just in.");
  await page.getByLabel("Published on", { exact: true }).fill("2026-06-01");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("status")).toHaveText("Draft");
  // A draft is on no published page.
  expect((await get(request, "/journal")).cache).toBe("hit");

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Published");
  const after = await get(request, "/journal");
  expect(after.cache).toBe("miss");
  expect(posts(after.body)).toEqual(["Fresh off the press", "Drafts and previews"]);
  expect((await get(request, "/journal?page=2")).cache).toBe("miss");
  expect((await get(request, "/about")).cache).toBe("hit");

  // Deleting it takes it off the list again.
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/blogPost$/);
  const restored = await get(request, "/journal");
  expect(restored.cache).toBe("miss");
  expect(posts(restored.body)).toEqual(["Drafts and previews", "Islands of interactivity"]);
});

test("PLAT-1: in the editor a query prop has no input, and the preview re-runs it when the props it reads change", async ({ page }) => {
  const frame = await openEditor(page, "page-journal", { fresh: true });
  const items = frame.locator("section", { has: frame.getByRole("heading", { name: "Latest posts" }) }).getByRole("listitem");
  await expect(items).toHaveText([/Drafts and previews/, /Islands of interactivity/]);

  await outlineRow(page, "Latest posts").click();
  const fields = page.locator(".cms-inspector-fields");
  await expect(fields.locator("[data-query]")).toHaveText("Posts are listed automatically from Blog post entries.");
  await fields.getByLabel("Posts per page", { exact: true }).fill("3");
  await expect(items).toHaveText([/Drafts and previews/, /Islands of interactivity/, /Lists that fill themselves/]);

  const author = fields.getByRole("group", { name: "Only by" });
  await author.getByRole("button", { name: "Choose…" }).click();
  await author.getByRole("option", { name: /Lin/ }).click();
  await expect(items).toHaveText([/Drafts and previews by Lin/, /Lists that fill themselves by Lin/]);

  // Undoing both edits re-runs the query as it was.
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(items).toHaveCount(2);
});
