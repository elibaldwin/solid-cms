import { chooseEntries, expect, publish, test, tagNames } from "@cms/e2e";
import { entriesOf, headerDeps } from "./pages";

// These tests create and change structured entries, so they run one after another.
test.describe.configure({ mode: "serial" });

test("EDIT-11: a list view searches, sorts and pages through the server query", async ({ page }) => {
  await page.goto("/admin/content/product");
  const rows = page.locator("tbody tr");
  const count = page.getByRole("status");
  // A type's list starts at 50 rows a page (TABLE-3), which holds every product here; the server pages it.
  await expect(rows).toHaveCount(13);
  await expect(count).toHaveText("1–13 of 13");
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
  const second = await page.request.post("/admin/api/listView", { headers: { "x-cms-editor": "1" }, data: { args: [{ type: "product", page: 2, pageSize: 10 }] } });
  expect(((await second.json()) as { value: { rows: unknown[]; total: number } }).value).toMatchObject({ total: 13, rows: { length: 3 } });

  await page.getByRole("button", { name: "price" }).click();
  await expect(count).toHaveText("1–13 of 13");
  await expect(rows.first()).toContainText("Cached product");
  await expect(page.getByRole("columnheader", { name: "price" })).toHaveAttribute("aria-sort", "ascending");
  await page.getByRole("button", { name: "price" }).click();
  await expect(rows.first()).toContainText("Lanyard");

  await page.getByRole("searchbox", { name: "Search product" }).fill("bott");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Water bottle");
  await expect(count).toHaveText("1–1 of 1");

  // The navigation lists every structured type, and none of the page types: those with no group first, then each group's.
  // Each list is named in the plural; the site's settings, one entry, as they are.
  await expect(page.getByRole("navigation", { name: "Content" }).getByRole("link")).toHaveText(["All pages", "Landing pages", "Blog pages", "Product pages", "Assets", "Scheduled", "Redirects", "Notices", "Menus", "Fragments", "Site settings", "Authors", "Blog posts", "Categories", "Products"]);
});

