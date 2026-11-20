import { expect, test } from "@cms/e2e";

test("PLAT-10: canonical and Open Graph meta from the SEO fields; a page hidden from search leaves the sitemap", { tag: "@site" }, async ({ page, request }, testInfo) => {
  const path = `/seo-${testInfo.project.name}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill("Thanks for writing");
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await page.getByRole("tab", { name: "Page" }).click();
  const fields = page.getByRole("complementary", { name: "Properties" }).getByRole("group", { name: "Search engines" });
  await fields.getByLabel("SEO description", { exact: true }).fill("We read every message.");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  // Published, the head says where the page lives and what a link preview shows.
  const origin = new URL(page.url()).origin;
  await page.goto(path);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}${path}`);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "Thanks for writing");
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", "We read every message.");
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `${origin}${path}`);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "Solid Goods");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  const listed = async () => (await (await request.get("/sitemap.xml")).text()).includes(`<loc>${origin}${path}</loc>`);
  expect(await listed()).toBe(true);

  // Hidden from search engines: asked not to be listed, and left out of the sitemap.
  await page.goBack();
  await page.getByRole("tab", { name: "Page" }).click();
  await fields.getByLabel("Hide from search engines").check();
  await expect(page.getByRole("region", { name: "Search preview" })).toContainText("Hidden from search engines");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("No changes");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  await expect.poll(listed).toBe(false);
  await page.goto(path);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
});

test("PLAT-10: an Atom feed of the journal, a type that isn't a page, newest first; and robots.txt points at the sitemap", { tag: "@site" }, async ({ request }) => {
  const feed = await request.get("/blog/feed.xml");
  expect(feed.headers()["content-type"]).toContain("application/atom+xml");
  const xml = await feed.text();
  const titles = [...xml.matchAll(/<entry><title>([^<]+)/g)].map((match) => match[1]);
  expect(titles.slice(0, 4)).toEqual(["Drafts and previews", "Islands of interactivity", "Lists that fill themselves", "Design tokens, end to end"]);
  expect(xml).toMatch(/<link href="http:\/\/[^"]+\/blog\/drafts"\/>/);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toMatch(/Sitemap: http:\/\/[^/]+\/sitemap\.xml/);
});
