import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, test } from "@cms/e2e";

// REL-2, SHELL-7, QUIET-4, LIST-1, SEARCH-1, SEARCH-2: the related lists, a tag's index, the inflation calculator, the
// topic listings and the site's search are queries in the page's statement, and their buttons, sheet and forms work
// with no script at all. One file, as they share one fixture.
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

test("REL-2 (issue 56): a list by category lists its other categories' pages too, and with two real categories its buttons are those categories", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/tides-and-harbors");
  const list = page.locator(".uf-index").filter({ hasText: "More from the coast" });
  // The main category is the placeholder, which no page has: the pages are the other categories', as category or secondary.
  await expect(list.locator(".uf-article-title")).toHaveText(["A dock at dawn", "A storm diary"]);
  await expect(list.locator(".uf-filter")).toHaveText(["All", "Tides", "Harbors"]);
  await list.getByText("Harbors", { exact: true }).click();
  await expect(list.locator(".uf-article-title").filter({ visible: true })).toHaveText(["A dock at dawn"]);
  await list.getByText("Tides", { exact: true }).click();
  await expect(list.locator(".uf-article-title").filter({ visible: true })).toHaveText(["A storm diary"]);
  // As live's, a list by several categories has no See all.
  await expect(list.getByRole("link", { name: "See all" })).toHaveCount(0);
});

test.describe("in the editor", () => {
  test.use({ javaScriptEnabled: true });
  test("REL-2 (issue 56): the page editor's preview lists the other categories' pages with the same buttons", async ({ page }, testInfo) => {
    make(testInfo.project.name);
    const frame = await openEditor(page, `k${"128".padStart(31, "0")}`);
    const list = frame.locator(".uf-index").filter({ hasText: "More from the coast" });
    await expect(list.locator(".uf-article-title")).toHaveText(["A dock at dawn", "A storm diary"]);
    await expect(list.locator(".uf-filter")).toHaveText(["All", "Tides", "Harbors"]);
  });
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

test("SHELL-7, TOP-3: a tag's index lists the pages tagged with it, newest first, and loads twenty more with no script", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/tags/moon/index");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Moon articles");
  await expect(page.getByText("Everything about the moon and the sea.")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText("Tides");
  const titles = page.locator(".uf-page-item-title");
  await expect(titles).toHaveCount(20);
  await expect(titles.first()).toHaveText("Moon fact 21");
  await expect(page.locator(".uf-topic-more")).toHaveText("Load More");
  await page.getByRole("link", { name: "Page 2" }).click();
  await expect(page).toHaveURL(/\?page=2$/);
  // The five tagged pages left come under the first twenty, the glossary article among them.
  await expect(titles).toHaveCount(25);
  await expect(titles.last()).toHaveText("The moon pulls the sea");
  await expect(page.locator(".uf-topic-more")).toHaveCount(0);
});

test("LIST-1: a topic's listing is made from its category, narrows by a topic in the address, and loads more with no script", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/harbors/index");
  await expect(page).toHaveTitle("US Harbors articles | USAFacts");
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
  const more = page.locator(".uf-topic-more");
  await expect(more).toHaveText("Load More");
  await page.getByRole("link", { name: "Page 2" }).click();
  await expect(page).toHaveURL(/\/harbors\/index\?page=2$/);
  await expect(titles).toHaveCount(24);
  await expect(titles.last()).toHaveText("Boat fact 01");
  // An answer's row says how often its data is updated, as live's lists do (REL-1).
  await expect(page.locator(".uf-page-item").last()).toContainText("Updates monthly");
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
  await expect(calculator.locator(".uf-big-number-value")).toHaveText(["$100", "$200"]);

  await calculator.getByLabel("Amount in dollars").fill("10");
  await calculator.getByLabel("Start month").selectOption("01");
  await calculator.getByLabel("Start year").selectOption("2000");
  await calculator.getByLabel("End month").selectOption("01");
  await calculator.getByLabel("End year").selectOption("2020");
  await calculator.getByLabel("Compare with the price of").selectOption("Eggs");
  await calculator.getByRole("button", { name: "Work it out" }).click();
  await expect(page).toHaveURL(/amount=10/);
  await expect(calculator.locator(".uf-big-number-value")).toHaveText(["$10", "$15"]);
  await expect(calculator).toContainText("in January 2000");
  await expect(calculator).toContainText("The price of Eggs changed by +100% over the same months.");
});

test("SEARCH-1: with no words the form is focused and the trending cards are searches; words show the pages that match, best first", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/search");
  const field = page.getByRole("textbox", { name: "Search USAFacts content" });
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("placeholder", "Ask a question or search");
  const trending = page.getByRole("region", { name: "Trending" });
  // The examples' terms, each once, the first four.
  await expect(trending.getByRole("heading", { level: 3 })).toHaveText(["moon", "storm surges", "harbor", "boats"]);
  await expect(trending.getByRole("link").first()).toHaveAttribute("href", "/search?query=moon");
  await expect(page.getByRole("heading", { name: "Search results" })).toHaveCount(0);

  await field.fill("storm");
  await page.getByRole("button", { name: "Submit search" }).click();
  await expect(page).toHaveURL(/\/search\?query=storm$/);
  await expect(field).toHaveValue("storm");
  await expect(page.getByRole("heading", { name: "Search results", level: 2 })).toBeVisible();
  const titles = page.locator(".uf-page-item-title");
  // "Storm surges" holds the word in its title; "A storm diary" too. Both are listed, and nothing else.
  await expect(titles).toHaveCount(2);
  await expect(titles).toContainText(["Storm"]);
  await expect(page.getByRole("region", { name: "Trending" })).toHaveCount(0);
});

test("SEARCH-1: words nothing matches show the no-results state and its recommended searches", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/search?query=zeppelin");
  await expect(page.getByRole("heading", { name: "No results found", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recommended searches", level: 3 })).toBeVisible();
  const cards = page.locator(".uf-search-suggested .uf-basic-card");
  await expect(cards).toHaveCount(4);
  await expect(cards.first()).toHaveAttribute("href", "/search?query=moon");
  await cards.first().click();
  await expect(page.getByRole("heading", { name: "Search results" })).toBeVisible();
});

test("SEARCH-3: the header's Search opens the search dialog, with the trending searches, and its words go to /search", async ({ page }, testInfo) => {
  make(testInfo.project.name);
  await page.goto("/all-about-tides");
  const dialog = page.getByRole("dialog", { name: "Search USAFacts" });
  await expect(dialog).toBeHidden();
  await page.locator("header").getByRole("button", { name: "Search" }).first().click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("region", { name: "Trending" }).getByRole("heading", { level: 3 })).toHaveText(["moon", "storm surges", "harbor", "boats"]);
  await dialog.getByRole("button", { name: "Close search" }).click();
  await expect(dialog).toBeHidden();
  await page.locator("header").getByRole("button", { name: "Search" }).first().click();
  await dialog.getByRole("textbox", { name: "Ask a question or search" }).fill("storm");
  await dialog.getByRole("textbox", { name: "Ask a question or search" }).press("Enter");
  await expect(page).toHaveURL(/\/search\?query=storm$/);
  await expect(page.getByRole("heading", { name: "Search results" })).toBeVisible();
});
