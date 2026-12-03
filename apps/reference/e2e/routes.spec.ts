import { expect, test } from "@cms/e2e";

// ROUTE-1 to ROUTE-5: the reference app's pages that are only code, /archive and /authors/<handle>.
test.describe.configure({ mode: "serial" });

test("ROUTE-1 and ROUTE-5: a code page is drawn in the layout from its queries, with its own head, and a pattern's page is there only for what it finds", async ({ page, request }) => {
  await page.goto("/archive");
  await expect(page.getByRole("heading", { level: 1, name: "Archive" })).toBeVisible();
  await expect(page).toHaveTitle(/Archive/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "Every post in the journal, newest first.");
  await expect(page.locator(".post-list li").first()).toBeVisible();
  // The layout's header is around it, as around any page.
  await expect(page.locator("header").first()).toBeVisible();

  await page.goto("/authors/ada");
  await expect(page.getByRole("heading", { level: 1, name: "Ada" })).toBeVisible();
  await expect(page.getByText("Writes about content modeling.")).toBeVisible();
  await expect(page).toHaveTitle(/Ada/);
  await expect(page.locator(".post-list li")).not.toHaveCount(0);
  expect((await request.get("/authors/nobody")).status()).toBe(404);
  expect((await request.get("/archive/more")).status()).toBe(404);

  // Cached as any page, and listed in the sitemap.
  // A publish elsewhere, by a test running beside this one, empties it: asked again, it is cached.
  await expect.poll(async () => (await request.get("/archive")).headers()["x-cms-cache"]).toBe("hit");
  const origin = new URL(page.url()).origin;
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`<loc>${origin}/archive</loc>`);
});

test("ROUTE-2: a page or a redirect can't take a code page's address, a redirect can lead to one, and a link field offers it by its label", async ({ page, request }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill("Old archive");
  await dialog.getByLabel("Address", { exact: true }).fill("/archive");
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(dialog).toContainText("is the address of a page built into the site (Archive)");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.goto("/admin/redirects");
  await page.getByRole("button", { name: "Add redirect" }).click();
  const adding = page.getByRole("dialog", { name: "Add a redirect" });
  await adding.getByLabel("From", { exact: true }).fill("/archive");
  await adding.getByLabel("To", { exact: true }).fill("/about");
  await adding.getByRole("button", { name: "Add redirect" }).click();
  await expect(adding.getByRole("alert")).toContainText("/archive is a page built into the site, which always comes first.");
  await adding.getByLabel("From", { exact: true }).fill("/route-old-archive");
  await adding.getByLabel("To", { exact: true }).fill("/archive");
  await adding.getByRole("button", { name: "Add redirect" }).click();
  await expect(adding).toBeHidden();
  const moved = await request.get("/route-old-archive", { maxRedirects: 0 });
  expect(moved.status()).toBe(301);
  expect(moved.headers().location).toBe("/archive");
  await page.getByRole("row").filter({ hasText: "/route-old-archive" }).getByRole("button", { name: "Remove the redirect from /route-old-archive" }).click();
  await page.getByRole("dialog", { name: "Remove the redirect from /route-old-archive?" }).getByRole("button", { name: "Remove redirect" }).click();
  await expect(page.getByText("Redirect removed")).toBeVisible();

  // A link field offers it as "A page built into the site", by its label, and keeps it.
  await page.goto("/admin/content/menu/new");
  await page.getByLabel("Name", { exact: true }).fill("route-menu");
  await page.getByRole("button", { name: "Add to items" }).click();
  await page.getByLabel("Label", { exact: true }).fill("Everything");
  await page.getByLabel("To type", { exact: true }).selectOption({ label: "A page built into the site" });
  await expect(page.getByLabel("To page", { exact: true }).locator("option")).toHaveText(["Archive", "Island lab"]);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name: /Edit/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("To page", { exact: true })).toHaveValue("archive");
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Delete/ }).click();
  await expect(page).toHaveURL(/\/admin\/content\/menu$/);
});

test("ROUTE-4: a code page is nowhere in the editor", async ({ page }) => {
  await page.goto("/admin/pages");
  await page.getByRole("searchbox", { name: "Search pages" }).fill("archive");
  await expect(page.locator("tbody tr")).toHaveText([/No pages match/]);
  await expect(page.getByRole("combobox", { name: "Page type" }).locator("option")).not.toContainText(["Archive", "Author"]);
  await expect(page.getByRole("navigation", { name: "Content" })).not.toContainText("Archive");
  await page.getByRole("button", { name: "New page" }).click();
  await expect(page.getByRole("dialog", { name: "New page" }).getByLabel("Type", { exact: true }).locator("option")).not.toContainText(["Archive", "Author"]);
  await page.keyboard.press("Escape");

  // Nor in the command palette, where every page and screen is.
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Commands" });
  await palette.getByRole("combobox", { name: "Search commands" }).fill("archive");
  await expect(palette.getByRole("option", { name: /Archive/ })).toHaveCount(0);
  await palette.getByRole("combobox", { name: "Search commands" }).fill("sandbox");
  await expect(palette.getByRole("option", { name: /Sandbox/ }).first()).toBeVisible();
});
