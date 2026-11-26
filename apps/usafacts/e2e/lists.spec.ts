import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";

// REL-2, SHELL-7, QUIET-4: the related lists, a tag's index and the inflation calculator are queries in the page's
// statement, and their buttons, sheet and form work with no script at all.
test.describe.configure({ mode: "serial" });
test.use({ javaScriptEnabled: false });

const make = (project: string) => execFileSync("bun", ["e2e/lists-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });

test("REL-2: pages in a category are listed newest first, a topic's button narrows them with no script, and a topic none of them has isn't offered", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/all-about-tides");
  const list = page.locator(".uf-index").filter({ hasText: "More about tides" });
  // The glossary article's format isn't one asked for; the answer for one place isn't listed.
  await expect(list.locator(".uf-article-title")).toHaveText(["A storm diary", "Sand and the tide", "Storm surges", "The moon pulls the sea"]);
  await expect(list.getByRole("radio")).toHaveCount(3);
  await expect(list.locator(".uf-filter")).toHaveText(["All", "Moon", "Storms"]);

  await list.getByText("Storms", { exact: true }).click();
  await expect(list.locator(".uf-article-title").filter({ visible: true })).toHaveText(["A storm diary", "Sand and the tide", "Storm surges"]);
  await list.getByText("Moon", { exact: true }).click();
  await expect(list.locator(".uf-article-title").filter({ visible: true })).toHaveText(["Sand and the tide", "The moon pulls the sea"]);
  await list.getByText("All", { exact: true }).click();
  await expect(list.locator(".uf-article-title").filter({ visible: true })).toHaveCount(4);
  await expect(list.getByRole("link", { name: "See all tides" })).toHaveAttribute("href", "/topics/tides/index");
});

test("REL-2: brand content shows the page picked first, See all opens the rest in a sheet, and hand-picked cards keep their order", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/all-about-tides");
  const brand = page.locator(".uf-brand");
  await expect(brand.locator(".uf-brand-card")).toHaveCount(1);
  await expect(brand.locator(".uf-brand-card")).toContainText("Our tide brief");
  await expect(brand.locator(".uf-brand-card")).toContainText("Featured");
  const sheet = page.locator(".uf-sheet");
  await expect(sheet).toBeHidden();
  await brand.getByRole("button", { name: "See every brief" }).click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(".uf-page-item-title")).toHaveText(["Our second tide brief", "Our tide brief"]);
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();

  const picked = page.locator(".uf-index").filter({ hasText: "Picked for you" });
  await expect(picked.locator(".uf-article-title")).toHaveText(["A storm diary", "Storm surges"]);
  await expect(picked.getByRole("link", { name: /A storm diary/ })).toHaveAttribute("href", "/articles/a-storm-diary");
});

test("SHELL-7: a tag's index lists the pages tagged with it, newest first, twenty to a page", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/tags/moon/index");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Moon articles");
  await expect(page.getByText("Everything about the moon and the sea.")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText("Tides");
  const titles = page.locator(".uf-page-item-title");
  await expect(titles).toHaveCount(20);
  await expect(titles.first()).toHaveText("Moon fact 21");
  await page.getByRole("link", { name: "Next page" }).click();
  await expect(page).toHaveURL(/\?page=2$/);
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  // Five tagged pages are left for the second page, the glossary article among them.
  await expect(titles).toHaveText(["Moon fact 01", "Tide words", "Sand and the tide", "Tides in Gull Bay", "The moon pulls the sea"]);
});

test("LIST-1: a topic's listing is made from its category, narrows by a topic in the address, and loads more with no script", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/harbors/index");
  await expect(page).toHaveTitle("US Harbors articles");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Harbors articles");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveAttribute("href", "/harbors");
  const filters = page.getByRole("navigation", { name: "Content filters" }).getByRole("link");
  await expect(filters).toHaveText(["All", "Boats", "Docks"]);
  await expect(filters.first()).toHaveAttribute("aria-current", "true");
  // Newest first, twenty to a page: the basic page that isn't a landing page, and the answer for one place, aren't listed.
  const titles = page.locator(".uf-page-item-title");
  await expect(titles).toHaveCount(20);
  await expect(titles.first()).toHaveText("Harbor landing");
  await expect(page.getByText("Harbor notes")).toHaveCount(0);
  await expect(page.getByText("Boats in Gull Bay")).toHaveCount(0);
  // "Load More" names the page it asks for, as on the live site.
  const more = page.locator(".uf-listing-more");
  await expect(more).toHaveText("Load More");
  await page.getByRole("link", { name: "Page 2" }).click();
  await expect(page).toHaveURL(/\/harbors\/index\?page=2$/);
  await expect(titles).toHaveCount(24);
  await expect(titles.last()).toHaveText("Boat fact 01");
  await expect(more).toHaveCount(0);

  await filters.filter({ hasText: "Docks" }).click();
  await expect(page).toHaveURL(/\/harbors\/index\?filter=docks$/);
  await expect(filters.filter({ hasText: "Docks" })).toHaveAttribute("aria-current", "true");
  await expect(titles).toHaveText(["A dock at dawn"]);
  await filters.filter({ hasText: "Boats" }).click();
  await expect(titles).toHaveCount(20);
  await expect(page.getByText("A dock at dawn")).toHaveCount(0);
  await page.goto("/harbors/index?filter=nothing");
  await expect(page.getByText("Sorry, there are no matches for your search.")).toBeVisible();
  // A category whose address isn't one segment has no listing, as on the live site.
  expect((await page.request.get("/topics/lagoons/index")).status()).toBe(404);
});

test("QUIET-4: the inflation calculator answers its form from the price index, with no script", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/all-about-tides");
  const calculator = page.locator(".uf-calc");
  await expect(calculator.getByRole("heading", { name: "What is it worth?" })).toBeVisible();
  // With no address, 100 dollars from the earliest month here to the latest.
  await expect(calculator.locator(".uf-big-number-value")).toHaveText(["$100.00", "$200.00"]);

  await calculator.getByLabel("Amount in dollars").fill("10");
  await calculator.getByLabel("Start month").selectOption("01");
  await calculator.getByLabel("Start year").selectOption("2000");
  await calculator.getByLabel("End month").selectOption("01");
  await calculator.getByLabel("End year").selectOption("2020");
  await calculator.getByLabel("Compare with the price of").selectOption("Eggs");
  await calculator.getByRole("button", { name: "Work it out" }).click();
  await expect(page).toHaveURL(/amount=10/);
  await expect(calculator.locator(".uf-big-number-value")).toHaveText(["$10.00", "$15.00"]);
  await expect(calculator).toContainText("in January 2000");
  await expect(calculator).toContainText("The price of Eggs changed by +100% over the same months.");
});