test("GROUP-2: the navigation shows each group under a heading that folds, remembered for the person, and the palette names a type's group", async ({ page }) => {
  // As the designer, so what they fold isn't what the other specs, as the admin, find folded.
  await page.context().request.post("/admin/login", { form: { username: "designer", password: "designer" } });
  const call = (name: string, args: unknown[]) => page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  await call("savePreference", ["nav.folded", []]);
  try {
    await page.goto("/admin");
    const nav = page.getByRole("navigation", { name: "Content" });
    await expect(nav.getByRole("heading")).toHaveText(["Pages", "Writing", "Shop"]);
    const shop = nav.getByRole("button", { name: "Shop" });
    await expect(shop).toHaveAttribute("aria-expanded", "true");
    await expect(nav.locator('[data-nav-group="Shop"]').getByRole("link")).toHaveText(["Categories", "Products"]);
    // Every row is one line, under a heading or not.
    const heights = await nav.locator(".cms-nav-link").evaluateAll((links) => [...new Set(links.map((link) => link.getBoundingClientRect().height))]);
    expect(heights).toHaveLength(1);

    await shop.click();
    await expect(shop).toHaveAttribute("aria-expanded", "false");
    await expect(nav.getByRole("link", { name: "Products" })).toHaveCount(0);
    await expect.poll(async () => ((await (await call("loadSession", [])).json()) as { value: { preferences: Record<string, unknown> } }).value.preferences["nav.folded"]).toEqual(["Shop"]);
    // Folded when the editor next opens, in the frame the server draws before it too.
    await page.addInitScript(() => {
      new MutationObserver((_, observer) => {
        const items = document.querySelector('[data-cms-frame] [data-nav-group="Shop"] .cms-nav-group-items');
        if (!items) return;
        (window as unknown as { frameShows: boolean }).frameShows = getComputedStyle(items).display !== "none";
        observer.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.reload();
    await expect(nav.getByRole("button", { name: "Shop" })).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => (window as unknown as { frameShows?: boolean }).frameShows)).toBe(false);
    await expect(nav.getByRole("link", { name: "Authors" })).toBeVisible();

    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Search commands" }).fill("products");
    await expect(page.getByRole("listbox", { name: "Commands" }).getByRole("option").first()).toHaveText(/Products\s*Shop/);
  } finally {
    await call("savePreference", ["nav.folded", []]);
  }
});

test("EDIT-11 and DATA-3: a form made from the schema creates, validates, publishes and deletes; usage blocks deletion", async ({ page }) => {
  await page.goto("/admin/content/product");
  await page.getByRole("link", { name: "New product" }).click();
  await expect(page.getByRole("heading", { name: "New product" })).toBeVisible();

  // The server's validators run in the form as it is filled in. A new entry's blank fields aren't errors until changed.
  await expect(page.getByRole("note")).toHaveCount(0);
  await page.getByLabel("Name", { exact: true }).fill("U");
  await page.getByLabel("Name", { exact: true }).fill("");
  await page.getByLabel("Slug", { exact: true }).fill("u");
  await page.getByLabel("Slug", { exact: true }).fill("");
  await expect(page.getByRole("note")).toHaveText(["is required", "is required"]);
  await page.getByLabel("Name", { exact: true }).fill("Umbrella");
  await page.getByLabel("Slug", { exact: true }).fill("umbrella");
  await page.getByLabel("Price", { exact: true }).fill("30");
  await expect(page.getByRole("note")).toHaveCount(0);
  const category = page.getByRole("group", { name: "Category" });
  await chooseEntries(page, category, ["Travel"]);

  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/product\/[\w-]{8,}$/);
  await expect(page.getByRole("heading", { name: "Edit product" })).toBeVisible();
  await expect(page.locator(".cms-publication")).toHaveText("Draft");
  await publish(page);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  // The category now shows where it is used, and can't be deleted while it is.
  await page.goto("/admin/content/category");
  await page.getByRole("link", { name: "Travel" }).click();
  const usage = page.getByRole("region", { name: "Referenced by" });
  // More than five use it, so they are counted by type (USED-1): the seven seeded products in Travel and the umbrella.
  await expect(usage.getByRole("link", { name: "Products (8)", exact: true })).toBeVisible();
  await expect(usage).not.toContainText("prod-");
  await page.getByRole("button", { name: "Delete" }).click();
  const deleting = page.getByRole("dialog", { name: "Delete “Travel”?" });
  await expect(deleting).toContainText("Other content references this category");
  await expect(deleting.getByRole("button", { name: "Delete category" })).toBeDisabled();
  await deleting.getByRole("button", { name: "Cancel" }).click();

  // The new product is in the list, and deleting it removes it.
  await page.goto("/admin/content/product");
  await page.getByRole("searchbox", { name: "Search product" }).fill("umbr");
  await page.getByRole("link", { name: "Umbrella" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete “Umbrella”?" }).getByRole("button", { name: "Delete product" }).click();
  // Back to the list as it was left (URL-4).
  await expect(page).toHaveURL(/\/admin\/content\/product(\?q=umbr)?$/);
  await page.getByRole("searchbox", { name: "Search product" }).fill("umbr");
  await expect(page.locator("tbody")).toContainText("No entries.");
});

test("DATA-6, HIST-1 and HIST-2: a form's history is a table on the page, listing the published versions to compare and restore", async ({ page }) => {
  await page.goto("/admin/content/author/new");
  await page.getByLabel("Name", { exact: true }).fill("Grace");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name: "Edit author" })).toBeVisible();
  // A type with no canvas keeps its form, with the history below it (ABOUT-1).
  const versions = page.getByRole("region", { name: "History" });
  await expect(versions).toContainText("Not published yet");

  await publish(page);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  await page.getByLabel("Name", { exact: true }).fill("Grace Hopper");
  await page.getByLabel("Bio", { exact: true }).fill("Wrote a compiler.");
  await publish(page);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const rows = versions.locator("tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Current version · version 2");
  await expect(rows.first().getByRole("button", { name: "Restore version 2" })).toHaveCount(0);
  await expect(rows.last()).toContainText("Published · version 1");

  await versions.getByRole("button", { name: "See changes in version 2" }).click();
  const dialog = page.getByRole("dialog", { name: /^What changed in/ });
  await expect(dialog.getByText("Changes from version 1 to version 2.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  await versions.getByRole("button", { name: "Restore version 1" }).click();
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText("Version 1 is now the draft");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Grace");
  await expect(page.getByLabel("Bio", { exact: true })).toHaveValue("");
});

test("CACHE-1: a new entry that a page's query matches purges that page, and so does deleting it", { tag: "@prod" }, async ({ page, request }) => {
  const listed = async (path = "/cache-list") => {
    const response = await request.get(path);
    return { cache: response.headers()["x-cms-cache"], tags: tagNames(response.headers()["x-cms-tags"]), body: await response.text() };
  };
  const first = await listed();
  expect(first.body).toContain("Nothing here yet.");
  // The query is filtered to one category, so the page's list is tagged by that category, not by every product (DEPS-2).
  expect(entriesOf(first.tags)).toEqual(["cat-list", "page-cache-list", "settings", ...headerDeps].sort());
  expect(first.tags.filter((tag) => tag.startsWith("l:"))).toEqual([expect.stringMatching(/^l:\w+:cat-list$/)]);
  expect((await listed()).cache).toBe("hit");
  await listed("/about");

  await page.goto("/admin/content/product/new");
  await page.getByLabel("Name", { exact: true }).fill("Listed lamp");
  await page.getByLabel("Slug", { exact: true }).fill("listed-lamp");
  await page.getByLabel("Price", { exact: true }).fill("40");
  const category = page.getByRole("group", { name: "Category" });
  await chooseEntries(page, category, [/Listed/]);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Draft");
  // A draft is on no published page.
  expect((await listed()).cache).toBe("hit");

  await publish(page);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const after = await listed();
  expect(after.cache).toBe("miss");
  expect(after.body).toContain("Listed lamp, $40.00");
  // The list's one tag covers what joins it: the page's tags don't grow with its members.
  expect(after.tags).toEqual(first.tags);
  expect((await listed("/about")).cache).toBe("hit");

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete product" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/product$/);
  const gone = await listed();
  expect(gone.cache).toBe("miss");
  expect(gone.body).toContain("Nothing here yet.");
});

test("an address for a type the site doesn't have says the page doesn't exist, with no list and no New button", async ({ page }) => {
  for (const address of ["/admin/content/search-page", "/admin/content/made-up", "/admin/content/made-up/new", "/admin/content/made-up/abc"]) {
    await page.goto(address);
    await expect(page.locator("main").getByText("This page doesn't exist.", { exact: true })).toBeVisible();
    await expect(page.getByText(/This site has no content called "(search-page|made-up)"\./)).toBeVisible();
    await expect(page.getByRole("link", { name: /^New / })).toHaveCount(0);
    await expect(page.getByRole("table")).toHaveCount(0);
  }
  await page.getByRole("link", { name: "Back to pages" }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("SMALL-18: a one-line text field wraps a long value and grows with it, and stays one line", async ({ page }) => {
  await page.goto("/admin/content/category/new");
  const name = page.getByLabel("Name", { exact: true });
  await name.fill("Short");
  const one = (await name.boundingBox())!.height;
  await name.fill("A category name long enough to run past the edge of the box, so that it has to wrap onto a second and a third line to be read whole");
  expect((await name.boundingBox())!.height).toBeGreaterThan(one * 1.5);
  await name.press("End");
  await name.press("Enter");
  await expect(name).toHaveValue(/read whole$/);
  await name.fill("First line\nsecond line");
  await expect(name).toHaveValue("First line second line");
  expect((await name.boundingBox())!.height).toBe(one);
});

test("SMALL-16: an admin address that leads nowhere says so, and /admin itself is still All pages", async ({ page }) => {
  for (const address of ["/admin/settings", "/admin/users", "/admin/account", "/admin/content"]) {
    await page.goto(address);
    await expect(page.locator("main").getByText("This page doesn't exist.", { exact: true })).toBeVisible();
    await expect(page.getByText("Nothing in the editor is at this address.")).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  }
  await page.getByRole("link", { name: "Back to pages" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("table")).toBeVisible();
});
