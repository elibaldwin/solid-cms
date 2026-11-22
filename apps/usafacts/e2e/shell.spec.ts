import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";

// SHELL-2: an answer page's shell draws what isn't a block, from the page's fields and its queries, in one read.
test("SHELL-2: an answer page has its banner and trail, its update status beside it, its sources, and the guides that include it", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  const banner = page.locator(".uf-banner");
  await expect(banner).toHaveAttribute("data-theme", "green");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveText("How high is the tide in Port Wren?");
  await expect(banner.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Tides", "The coast"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  // The first update status stands beside the page on a wide screen, and the Spacer after it is left out.
  const status = page.locator(".uf-status").first();
  await expect(status).toContainText("Updated Mar. 2, 2026");
  await expect(status).toContainText("Refreshed weekly");
  await page.setViewportSize({ width: 1280, height: 900 });
  const [asideBox, numberBox] = [await status.boundingBox(), await page.locator(".uf-big-number").boundingBox()];
  expect(asideBox!.x + asideBox!.width).toBeLessThan(numberBox!.x);
  await expect(page.locator('.uf-spacer[data-size="XL"]')).toBeHidden();
  await expect(page.locator(".uf-big-number-value")).toHaveText("4.2m");

  const sources = page.getByRole("region", { name: "Sources and methodology" });
  await expect(sources.getByRole("link", { name: "Bureau of Tides" })).toHaveAttribute("href", "https://tides.example.org");
  await expect(sources).toContainText("Harbor gauges");
  await expect(sources).toContainText("Gauge readings, averaged by day.");
  await expect(page.getByRole("navigation", { name: "Appears in" }).getByRole("link")).toContainText("A guide to the coast");
});
