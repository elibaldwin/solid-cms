import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";

// SHELL-5: a guide's and a report's shells draw what isn't a block, from the page's fields and its queries. Jump to
// and the tiles work with no script.
test.describe.configure({ mode: "serial" });
test.use({ javaScriptEnabled: false });

test("SHELL-5: a guide has its header and trail, the intro with Jump to its sections, its sections, and the related guides found by their addresses", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/guides-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/guides/coasts");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Coasts and their tides");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByText("A data-driven guide to").first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Coasts", "Weather"]);
  await expect(page.getByText("How the sea meets the land, in numbers.")).toBeVisible();

  const sections = page.locator(".uf-guide-section");
  await expect(sections.getByRole("heading", { level: 2 })).toHaveText(["Tides", "Waves and wind"]);
  await expect(sections.nth(1).getByRole("link", { name: /How tall do waves get\?/ })).toBeVisible();

  const jump = page.locator(".uf-jump");
  await expect(jump.getByRole("link")).toBeHidden();
  await jump.getByText("Jump to").click();
  await expect(jump.getByRole("link")).toHaveText(["Tides", "Waves and wind"]);
  await jump.getByRole("link", { name: "Waves and wind" }).click();
  await expect(page).toHaveURL(/#waves-and-wind$/);
  await expect(page.locator("#waves-and-wind")).toBeInViewport();

  // The related guide stored with the site's origin and a closing slash is found; the one no page has is left out.
  const related = page.getByRole("navigation", { name: "Explore other guides" });
  await expect(related.getByRole("link")).toHaveCount(1);
  await expect(related.getByRole("link")).toHaveAttribute("href", "/guides/harbors");
  await expect(related.getByRole("link")).toContainText("Harbors and their boats");
  await expect(related.getByRole("link")).toContainText("2 articles");
});

test("SHELL-5: a report has its banner, the title and the line under it over its image, then its blocks", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/guides-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/reports/coast-2026");
  const banner = page.locator(".uf-report-banner");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveText("The coast in 2026: In numbers");
  await expect(banner.getByText("A look at the coast this year.")).toBeVisible();
  await expect(banner.locator("img")).toHaveAttribute("src", /arrowhead--down\.svg/);
  await expect(page.getByText("The report begins here.")).toBeVisible();
});

test("SHELL-5: a guide tile links to its page with its categories, and a whole-row tile shows its description and button", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/guides-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/coast-guides");
  const tile = page.getByRole("link", { name: /Ask about the coast/ });
  await expect(tile).toHaveAttribute("href", "/guides/coasts");
  await expect(tile).toContainText("Coasts");
  await expect(tile).toContainText("Weather");
  await expect(tile.getByText("Questions about tides, answered.")).toBeVisible();
  await expect(tile.getByText("See the data")).toBeVisible();
  const [grid, box] = [await page.locator(".uf-guide-tiles").boundingBox(), await tile.boundingBox()];
  expect(Math.round(box!.width)).toBe(Math.round(grid!.width));
});
