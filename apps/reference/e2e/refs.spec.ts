import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// REF and USED (v9 3.3, 3.5): what refers to what, as a filter on any list, and where an entry is used, by type. Only
// what the seed made is matched: Mug is used by more than five entries, Kitchen by five products.
const names = (page: Page) => page.locator("tbody tr td:nth-child(2)");

/** Adds a condition on a relation column, picking one entry by its name and type. */
async function relate(page: Page, column: string, name: string, type: string) {
  await page.getByRole("button", { name: "Add filter" }).click();
  const adding = page.getByRole("dialog", { name: "Add filter" });
  await adding.getByRole("button", { name: column, exact: true }).click();
  await adding.getByRole("group", { name: column }).getByRole("button", { name: "Add…" }).click();
  await adding.getByRole("searchbox", { name: "Search all entries" }).fill(name);
  await adding.getByRole("option").filter({ hasText: new RegExp(`^${name}\\s*${type}( ·|$)`, "i") }).click();
  await adding.getByRole("button", { name: "Apply" }).click();
}

test("REF-1 and REF-3: entries that use a chosen one, anywhere in them, a block's card included; through a named field too", async ({ page }) => {
  await page.goto("/admin/content/product?sort=name");
  await relate(page, "Uses", "Mug", "product");
  await expect(page.getByRole("group", { name: "Filter" }).getByRole("button", { name: "Uses Mug", exact: true })).toBeVisible();
  await expect(names(page)).toHaveText(["Cap", "Tote"]);
  await expect(page).toHaveURL((url) => url.searchParams.getAll("f").includes("$uses.anyOf:prod-mug"));

  // In the page list, a page whose block shows the mug uses it; one that doesn't, doesn't.
  await page.goto("/admin?f=$uses.anyOf:prod-mug");
  const titles = page.locator("tbody tr td:nth-child(2)");
  await expect(titles.filter({ hasText: /^Shop$/ })).toHaveCount(1);
  await expect(titles.filter({ hasText: /^Mug$/ })).toHaveCount(1);
  await expect(titles.filter({ hasText: /^About$/ })).toHaveCount(0);

  // "Whose Category is Kitchen" through the named field finds what "Uses Kitchen" finds here.
  await page.goto("/admin/content/product?sort=name&f=category.anyOf:cat-kitchen");
  await expect(names(page).filter({ hasText: /^(Mug|Pen)$/ })).toHaveCount(2);
  const byField = await names(page).allTextContents();
  await page.goto("/admin/content/product?sort=name&f=$uses.anyOf:cat-kitchen");
  await expect(names(page)).toHaveText(byField);
});

test("REF-2 and REF-4: what a chosen entry uses, and what uses something that uses it", async ({ page }) => {
  await page.goto("/admin/content/product?sort=name");
  await relate(page, "Used by", "Cap", "product");
  await expect(names(page)).toHaveText(["Mug", "Tote"]);
  await page.getByRole("group", { name: "Filter" }).getByRole("button", { name: "Clear" }).click();

  // The cap uses the tote, which uses the mug.
  await relate(page, "Uses something that uses", "Mug", "product");
  await expect(page.getByRole("group", { name: "Filter" }).getByRole("button", { name: "Uses something that uses Mug", exact: true })).toBeVisible();
  await expect(names(page)).toHaveText(["Cap"]);
});

test("USED-1 and USED-3: where an entry is used is a line for each type with its count, each opening that list; five or fewer are named", async ({ page }) => {
  await page.goto("/admin/content/product/prod-mug");
  const used = page.getByRole("region", { name: "Where used" });
  await expect(used.getByRole("link", { name: "Products (2)", exact: true })).toBeVisible();
  await expect(used.getByRole("link", { name: /^Landing pages \(\d+\)$/ })).toBeVisible();
  await expect(used.getByRole("link", { name: "Product pages (1)", exact: true })).toBeVisible();
  await expect(used.getByRole("link", { name: "Tote", exact: true })).toHaveCount(0);

  // A line opens that type's list with the condition set, the entries in their usual columns, to be filtered further.
  await used.getByRole("link", { name: "Products (2)", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/admin/content/product" && url.searchParams.getAll("f").includes("$uses.anyOf:prod-mug"));
  await expect(page.getByRole("group", { name: "Filter" }).getByRole("button", { name: "Uses Mug", exact: true })).toBeVisible();
  await expect(names(page)).toHaveCount(2);
  await page.goto(page.url() + "&f=name.is:Cap");
  await expect(names(page)).toHaveText(["Cap"]);

  // A page type's line opens the page list, with the page type chosen too.
  await page.goto("/admin/content/product/prod-mug");
  await used.getByRole("link", { name: /^Landing pages \(\d+\)$/ }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/admin" && url.searchParams.getAll("f").includes("$type.anyOf:landingPage"));
  await expect(page.locator("tbody tr td:nth-child(2)").filter({ hasText: /^Shop$/ })).toHaveCount(1);

  // Five products use Kitchen: each is named, with where in it.
  await page.goto("/admin/content/category/cat-kitchen");
  await expect(used.getByRole("listitem")).toHaveCount(5);
  await expect(used.getByRole("listitem").filter({ hasText: "Mug · Product › Category" })).toBeVisible();
});

test("USED-2: the dialogs that refuse a delete or an unpublish say what uses the entry the same way", async ({ page }) => {
  await page.goto("/admin/content/product/prod-mug");
  await page.getByRole("button", { name: "Delete" }).click();
  const deleting = page.getByRole("dialog", { name: "Delete “Mug”?" });
  await expect(deleting.getByRole("note")).toContainText("This product is in use");
  await expect(deleting.getByRole("link", { name: "Products (2)", exact: true })).toBeVisible();
  await expect(deleting.getByRole("button", { name: "Delete product" })).toBeDisabled();
  await deleting.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Unpublish" }).click();
  const unpublishing = page.getByRole("dialog", { name: "Unpublish “Mug”?" });
  await expect(unpublishing.getByRole("note")).toContainText("Published content uses it, so it can't be unpublished yet.");
  await expect(unpublishing.getByRole("link", { name: /^Landing pages \(\d+\)$/ })).toBeVisible();
  await expect(unpublishing.getByRole("button", { name: "Unpublish" })).toBeDisabled();
  await unpublishing.getByRole("button", { name: "Cancel" }).click();

  // Five or fewer: named in the dialog, as in "Where used".
  await page.goto("/admin/content/category/cat-kitchen");
  await page.getByRole("button", { name: "Unpublish" }).click();
  const kitchen = page.getByRole("dialog", { name: "Unpublish “Kitchen”?" });
  await expect(kitchen.getByRole("listitem").filter({ hasText: "Pen · Product › Category" })).toBeVisible();
  await expect(kitchen.getByRole("button", { name: "Unpublish" })).toBeDisabled();
  await kitchen.getByRole("button", { name: "Cancel" }).click();

  // Nothing published uses the lanyard: the dialog asks as before.
  await page.goto("/admin/content/product/prod-lanyard");
  await page.getByRole("button", { name: "Unpublish" }).click();
  const lanyard = page.getByRole("dialog", { name: "Unpublish “Lanyard”?" });
  await expect(lanyard).toContainText("Visitors will stop seeing it right away.");
  await expect(lanyard.getByRole("button", { name: "Unpublish" })).toBeEnabled();
  await lanyard.getByRole("button", { name: "Cancel" }).click();
});
