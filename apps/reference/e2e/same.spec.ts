import { expect, previewAgainstPage, test } from "@cms/e2e";
import { pages } from "./pages";

// SAME-3: the page editor's preview draws what the page draws on its own: the same text and the same images loaded.
// This site's preview draws the page without its shell (no layout view), so what is in `main` is compared.
// The journal's list shows each post's excerpt from its rich text, a value a query's rows carry wrapped (SAME-1).
// The seeded pages, which no other spec changes.
test("SAME-3: every seeded page draws the same text and images in the editor's preview as on its own", async ({ page }) => {
  test.setTimeout(240_000);
  // A frame from another site (a video, a map) draws the same stand-in on both sides, and nothing leaves this machine.
  await page.context().route((url) => !["localhost", "127.0.0.1"].includes(url.hostname), (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>framed</p>" }));
  const found: string[] = [];
  for (const each of pages) {
    const { differences } = await previewAgainstPage(page, { id: each.id, path: each.path, root: "main" });
    for (const difference of differences) found.push(`${each.path}: ${difference.kind}, ${difference.detail}`);
  }
  expect(found).toEqual([]);
});

test("SAME-3: a query's rich text reaches the preview opened, so the journal's excerpts show there", async ({ page }) => {
  const { preview } = await previewAgainstPage(page, { id: "page-journal", path: "/journal", root: "main" });
  expect(preview.text).toContain("Latest posts");
  expect(preview.text).not.toContain("$rich");
  await expect(page.frameLocator('iframe[title="Preview"]').locator("li > p").first()).toBeVisible();
});
