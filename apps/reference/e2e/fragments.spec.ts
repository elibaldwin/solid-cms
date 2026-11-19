import { expect, test } from "./fixtures";

test("FRAG-6: a fragment placed twice renders inline with each place's parameters, and the island inside it hydrates both times", async ({ page, request }) => {
  await page.goto("/fragments");
  const promos = page.locator("main > section");
  await expect(promos).toHaveCount(2);
  // The fragment's own values, and the second place's parameters: a text, a reference and an island's prop.
  await expect(promos.nth(0).getByRole("heading", { level: 2 })).toHaveText("Featured");
  await expect(promos.nth(0).getByRole("heading", { level: 3 })).toHaveText("Mug");
  await expect(promos.nth(1).getByRole("heading", { level: 2 })).toHaveText("For the road");
  await expect(promos.nth(1).getByRole("heading", { level: 3 })).toHaveText("Tote");
  // A fragment inside the fragment, with the value the outer one gives it.
  await expect(promos.nth(0).getByRole("link", { name: "Browse everything" })).toHaveAttribute("href", "/shop");
  // The fragment's styles reach both places, each under a class of its own.
  for (const promo of await promos.all()) await expect(promo).toHaveCSS("padding-top", "24px");
  expect(await promos.evaluateAll((nodes) => new Set(nodes.map((node) => node.className)).size)).toBe(2);

  // Each island is its own: opening one leaves the other closed.
  const first = promos.nth(0).getByRole("button", { name: "Why this one?" });
  const second = promos.nth(1).getByRole("button", { name: "Why a tote?" });
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await expect(promos.nth(0).getByText("Because we use it every day.")).toBeVisible();
  await expect(second).toHaveAttribute("aria-expanded", "false");
  await second.click();
  await expect(second).toHaveAttribute("data-clicks", "1");
  await expect(first).toHaveAttribute("data-clicks", "1");

  // The page depends on both fragments and on what each place's parameters point at.
  const tags = ((await request.get("/fragments")).headers()["cache-tag"] ?? "").split(",");
  expect(tags).toEqual(expect.arrayContaining(["frag-promo", "frag-badge", "prod-mug", "prod-tote", "page-shop", "page-fragments"]));
});

test("FRAG-5: the site's footer is a fragment the settings point at, on every page, missing ones included", async ({ page, request }) => {
  for (const path of ["/", "/about", "/fragments"]) {
    await page.goto(path);
    await expect(page.locator("body > footer").getByRole("link", { name: "About this site" })).toHaveAttribute("href", "/about");
  }
  // A path with no page still has the site around it.
  const missing = await request.get("/no-such-page");
  expect(missing.status()).toBe(404);
  expect(/<footer>[\s\S]*<a href="\/about">About this site<\/a>[\s\S]*<\/footer>/.test(await missing.text())).toBe(true);
});
