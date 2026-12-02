import { expect, test } from "@cms/e2e";

// UI-8: the structured-data screens. A list's columns are chosen, searches saved, and several entries published or
// unpublished at once; a form groups its fields, shows some only when they apply, keeps its actions in reach and
// has its history in a drawer.
test.describe.configure({ mode: "serial" });

test("UI-8: a list's columns are chosen and kept, a search is saved, and entries are published and unpublished together", async ({ page }) => {
  await page.goto("/admin/content/product");
  const headers = page.locator("thead th");
  await expect(headers).toHaveText(["", "name", "slug", "price", "description", "Last changed", "Status"].map((text) => new RegExp(`^${text}`, "i")));
  // Columns: description off, back after a reload because it is the user's own choice.
  await page.getByRole("button", { name: "Columns" }).click();
  // The choice is kept on the server: the reload waits for it to be written.
  const stored = page.waitForResponse((response) => response.url().includes("/admin/api/") && (response.request().postData() ?? "").includes("list.columns.product"));
  await page.getByRole("option", { name: "Description" }).click();
  await expect(headers).toHaveText([/^$/, /^name/i, /^slug/i, /^price/i, /^Last changed/, /^Status/]);
  expect((await stored).ok()).toBe(true);
  await page.reload();
  await expect(headers).toHaveText([/^$/, /^name/i, /^slug/i, /^price/i, /^Last changed/, /^Status/]);
  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("option", { name: "Description" }).click();
  await expect(headers).toHaveCount(7);
  await page.keyboard.press("Escape");

  // A saved search comes back with a click.
  const search = page.getByRole("searchbox", { name: "Search product" });
  await search.fill("bott");
  await page.getByRole("button", { name: "Save search" }).click();
  await search.fill("");
  await expect(page.locator("tbody tr")).not.toHaveCount(1);
  const savedSearches = page.getByRole("navigation", { name: "Saved searches" });
  await savedSearches.getByRole("button", { name: "bott", exact: true }).click();
  await expect(search).toHaveValue("bott");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await savedSearches.getByRole("button", { name: "Remove saved search “bott”" }).click();
  await expect(savedSearches).toHaveCount(0);
  await search.fill("");

  // Two new drafts, published together and unpublished together.
  const stamp = Date.now().toString(36);
  for (const name of [`Bulk A ${stamp}`, `Bulk B ${stamp}`]) {
    await page.goto("/admin/content/product/new");
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Slug", { exact: true }).fill(name.toLowerCase().replaceAll(" ", "-"));
    await page.getByLabel("Price", { exact: true }).fill("5");
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(/\/admin\/content\/product\/[\w-]{8,}$/);
  }
  await page.goto("/admin/content/product");
  await search.fill(stamp);
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByRole("checkbox", { name: "Select every entry shown" }).check();
  const bulk = page.getByRole("toolbar", { name: "Selected entries" });
  await expect(bulk).toContainText("2 selected");
  await bulk.getByRole("button", { name: "Publish…", exact: true }).click();
  await page.getByRole("dialog", { name: "Publish 2 entries?" }).getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText("Published 2 entries");
  await expect(page.locator("tbody tr").filter({ hasText: "Published" })).toHaveCount(2);
  // What was done is no longer selected.
  await expect(bulk).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Select every entry shown" }).check();
  await bulk.getByRole("button", { name: "Unpublish…", exact: true }).click();
  await page.getByRole("dialog", { name: "Unpublish 2 entries?" }).getByRole("button", { name: "Unpublish", exact: true }).click();
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText("Unpublished 2 entries");
  await expect(bulk).toHaveCount(0);
  await expect(page.locator("tbody tr").filter({ hasText: "Published" })).toHaveCount(0);
});

