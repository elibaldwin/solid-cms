import type { APIRequestContext } from "@playwright/test";
import { expect, openEditor, outlineRow, test } from "@cms/e2e";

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

test("CACHE-1: a page with a list depends on its query, and each page of the list is cached apart", { tag: "@prod" }, async ({ request }) => {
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
});

test("PLAT-1: in the editor a query prop has no input, and the preview re-runs it when the props it reads change", async ({ page }) => {
  const frame = await openEditor(page, "page-query-lab", { fresh: true });
  const items = frame.locator("section", { has: frame.getByRole("heading", { name: "Lab posts" }) }).getByRole("listitem");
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
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(items).toHaveCount(2);
});