test("UI-8: a form groups its fields, shows one only when it applies, and keeps its actions in reach (its history drawer: DATA-6)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await page.goto("/admin/content/product/new");
  const selling = page.getByRole("group", { name: "Selling" });
  await expect(selling.getByLabel("Price", { exact: true })).toBeVisible();
  // Fields in no group come first: a group's heading has no visible end, so nothing outside it follows it.
  await expect(selling.getByLabel("Description", { exact: true })).toHaveCount(0);
  const [description, price] = await Promise.all([page.getByLabel("Description", { exact: true }).boundingBox(), selling.getByLabel("Price", { exact: true }).boundingBox()]);
  expect(description!.y).toBeLessThan(price!.y);
  // A new entry's blank fields aren't errors yet: each says what it lacks once changed, or once Create is tried.
  const fieldErrors = page.locator(".cms-field-error", { hasText: "is required" });
  await expect(fieldErrors).toHaveCount(0);
  await page.getByLabel("Name", { exact: true }).fill("x");
  await page.getByLabel("Name", { exact: true }).fill("");
  await expect(fieldErrors).toHaveCount(1);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(fieldErrors).toHaveCount(2);
  // Related products only once there is a category.
  await expect(page.getByRole("group", { name: "Related" })).toHaveCount(0);
  await selling.getByRole("group", { name: "Category" }).getByRole("button", { name: "Choose…" }).click();
  await selling.getByRole("option", { name: /Travel/ }).click();
  await expect(page.getByRole("group", { name: "Related" })).toBeVisible();
  // At the bottom of a long form, the actions are still on screen.
  await page.getByRole("group", { name: "Related" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Create" })).toBeInViewport();
});

test("SMALL-5: Redirects and Scheduled are as wide as the other lists", async ({ page }) => {
  await page.setViewportSize({ width: 1900, height: 900 });
  const width = async (path: string) => {
    await page.goto(path);
    await expect(page.locator(".cms-page-header")).toBeVisible();
    return page.locator(".cms-page").first().evaluate((element) => Math.round(element.getBoundingClientRect().width));
  };
  const list = await width("/admin");
  expect(await width("/admin/redirects")).toBe(list);
  expect(await width("/admin/scheduled")).toBe(list);
});

test("SMALL-6 and SMALL-4: every header that sorts shows it at rest and its direction once sorted, Status sorts, and a sort the list can't do is left out and said", async ({ page }) => {
  await page.request.post("/admin/api/savePreference", { headers: { "x-cms-editor": "1" }, data: { args: ["list.columns.product", null] } });
  await page.goto("/admin/content/product");
  const sorts = page.locator("thead .cms-table-sort");
  await expect(sorts).toHaveText([/^name/i, /^slug/i, /^price/i, /^description/i, /^Last changed/, /^Status/]);
  for (const button of await sorts.all()) await expect(button.locator("svg")).toHaveCount(1);
  const status = page.locator("thead th").filter({ hasText: "Status" });
  await expect(status).toHaveAttribute("aria-sort", "none");
  const rest = await status.locator("svg").innerHTML();
  await status.getByRole("button").click();
  await expect(page).toHaveURL(/sort=%24status|sort=\$status/);
  await expect(status).toHaveAttribute("aria-sort", "ascending");
  await expect(status.getByRole("button")).toHaveAttribute("data-sorted", "");
  expect(await status.locator("svg").innerHTML()).not.toBe(rest);

  await page.goto("/admin?sort=$uses");
  await expect(page.getByRole("note").filter({ hasText: "Couldn't use part of this view, so it was left out: sorted by $uses." })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await expect(page.locator("thead th[aria-sort='ascending'], thead th[aria-sort='descending']")).toHaveCount(0);
});

test("SMALL-7: Last changed is a column of every list, shown at first, with Published on offered beside it", async ({ page }) => {
  for (const path of ["/admin", "/admin/content/category", "/admin/content/fragment"]) {
    await page.goto(path);
    const header = page.locator("thead th").filter({ hasText: "Last changed" });
    await expect(header).toHaveCount(1);
    const column = await page.locator("thead th").evaluateAll((cells) => cells.findIndex((cell) => cell.textContent?.includes("Last changed")));
    await expect(page.locator(`tbody tr:not([data-region]) td:nth-child(${column + 1})`).first()).toHaveText(/\d{1,2}:\d{2}/);
    await page.getByRole("button", { name: "Columns" }).click();
    await expect(page.getByRole("option", { name: "Published on" })).toHaveAttribute("aria-selected", "false");
    await expect(page.getByRole("option", { name: "Last changed" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Escape");
  }
  // It sorts.
  await page.goto("/admin/content/category");
  await page.locator("thead th").filter({ hasText: "Last changed" }).getByRole("button").click();
  await expect(page).toHaveURL(/sort=%24updatedAt|sort=\$updatedAt/);

  // Columns chosen before it was offered show it too; taking it away is kept.
  const choose = (value: unknown) => page.request.post("/admin/api/savePreference", { headers: { "x-cms-editor": "1" }, data: { args: ["list.columns.category", value] } });
  await choose(["name"]);
  await page.goto("/admin/content/category");
  const headers = page.locator("thead th");
  await expect(headers).toHaveText([/^$/, /^name/i, /^Last changed/, /^Status/]);
  await page.getByRole("button", { name: "Columns" }).click();
  const stored = page.waitForResponse((response) => (response.request().postData() ?? "").includes("list.columns.category"));
  await page.getByRole("option", { name: "Last changed" }).click();
  expect((await stored).ok()).toBe(true);
  await page.reload();
  await expect(headers).toHaveText([/^$/, /^name/i, /^Status/]);
  await choose(null);
});
